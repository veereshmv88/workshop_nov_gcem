import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getCurrentSession } from '@/modules/auth/session';
import { userService } from '@/modules/users/user.service';
import { handleApiError, successResponse, UnauthorizedError } from '@/shared/errors/app-error';

export const dynamic = 'force-dynamic';

const UpdateProfileSchema = z.object({
  fullName: z.string().min(2).optional(),
  bio: z.string().max(500).optional(),
  profileImage: z.string().url().or(z.string().length(0)).optional(),
  timeZone: z.string().min(1).optional(),
});

export async function PUT(req: NextRequest) {
  try {
    const session = await getCurrentSession();
    if (!session) {
      throw new UnauthorizedError('Not authenticated');
    }

    const body = await req.json();
    const validated = UpdateProfileSchema.parse(body);

    const updated = await userService.updateProfile(session.userId, validated);
    return successResponse({ profile: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
