import { getCurrentSession } from '@/modules/auth/session';
import { bookingService } from '@/modules/bookings/booking.service';
import { prisma } from '@/infrastructure/postgres/client';
import { handleApiError, successResponse, UnauthorizedError } from '@/shared/errors/app-error';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getCurrentSession();
    if (!session) {
      throw new UnauthorizedError();
    }

    const [metrics, recentBookings, appointmentTypesCount] = await Promise.all([
      bookingService.getBookingMetrics(session.userId),
      prisma.booking.findMany({
        where: { hostId: session.userId },
        include: { appointmentType: true },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      prisma.appointmentType.count({ where: { userId: session.userId, isActive: true } }),
    ]);

    return successResponse({
      metrics,
      recentBookings,
      activeAppointmentTypes: appointmentTypesCount,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
