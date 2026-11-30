import { NextRequest } from 'next/server';
import { getCurrentSession } from '@/modules/auth/session';
import { availabilityService } from '@/modules/availability/availability.service';
import { CreateUnavailableDateSchema } from '@/modules/availability/availability.types';
import { handleApiError, successResponse, UnauthorizedError } from '@/shared/errors/app-error';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getCurrentSession();
    if (!session) {
      throw new UnauthorizedError();
    }

    const dates = await availabilityService.getUnavailableDates(session.userId);
    return successResponse({ dates });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      throw new UnauthorizedError();
    }

    const body = await req.json();
    const validated = CreateUnavailableDateSchema.parse(body);

    const created = await availabilityService.addUnavailableDate(session.userId, validated.date, validated.reason);
    return successResponse({ date: created }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      throw new UnauthorizedError();
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return handleApiError(new Error('Missing id parameter'));
    }

    const removed = await availabilityService.removeUnavailableDate(session.userId, id);
    return successResponse({ removed });
  } catch (err) {
    return handleApiError(err);
  }
}
