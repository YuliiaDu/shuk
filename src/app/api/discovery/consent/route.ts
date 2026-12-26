import { NextResponse } from 'next/server';
import { hashToken, linkSessionVisitor, newVisitorToken, registerVisitor, withdrawVisitor } from '../../../../lib/measurement';

export const runtime = 'nodejs';

const COOKIE = 'shuk_visitor';
const options = { httpOnly: true, sameSite: 'lax' as const, path: '/' };

function readToken(request: Request) {
  const header = request.headers.get('cookie') ?? '';
  for (const part of header.split(';')) {
    const [name, ...value] = part.trim().split('=');
    if (name === COOKIE && value.length) return value.join('=');
  }
  return undefined;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { optIn?: boolean; sessionId?: string };
    const current = readToken(request);
    if (body.optIn) {
      const token = newVisitorToken();
      const hash = hashToken(token);
      await registerVisitor(hash);
      if (body.sessionId) await linkSessionVisitor(body.sessionId, hash);
      const response = NextResponse.json({ optedIn: true });
      response.cookies.set(COOKIE, token, { ...options, secure: process.env.NODE_ENV === 'production', maxAge: 90 * 24 * 60 * 60 });
      return response;
    }
    if (current) await withdrawVisitor(hashToken(current));
    const response = NextResponse.json({ optedIn: false });
    response.cookies.set(COOKIE, '', { ...options, secure: process.env.NODE_ENV === 'production', maxAge: 0 });
    return response;
  } catch {
    return NextResponse.json({ error: 'MEASUREMENT_UNAVAILABLE' }, { status: 503 });
  }
}
