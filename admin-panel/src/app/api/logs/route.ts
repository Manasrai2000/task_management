import { NextRequest, NextResponse } from 'next/server';

const LOGGER_URL =
  process.env.SOL9X_LOGGING_URL || 'https://api.logger.sol9x.in/api/v1/logs';

export async function POST(req: NextRequest): Promise<NextResponse> {
  const apiKey = (process.env.SOL9X_LOGGING_API_KEY || '').trim();
  if (!apiKey) {
    return NextResponse.json({ skipped: true }, { status: 202 });
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const upstream = await fetch(LOGGER_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
      },
      body: JSON.stringify({
        service: 'admin-panel',
        source: 'frontend',
        environment: process.env.NODE_ENV || 'production',
        ...body,
      }),
      signal: AbortSignal.timeout(5000),
    });

    return NextResponse.json({ ok: upstream.ok }, { status: upstream.ok ? 202 : 502 });
  } catch {
    return NextResponse.json({ ok: false }, { status: 502 });
  }
}
