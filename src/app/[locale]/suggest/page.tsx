import { notFound } from 'next/navigation';
import { SuggestForm } from '../../../components/guest-submission';
import { loadTaxonomy } from '../../../lib/discovery/catalog';
import { isLocale } from '../../../messages/common';

export const dynamic = 'force-dynamic';

export default async function SuggestPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <SuggestForm locale={locale} taxonomy={await loadTaxonomy()} />;
}
