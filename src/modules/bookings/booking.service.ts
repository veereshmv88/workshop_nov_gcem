import { prisma } from '@/infrastructure/postgres/client';
import { bookingRepository } from './booking.repository';
import { CreateBookingInput, UpdateBookingStatusInput } from './booking.types';
import { valkey } from '@/infrastructure/valkey/client';
import { AppError, ConflictError, NotFoundError, ForbiddenError } from '@/shared/errors/app-error';
import { v4 as uuidv4 } from 'uuid';
import {
  APPOINTMENT_CREATED_TOPIC,
  APPOINTMENT_CANCELLED_TOPIC,
  AppointmentCreatedEvent,
  AppointmentCancelledEvent,
} from '@/events/contracts';

export class BookingService {
  async getHostBookings(hostId: string, filter?: { status?: string; startDate?: Date; endDate?: Date }) {
    return bookingRepository.findByHostId(hostId, filter);
  }

  async getBookingMetrics(hostId: string) {
    return bookingRepository.getMetrics(hostId);
  }

  async getBookingById(id: string) {
    const booking = await bookingRepository.findById(id);
    if (!booking) {
      throw new NotFoundError('Booking not found');
    }
    return booking;
  }

  async createBooking(input: CreateBookingInput, idempotencyKey?: string | null, clientIp?: string) {
    // 1. Rate limiting on public booking endpoint (e.g., max 10 booking attempts per minute per IP)
    if (clientIp) {
      const rateLimitKey = `rate-limit:booking:${clientIp}`;
      const currentCount = await valkey.incr(rateLimitKey);
      if (currentCount === 1) {
        await valkey.expire(rateLimitKey, 60); // 1-minute window
      }
      if (currentCount > 15) {
        throw new AppError('Too many booking requests. Please wait a minute before trying again.', 429);
      }
    }

    // 2. Idempotency Check
    if (idempotencyKey) {
      const cachedResponse = await valkey.get(`idempotency:${idempotencyKey}`);
      if (cachedResponse) {
        try {
          return JSON.parse(cachedResponse);
        } catch {
          // continue
        }
      }
    }

    const startTime = new Date(input.startTime);
    const dateKey = startTime.toISOString().replace(/[:.]/g, '-');
    const lockKey = `lock:host:${input.hostId}:${dateKey}`;

    // 3. Acquire temporary slot lock in Valkey (atomic NX with 15s TTL)
    const acquiredLock = await valkey.acquireLock(lockKey, 15000);
    if (!acquiredLock) {
      throw new ConflictError(
        'This time slot is currently being reserved by another guest. Please select another slot or try again shortly.'
      );
    }

    try {
      // 4. Execute atomic PostgreSQL Transaction with 20s timeout for cloud database roundtrips
      const result = await prisma.$transaction(
        async (tx) => {
          // Fetch appointment type
          const aptType = await tx.appointmentType.findUnique({
            where: { id: input.appointmentTypeId },
          });

        if (!aptType || !aptType.isActive) {
          throw new NotFoundError('Selected appointment type is not available.');
        }

        const endTime = new Date(startTime.getTime() + aptType.duration * 60 * 1000);

        // Guarantee no overlapping booking in PostgreSQL (Primary source of truth)
        const overlapping = await tx.booking.findFirst({
          where: {
            hostId: input.hostId,
            status: { in: ['CONFIRMED', 'PENDING'] },
            AND: [
              { startTime: { lt: endTime } },
              { endTime: { gt: startTime } },
            ],
          },
        });

        if (overlapping) {
          throw new ConflictError('This time slot has already been booked. Please choose another time.');
        }

        // Create booking record
        const booking = await tx.booking.create({
          data: {
            hostId: input.hostId,
            appointmentTypeId: input.appointmentTypeId,
            guestName: input.guestName,
            guestEmail: input.guestEmail.toLowerCase(),
            guestNotes: input.guestNotes,
            guestTimeZone: input.guestTimeZone,
            startTime,
            endTime,
            status: 'CONFIRMED',
            meetingLink: aptType.locationValue,
            history: {
              create: [
                {
                  action: 'CREATED',
                  newStatus: 'CONFIRMED',
                  changedBy: 'GUEST',
                  reason: 'Initial booking confirmed via public schedule link.',
                },
              ],
            },
          },
          include: {
            appointmentType: true,
            host: {
              include: { profile: true },
            },
          },
        });

        // Create Outbox Event in the same PostgreSQL transaction
        const outboxEventData: AppointmentCreatedEvent = {
          eventId: uuidv4(),
          eventType: 'appointment.created',
          eventVersion: 1,
          occurredAt: new Date().toISOString(),
          data: {
            bookingId: booking.id,
            hostId: booking.hostId,
            guestEmail: booking.guestEmail,
            guestName: booking.guestName,
            appointmentTypeId: booking.appointmentTypeId,
            appointmentTitle: aptType.title,
            startTime: booking.startTime.toISOString(),
            endTime: booking.endTime.toISOString(),
            meetingLink: booking.meetingLink,
          },
        };

        await tx.outboxEvent.create({
          data: {
            id: outboxEventData.eventId,
            topic: APPOINTMENT_CREATED_TOPIC,
            eventType: outboxEventData.eventType,
            eventVersion: outboxEventData.eventVersion,
            payload: JSON.stringify(outboxEventData),
            status: 'PENDING',
          },
        });

        return booking;
      },
      { maxWait: 10000, timeout: 20000 }
    );

      // 5. Invalidate Valkey availability cache for this host
      await valkey.invalidateAvailability(input.hostId);

      // 6. Cache idempotency key for 24 hours
      if (idempotencyKey) {
        await valkey.set(`idempotency:${idempotencyKey}`, JSON.stringify(result), 'EX', 86400);
      }

      return result;
    } finally {
      // 7. Safely release Valkey temporary lock
      await valkey.releaseLock(lockKey);
    }
  }

