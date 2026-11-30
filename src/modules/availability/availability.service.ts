import { availabilityRepository } from './availability.repository';
import { prisma } from '@/infrastructure/postgres/client';
import { valkey } from '@/infrastructure/valkey/client';
import { calculateAvailableSlots } from './slot-calculator';
import { TimeSlot, AvailabilityRuleInputSchema } from './availability.types';
import { z } from 'zod';
import { NotFoundError } from '@/shared/errors/app-error';

export class AvailabilityService {
  async getWeeklySchedule(userId: string) {
    const rules = await availabilityRepository.getRulesByUserId(userId);
    return rules;
  }

  async setWeeklySchedule(userId: string, rules: z.infer<typeof AvailabilityRuleInputSchema>[]) {
    const updated = await availabilityRepository.setWeeklySchedule(userId, rules);
    // Invalidate Valkey availability cache for this host
    await valkey.invalidateAvailability(userId);
    return updated;
  }

  async getUnavailableDates(userId: string) {
    return availabilityRepository.getUnavailableDates(userId);
  }

  async addUnavailableDate(userId: string, dateStr: string, reason?: string) {
    const created = await availabilityRepository.addUnavailableDate(userId, dateStr, reason);
    await valkey.invalidateAvailability(userId);
    return created;
  }

  async removeUnavailableDate(userId: string, id: string) {
    const removed = await availabilityRepository.removeUnavailableDate(userId, id);
    await valkey.invalidateAvailability(userId);
    return removed;
  }

  async getAvailableSlots(params: {
    hostId: string;
    appointmentTypeId: string;
    dateString: string; // YYYY-MM-DD
  }): Promise<TimeSlot[]> {
    const { hostId, appointmentTypeId, dateString } = params;

    // Check Valkey Cache
    const cacheKey = `availability:host:${hostId}:${dateString}:${appointmentTypeId}`;
    const cached = await valkey.getAvailabilityCache<TimeSlot[]>(cacheKey);
    if (cached) {
      return cached;
    }

    const host = await prisma.user.findUnique({
      where: { id: hostId },
      include: { profile: true },
    });
    if (!host) {
      throw new NotFoundError('Host not found');
    }

    const aptType = await prisma.appointmentType.findUnique({
      where: { id: appointmentTypeId },
    });
    if (!aptType || !aptType.isActive) {
      throw new NotFoundError('Appointment type not found or inactive');
    }

    const [year, month, day] = dateString.split('-').map(Number);
    const targetDate = new Date(Date.UTC(year, month - 1, day));
    const dayOfWeek = targetDate.getUTCDay();

    // Check unavailable date
    const isUnavailable = await availabilityRepository.isDateUnavailable(hostId, targetDate);
    if (isUnavailable) {
      await valkey.setAvailabilityCache(cacheKey, [], 300);
      return [];
    }

    // Get rule for this day
    const rule = await availabilityRepository.getRuleByDay(hostId, dayOfWeek);
    if (!rule || !rule.isActive) {
      await valkey.setAvailabilityCache(cacheKey, [], 300);
      return [];
    }

    // Existing bookings for this host on this day
    const dayStart = new Date(Date.UTC(year, month - 1, day, 0, 0, 0));
    const dayEnd = new Date(Date.UTC(year, month - 1, day, 23, 59, 59));

    const existingBookings = await prisma.booking.findMany({
      where: {
        hostId,
        status: { in: ['CONFIRMED', 'PENDING'] },
        startTime: { lte: dayEnd },
        endTime: { gte: dayStart },
      },
    });

    const slots = calculateAvailableSlots({
      date: targetDate,
      timeZone: host.profile?.timeZone || 'UTC',
      durationMinutes: aptType.duration,
      rule,
      isDateUnavailable: false,
      existingBookings,
      now: new Date(),
    });

    // Cache in Valkey with 5-minute TTL
    await valkey.setAvailabilityCache(cacheKey, slots, 300);

    return slots;
  }
}

export const availabilityService = new AvailabilityService();
