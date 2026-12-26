import { notFound } from 'next/navigation';
import { DiscoveryFlow } from '../../../components/discovery-flow';
import { loadTaxonomy } from '../../../lib/discovery/catalog';
import { isLocale } from '../../../messages/common';

export const dynamic = 'force-dynamic';

export default async function PassItOnPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  let taxonomy;
  try { taxonomy = await loadTaxonomy(); }
  catch { return <main className="guest-main"><section className="state-card" role="alert"><h1>SHUK</h1><p>Catalog temporarily unavailable.</p></section></main>; }
  return <DiscoveryFlow locale={locale} journey="pass-it-on" taxonomy={taxonomy} />;
}
