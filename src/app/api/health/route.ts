import { NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/postgres/client';
import { valkey } from '@/infrastructure/valkey/client';

export const dynamic = 'force-dynamic';

export async function GET() {
  const checks: {
    postgres: { ok: boolean; latencyMs?: number; error?: string };
    valkey: { ok: boolean; mode?: string };
  } = {
    postgres: { ok: false },
    valkey: { ok: false },
  };

  const pgStart = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.postgres = { ok: true, latencyMs: Date.now() - pgStart };
  } catch (err) {
    checks.postgres = {
      ok: false,
      latencyMs: Date.now() - pgStart,
      error: err instanceof Error ? err.message : 'PostgreSQL connection failed',
    };
  }

  try {
    await valkey.set('health:ping', 'ok', 'EX', 10);
    const pong = await valkey.get('health:ping');
    checks.valkey = {
      ok: pong === 'ok',
      mode: valkey.isUsingRealValkey() ? 'aiven-valkey' : 'in-memory-fallback',
    };
  } catch {
    checks.valkey = { ok: false, mode: 'unavailable' };
  }

  const allOk = checks.postgres.ok;
  return NextResponse.json(
    {
      success: allOk,
      status: allOk ? 'healthy' : 'degraded',
      timestamp: new Date().toISOString(),
      services: checks,
    },
    { status: allOk ? 200 : 503 }
  );
}
