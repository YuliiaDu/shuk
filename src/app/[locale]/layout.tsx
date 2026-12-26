import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { GuestHeader } from '../../components/guest-shell';
import { isLocale, locales } from '../../messages/common';
import { Lora, Onest } from 'next/font/google';
import '../globals.css';

const onest = Onest({ subsets: ['latin', 'cyrillic'], variable: '--font-onest' });
const lora = Lora({ subsets: ['latin', 'cyrillic'], style: 'italic', weight: '500', variable: '--font-lora' });

const titles = {
  en: 'SHUK — Give things a second chance',
  uk: 'SHUK — Дайте речам другий шанс',
  de: 'SHUK — Gib Dingen eine zweite Chance',
} as const;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: isLocale(locale) ? titles[locale] : 'SHUK' };
}

export function generateStaticParams() {
  return locales.map(locale => ({ locale }));
}

export default async function LocaleLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return <html lang={locale} className={`${onest.variable} ${lora.variable}`}><body><div className="guest-shell"><GuestHeader key={locale} locale={locale} />{children}</div></body></html>;
}
