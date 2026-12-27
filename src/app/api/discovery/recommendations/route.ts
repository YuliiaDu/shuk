import { NextResponse } from 'next/server';
import { loadCatalog } from '../../../../lib/discovery/catalog';
import { parseDiscoveryRequest } from '../../../../lib/discovery/request';
import { rankPlatforms } from '../../../../lib/discovery/rank';
import { buildCards } from '../../../../lib/discovery/cards';
import { markSessionResults, signReceipt, startSession } from '../../../../lib/measurement';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'INVALID_REQUEST' }, { status: 422 }); }
  try {
    const catalog = await loadCatalog();
    const parsed = parseDiscoveryRequest(body, catalog.taxonomy);
    if (!parsed.ok) return NextResponse.json({ error: 'INVALID_REQUEST', fields: parsed.fields }, { status: 422 });
    const ranked = rankPlatforms(parsed.value, catalog);
    const cards = buildCards(ranked, parsed.value, catalog.taxonomy);
    let sessionId = (body as { sessionId?: string }).sessionId || null;
    if (!sessionId) {
      try { sessionId = await startSession(parsed.value.journey); }
      catch { /* Measurement must not block discovery. */ }
    }
    if (sessionId && cards.length > 0) {
      try { await markSessionResults(sessionId); } catch { /* Measurement must not block discovery. */ }
    }
    if (sessionId) {
      const exp = Date.now() + 10 * 60 * 1000;
      for (const card of cards) card.receipt = signReceipt({ sessionId, platformId: card.id, exp });
    }
    return NextResponse.json({ cards, count: cards.length, sessionId });
  } catch {
    return NextResponse.json({ error: 'CATALOG_UNAVAILABLE' }, { status: 503 });
  }
}
