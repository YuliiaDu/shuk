import { NextResponse } from 'next/server';
import { publicSupabase } from '../../../lib/supabase/public';
import { clientKey, rateLimit } from '../../../lib/rate-limit';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  if (!rateLimit(`suggest:${clientKey(request)}`)) return NextResponse.json({ error: 'RATE_LIMITED' }, { status: 429 });
  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; } catch { return NextResponse.json({ error: 'INVALID_REQUEST' }, { status: 422 }); }
  const db = publicSupabase();
  const { data, error } = await db.rpc('submit_suggestion', {
    p_idempotency_key: body.idempotencyKey,
    p_name: body.name,
    p_url: body.url,
    p_type: body.type,
    p_categories: body.categories,
    p_languages: body.languages,
    p_comment: body.comment ?? null,
  });
  if (error) {
    if (error.message.includes('IDEMPOTENCY_CONFLICT')) return NextResponse.json({ error: 'IDEMPOTENCY_CONFLICT' }, { status: 409 });
    if (/INVALID_|INVALID/.test(error.message)) return NextResponse.json({ error: 'INVALID_REQUEST', message: error.message }, { status: 422 });
    return NextResponse.json({ error: 'SUBMISSION_UNAVAILABLE' }, { status: 503 });
  }
  return NextResponse.json(data, { status: 201 });
}
