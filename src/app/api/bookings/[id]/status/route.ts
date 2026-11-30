import { NextRequest } from 'next/server';
import { getCurrentSession } from '@/modules/auth/session';
import { bookingService } from '@/modules/bookings/booking.service';
import { UpdateBookingStatusSchema } from '@/modules/bookings/booking.types';
import { handleApiError, successResponse, UnauthorizedError } from '@/shared/errors/app-error';

export const dynamic = 'force-dynamic';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      throw new UnauthorizedError();
    }

    const { id } = await params;
    const body = await req.json();
    const validated = UpdateBookingStatusSchema.parse(body);

    const updated = await bookingService.updateBookingStatus(id, session.userId, validated, 'HOST');
    return successResponse({ booking: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
