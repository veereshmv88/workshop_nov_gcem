import { clearSessionCookie } from '@/modules/auth/session';
import { handleApiError, successResponse } from '@/shared/errors/app-error';

export async function POST() {
  try {
    await clearSessionCookie();
    return successResponse({ message: 'Logged out successfully' });
  } catch (err) {
    return handleApiError(err);
  }
}
