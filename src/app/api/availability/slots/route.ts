import { NextRequest } from 'next/server';
import { availabilityService } from '@/modules/availability/availability.service';
import { handleApiError, successResponse } from '@/shared/errors/app-error';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const hostId = searchParams.get('hostId');
    const appointmentTypeId = searchParams.get('appointmentTypeId');
    const date = searchParams.get('date'); // YYYY-MM-DD

    if (!hostId || !appointmentTypeId || !date) {
      return handleApiError(new Error('hostId, appointmentTypeId, and date query parameters are required'));
    }

    const slots = await availabilityService.getAvailableSlots({
      hostId,
      appointmentTypeId,
      dateString: date,
    });

    return successResponse({ slots });
  } catch (err) {
    return handleApiError(err);
  }
}
