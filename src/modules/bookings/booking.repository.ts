import { prisma } from '@/infrastructure/postgres/client';
import { Booking, BookingHistory, AppointmentType } from '@prisma/client';

export type BookingWithDetails = Booking & {
  appointmentType: AppointmentType;
  history: BookingHistory[];
};

export class BookingRepository {
  async findById(id: string): Promise<BookingWithDetails | null> {
    return prisma.booking.findUnique({
      where: { id },
      include: {
        appointmentType: true,
        history: { orderBy: { createdAt: 'desc' } },
      },
    });
  }

  async findByHostId(
    hostId: string,
    filter?: { status?: string; startDate?: Date; endDate?: Date }
  ): Promise<BookingWithDetails[]> {
    return prisma.booking.findMany({
      where: {
        hostId,
        ...(filter?.status ? { status: filter.status } : {}),
        ...(filter?.startDate || filter?.endDate
          ? {
              startTime: {
                ...(filter.startDate ? { gte: filter.startDate } : {}),
                ...(filter.endDate ? { lte: filter.endDate } : {}),
              },
            }
          : {}),
      },
      include: {
        appointmentType: true,
        history: { orderBy: { createdAt: 'desc' } },
      },
      orderBy: { startTime: 'asc' },
    });
  }

  async getMetrics(hostId: string) {
    const now = new Date();
    const [total, upcoming, completed, cancelled] = await Promise.all([
      prisma.booking.count({ where: { hostId } }),
      prisma.booking.count({
        where: {
          hostId,
          status: 'CONFIRMED',
          startTime: { gte: now },
        },
      }),
      prisma.booking.count({
        where: {
          hostId,
          status: 'COMPLETED',
        },
      }),
      prisma.booking.count({
        where: {
          hostId,
          status: 'CANCELLED',
        },
      }),
    ]);

    return { total, upcoming, completed, cancelled };
  }
}

export const bookingRepository = new BookingRepository();
