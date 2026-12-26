import { NextResponse } from 'next/server';
import { publicSupabase } from '../../../lib/supabase/public';
import { clientKey, rateLimit } from '../../../lib/rate-limit';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  if (!rateLimit(`feedback:${clientKey(request)}`)) return NextResponse.json({ error: 'RATE_LIMITED' }, { status: 429 });
  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; } catch { return NextResponse.json({ error: 'INVALID_REQUEST' }, { status: 422 }); }
  const db = publicSupabase();
  const { data, error } = await db.rpc('submit_feedback', {
    p_idempotency_key: body.idempotencyKey,
    p_answer: body.answer,
    p_comment: body.comment ?? null,
    p_session_id: body.sessionId ?? null,
  });
  if (error) {
    if (error.message.includes('IDEMPOTENCY_CONFLICT')) return NextResponse.json({ error: 'IDEMPOTENCY_CONFLICT' }, { status: 409 });
    if (/INVALID_/.test(error.message)) return NextResponse.json({ error: 'INVALID_REQUEST', message: error.message }, { status: 422 });
    return NextResponse.json({ error: 'SUBMISSION_UNAVAILABLE' }, { status: 503 });
  }
  return NextResponse.json(data, { status: 201 });
}
