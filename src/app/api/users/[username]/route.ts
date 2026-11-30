import { NextRequest } from 'next/server';
import { userService } from '@/modules/users/user.service';
import { appointmentService } from '@/modules/appointments/appointment.service';
import { handleApiError, successResponse } from '@/shared/errors/app-error';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: Promise<{ username: string }> }) {
  try {
    const { username } = await params;
    const user = await userService.getProfileByUsername(username);
    const appointmentTypes = await appointmentService.getHostAppointments(user.id, true);

    return successResponse({
      host: {
        id: user.id,
        fullName: user.profile?.fullName,
        username: user.profile?.username,
        bio: user.profile?.bio,
        profileImage: user.profile?.profileImage,
        timeZone: user.profile?.timeZone || 'UTC',
      },
      appointmentTypes,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
