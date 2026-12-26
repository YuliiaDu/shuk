import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { publicSupabase } from './supabase/public';

export type ReceiptPayload = { sessionId: string; platformId: string; exp: number };

function secret() {
  const value = process.env.SHUK_SIGNING_SECRET;
  if (!value) throw new Error('SHUK_SIGNING_SECRET is not configured');
  return value;
}

export function signReceipt(payload: ReceiptPayload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = createHmac('sha256', secret()).update(body).digest('base64url');
  return `${body}.${signature}`;
}

export function verifyReceipt(token: string): ReceiptPayload | null {
  const [body, signature] = token.split('.');
  if (!body || !signature) return null;
  const expected = createHmac('sha256', secret()).update(body).digest('base64url');
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString()) as ReceiptPayload;
    if (!payload.sessionId || !payload.platformId || typeof payload.exp !== 'number' || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export function hashToken(token: string) {
  return createHmac('sha256', secret()).update(token).digest('hex');
}

export function newVisitorToken() {
  return randomBytes(32).toString('hex');
}

export async function startSession(journey: 'pass-it-on' | 'find-it', visitorToken?: string) {
  const db = publicSupabase();
  const { data, error } = await db.rpc('start_session', { p_journey: journey, p_visitor_token_hash: visitorToken ? hashToken(visitorToken) : null });
  if (error || !data) throw new Error('Could not start session');
  return data as string;
}

export async function markSessionResults(sessionId: string) {
  const db = publicSupabase();
  const { error } = await db.rpc('mark_session_results', { p_session_id: sessionId });
  if (error) throw new Error('Could not mark results');
}

export async function recordOpening(sessionId: string, platformId: string, eventKey: string) {
  const db = publicSupabase();
  const { data, error } = await db.rpc('record_opening', { p_session_id: sessionId, p_platform_id: platformId, p_event_key: eventKey });
  if (error) throw new Error('Could not record opening');
  return Boolean(data);
}

export async function registerVisitor(tokenHash: string) {
  const db = publicSupabase();
  const { data, error } = await db.rpc('register_visitor', { p_token_hash: tokenHash });
  if (error || !data) throw new Error('Could not register visitor');
  return data as string;
}

export async function withdrawVisitor(tokenHash: string) {
  const db = publicSupabase();
  const { error } = await db.rpc('withdraw_visitor', { p_token_hash: tokenHash });
  if (error) throw new Error('Could not withdraw visitor');
}

export async function linkSessionVisitor(sessionId: string, tokenHash: string) {
  const db = publicSupabase();
  const { error } = await db.rpc('link_session_visitor', { p_session_id: sessionId, p_token_hash: tokenHash });
  if (error) throw new Error('Could not link visitor');
}
