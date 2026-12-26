import { NextResponse } from 'next/server';
import { recordOpening, verifyReceipt } from '../../../../lib/measurement';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    const body = await request.json() as { receipt?: string; eventKey?: string };
    if (!body.receipt || !body.eventKey) return NextResponse.json({ error: 'INVALID_REQUEST' }, { status: 422 });
    const payload = verifyReceipt(body.receipt);
    if (!payload) return NextResponse.json({ error: 'INVALID_RECEIPT' }, { status: 400 });
    await recordOpening(payload.sessionId, payload.platformId, body.eventKey);
    return NextResponse.json({ accepted: true }, { status: 202 });
  } catch {
    return NextResponse.json({ error: 'MEASUREMENT_UNAVAILABLE' }, { status: 503 });
  }
}
