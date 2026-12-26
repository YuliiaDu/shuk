import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ActionLink } from '../../components/controls';
import { copy, isLocale } from '../../messages/common';

export const metadata = { title: 'SHUK — Munich secondhand discovery' };

export default async function GuestHome({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const text = copy[locale];
  return <main className="guest-main">
    <section className="introduction"><h1>{text.headline[0]}<em>{text.headline[1]}</em>{text.headline[2]}</h1><p>{text.intro}</p></section>
    <div className="journeys">
      <section className="journey journey--pass"><h2>{text.passOn}</h2><p>{text.have}</p><ActionLink href={`/${locale}/pass-it-on`} label={`${text.start}: ${text.passOn}`} tone="light">{text.start}</ActionLink></section>
      <section className="journey journey--find"><h2>{text.find}</h2><p>{text.want}</p><ActionLink href={`/${locale}/find-it`} label={`${text.start}: ${text.find}`} tone="dark">{text.start}</ActionLink></section>
    </div>
    <section className="instructions"><h2>{text.how}</h2><ol>{text.steps.map((step, index) => <li key={step}><span aria-hidden="true">{index + 1}</span>{step}</li>)}</ol></section>
    <footer className="support"><Link href={`/${locale}/suggest`}>{text.suggest}</Link><Link href={`/${locale}/feedback`}>{text.feedback}</Link></footer>
  </main>;
}