  async updateBookingStatus(
    bookingId: string,
    userId: string,
    input: UpdateBookingStatusInput,
    changedBy: 'HOST' | 'GUEST' = 'HOST'
  ) {
    const existing = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { appointmentType: true },
    });

    if (!existing) {
      throw new NotFoundError('Booking not found');
    }

    if (changedBy === 'HOST' && existing.hostId !== userId) {
      throw new ForbiddenError('You do not have permission to modify this booking');
    }

    const previousStatus = existing.status;

    // Transactional status update and cancellation outbox event
    const updated = await prisma.$transaction(
      async (tx) => {
        const updatedBooking = await tx.booking.update({
        where: { id: bookingId },
        data: {
          status: input.status,
          cancellationReason: input.status === 'CANCELLED' ? input.reason : existing.cancellationReason,
        },
        include: {
          appointmentType: true,
          history: { orderBy: { createdAt: 'desc' } },
        },
      });

      await tx.bookingHistory.create({
        data: {
          bookingId,
          action: input.status,
          previousStatus,
          newStatus: input.status,
          changedBy,
          reason: input.reason || `Status updated to ${input.status}`,
        },
      });

      if (input.status === 'CANCELLED') {
        const outboxEventData: AppointmentCancelledEvent = {
          eventId: uuidv4(),
          eventType: 'appointment.cancelled',
          eventVersion: 1,
          occurredAt: new Date().toISOString(),
          data: {
            bookingId: updatedBooking.id,
            hostId: updatedBooking.hostId,
            guestEmail: updatedBooking.guestEmail,
            guestName: updatedBooking.guestName,
            appointmentTypeId: updatedBooking.appointmentTypeId,
            appointmentTitle: existing.appointmentType.title,
            startTime: updatedBooking.startTime.toISOString(),
            endTime: updatedBooking.endTime.toISOString(),
            cancellationReason: input.reason,
          },
        };

        await tx.outboxEvent.create({
          data: {
            id: outboxEventData.eventId,
            topic: APPOINTMENT_CANCELLED_TOPIC,
            eventType: outboxEventData.eventType,
            eventVersion: outboxEventData.eventVersion,
            payload: JSON.stringify(outboxEventData),
            status: 'PENDING',
          },
        });
      }

      return updatedBooking;
    }, { maxWait: 10000, timeout: 20000 });

    // Invalidate Valkey availability cache for host
    await valkey.invalidateAvailability(existing.hostId);

    return updated;
  }
}

export const bookingService = new BookingService();
