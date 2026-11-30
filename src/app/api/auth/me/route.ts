import { getCurrentSession } from '@/modules/auth/session';
import { userService } from '@/modules/users/user.service';
import { handleApiError, successResponse, UnauthorizedError } from '@/shared/errors/app-error';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const session = await getCurrentSession();
    if (!session) {
      throw new UnauthorizedError('Not authenticated');
    }

    const user = await userService.getProfileById(session.userId);

    return successResponse({
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        fullName: user.profile?.fullName,
        username: user.profile?.username,
        profileImage: user.profile?.profileImage,
        bio: user.profile?.bio,
        timeZone: user.profile?.timeZone,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
