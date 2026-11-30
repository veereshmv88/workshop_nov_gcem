import { NextRequest } from 'next/server';
import { RegisterInputSchema } from '@/modules/auth/auth.types';
import { authService } from '@/modules/auth/auth.service';
import { setSessionCookie } from '@/modules/auth/session';
import { handleApiError, successResponse } from '@/shared/errors/app-error';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validated = RegisterInputSchema.parse(body);
    const session = await authService.register(validated);
    await setSessionCookie(session);

    return successResponse({ user: session }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
