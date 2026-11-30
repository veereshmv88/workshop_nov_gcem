import { NextRequest } from 'next/server';
import { LoginInputSchema } from '@/modules/auth/auth.types';
import { authService } from '@/modules/auth/auth.service';
import { setSessionCookie } from '@/modules/auth/session';
import { handleApiError, successResponse } from '@/shared/errors/app-error';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validated = LoginInputSchema.parse(body);
    const session = await authService.login(validated);
    await setSessionCookie(session);

    return successResponse({ user: session });
  } catch (err) {
    return handleApiError(err);
  }
}
