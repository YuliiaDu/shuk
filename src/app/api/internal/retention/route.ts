import { NextResponse } from 'next/server';
import { adminAccess } from '../../../../lib/admin/authorize';
import { serverSupabase } from '../../../../lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authorized = cronSecret ? request.headers.get('authorization') === `Bearer ${cronSecret}` : (await adminAccess()).status === 200;
  if (!authorized) return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
  const db = await serverSupabase();
  const { data, error } = await db.rpc('cleanup_measurement');
  if (error) return NextResponse.json({ error: 'RETENTION_FAILED' }, { status: 503 });
  return NextResponse.json(data);
}
