import { NextRequest } from 'next/server';
import { getCurrentSession } from '@/modules/auth/session';
import { appointmentService } from '@/modules/appointments/appointment.service';
import { UpdateAppointmentTypeSchema } from '@/modules/appointments/appointment.types';
import { handleApiError, successResponse, UnauthorizedError } from '@/shared/errors/app-error';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const appointment = await appointmentService.getAppointmentById(id);
    return successResponse({ appointment });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      throw new UnauthorizedError();
    }

    const { id } = await params;
    const body = await req.json();
    const validated = UpdateAppointmentTypeSchema.parse(body);

    const updated = await appointmentService.updateAppointment(session.userId, id, validated);
    return successResponse({ appointment: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      throw new UnauthorizedError();
    }

    const { id } = await params;
    const deleted = await appointmentService.deleteAppointment(session.userId, id);
    return successResponse({ deleted });
  } catch (err) {
    return handleApiError(err);
  }
}
