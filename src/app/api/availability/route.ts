import { NextRequest } from 'next/server';
import { getCurrentSession } from '@/modules/auth/session';
import { availabilityService } from '@/modules/availability/availability.service';
import { UpdateWeeklyScheduleSchema } from '@/modules/availability/availability.types';
import { handleApiError, successResponse, UnauthorizedError } from '@/shared/errors/app-error';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getCurrentSession();
    if (!session) {
      throw new UnauthorizedError();
    }

    const schedule = await availabilityService.getWeeklySchedule(session.userId);
    return successResponse({ schedule });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      throw new UnauthorizedError();
    }

    const body = await req.json();
    const validated = UpdateWeeklyScheduleSchema.parse(body);

    const schedule = await availabilityService.setWeeklySchedule(session.userId, validated.rules);
    return successResponse({ schedule });
  } catch (err) {
    return handleApiError(err);
  }
}
