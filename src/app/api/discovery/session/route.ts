import { NextResponse } from 'next/server';
import { startSession } from '../../../../lib/measurement';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const body = await request.json() as { journey?: string };
    if (body.journey !== 'pass-it-on' && body.journey !== 'find-it') return NextResponse.json({ error: 'INVALID_JOURNEY' }, { status: 422 });
    const visitor = request.headers.get('cookie')?.match(/(?:^|;\s*)shuk_visitor=([^;]+)/)?.[1];
    const sessionId = await startSession(body.journey, visitor);
    return NextResponse.json({ sessionId });
  } catch {
    return NextResponse.json({ error: 'MEASUREMENT_UNAVAILABLE' }, { status: 503 });
  }
}
