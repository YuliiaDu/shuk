'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useRef, useState, type KeyboardEvent } from 'react';
import { copy, locales, type Locale } from '../messages/common';

const labels = { en: 'EN', uk: 'UA', de: 'DE' };
const languageNames = { en: 'English', uk: 'Українська', de: 'Deutsch' };

export function GuestHeader({ locale }: { locale: Locale }) {
  const path = usePathname();
  const router = useRouter();
  const refs = useRef<Record<Locale, HTMLButtonElement | null>>({ en: null, uk: null, de: null });
  const [focusedLocale, setFocusedLocale] = useState<Locale>(locale);

  function changeLocale(language: Locale) {
    if (language === locale) return;
    router.push(path.replace(/^\/[^/]+/, `/${language}`));
  }

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, language: Locale) {
    const current = locales.indexOf(language);
    let next = current;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (current + 1) % locales.length;
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (current - 1 + locales.length) % locales.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = locales.length - 1;
    else return;
    event.preventDefault();
    const target = locales[next];
    setFocusedLocale(target);
    refs.current[target]?.focus();
  }

  return <header className="guest-header">
    <Link href={`/${locale}`} className="wordmark">SHUK</Link>
    <nav aria-label={copy[locale].language}>
      <div className="language-switch" role="radiogroup" aria-label={copy[locale].language}>
        {locales.map(language => <button
          key={language}
          ref={element => { refs.current[language] = element; }}
          type="button"
          role="radio"
          aria-checked={language === locale}
          aria-label={`${labels[language]} — ${languageNames[language]}`}
          lang={language}
          tabIndex={focusedLocale === language ? 0 : -1}
          onFocus={() => setFocusedLocale(language)}
          onKeyDown={event => moveFocus(event, language)}
          onClick={() => changeLocale(language)}
        >
          {labels[language]}
        </button>)}
      </div>
    </nav>
  </header>;
}
