import { NextRequest } from 'next/server';
import { getCurrentSession } from '@/modules/auth/session';
import { bookingService } from '@/modules/bookings/booking.service';
import { CreateBookingSchema } from '@/modules/bookings/booking.types';
import { handleApiError, successResponse, UnauthorizedError } from '@/shared/errors/app-error';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      throw new UnauthorizedError();
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status') || undefined;

    const bookings = await bookingService.getHostBookings(session.userId, { status });
    return successResponse({ bookings });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validated = CreateBookingSchema.parse(body);

    const idempotencyKey = req.headers.get('idempotency-key');
    const clientIp =
      req.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
      req.headers.get('x-real-ip') ||
      '127.0.0.1';

    const booking = await bookingService.createBooking(validated, idempotencyKey, clientIp);
    return successResponse({ booking }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
