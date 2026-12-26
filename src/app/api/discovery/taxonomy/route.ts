import { NextResponse } from 'next/server';
import { loadTaxonomy } from '../../../../lib/discovery/catalog';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    return NextResponse.json({ taxonomy: await loadTaxonomy() });
  } catch {
    return NextResponse.json({ error: 'CATALOG_UNAVAILABLE' }, { status: 503 });
  }
}
