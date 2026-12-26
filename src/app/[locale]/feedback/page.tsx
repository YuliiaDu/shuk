import { notFound } from 'next/navigation';
import { FeedbackForm } from '../../../components/guest-submission';
import { isLocale } from '../../../messages/common';

export default async function FeedbackPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <FeedbackForm locale={locale} />;
}
