import { NextRequest } from 'next/server';
import { getCurrentSession } from '@/modules/auth/session';
import { appointmentService } from '@/modules/appointments/appointment.service';
import { CreateAppointmentTypeSchema } from '@/modules/appointments/appointment.types';
import { handleApiError, successResponse, UnauthorizedError } from '@/shared/errors/app-error';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getCurrentSession();
    if (!session) {
      throw new UnauthorizedError();
    }

    const appointments = await appointmentService.getHostAppointments(session.userId);
    return successResponse({ appointments });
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
    const validated = CreateAppointmentTypeSchema.parse(body);

    const created = await appointmentService.createAppointment(session.userId, validated);
    return successResponse({ appointment: created }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
