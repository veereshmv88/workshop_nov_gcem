import { NextRequest } from 'next/server';
import { bookingService } from '@/modules/bookings/booking.service';
import { handleApiError, successResponse } from '@/shared/errors/app-error';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const booking = await bookingService.getBookingById(id);
    return successResponse({ booking });
  } catch (err) {
    return handleApiError(err);
  }
}
