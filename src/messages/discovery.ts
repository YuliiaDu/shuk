import type { Locale } from '../lib/discovery/types';

export const discoveryCopy = {
  en: {
    passItOn: { title: 'Pass it on', step: 'Pass it on · Step 1 of 1', heading: 'What do you have?', submit: 'Show recommendations' },
    findIt: { title: 'Find it', step: 'Find it · Step 1 of 1', heading: 'What do you want to find?', submit: 'Show recommendations' },
    action: 'Action', category: 'Category', location: 'Location', platformLanguage: 'Platform language',
    actionHint: 'Select one or more actions. A match can support any selected action.',
    categoryHint: 'Leave all unselected to search every category.',
    languageHint: 'Leave all unselected to include every language. Selected languages boost matches but never hide others.', locationHint: 'Select the area to search.',
    results: {
      yourSearch: 'Your search', edit: 'Edit search', places: (n: number) => `${n} ${n === 1 ? 'place' : 'places'} for you`,
      why: 'Why:', coverage: 'Coverage:', languages: 'Languages:', actions: 'Actions:',
      verified: 'Verified', needsCheck: 'Needs check', unverified: 'Unverified', restriction: 'Restriction:',
      openOn: 'Open on', emptyTitle: 'No places found', emptyBody: 'Try another category or action.',
      errorTitle: 'Could not load recommendations', errorBody: 'Please try again.', retry: 'Retry',
      feedback: 'Did SHUK help you?', yes: 'Yes', notReally: 'Not really', suggest: 'Know a better platform? Suggest it',
      backHome: 'Back to home', loading: 'Finding places…', thanks: 'Thanks — your answer was recorded.', opensNew: '(opens in a new tab)',
    },
    reason: (action: string, categories: string, location: string) => `Supports ${action} for ${categories} in ${location}.`,
  },
  uk: {
    passItOn: { title: 'Передати далі', step: 'Передати далі · Крок 1 з 1', heading: 'Що у вас є?', submit: 'Показати рекомендації' },
    findIt: { title: 'Знайти річ', step: 'Знайти річ · Крок 1 з 1', heading: 'Що ви хочете знайти?', submit: 'Показати рекомендації' },
    action: 'Дія', category: 'Категорія', location: 'Місце', platformLanguage: 'Мова платформи',
    actionHint: 'Виберіть одну або кілька дій. Підійде будь-яка з вибраних дій.',
    categoryHint: 'Залиште все невибраним, щоб шукати в усіх категоріях.',
    languageHint: 'Залиште все невибраним, щоб врахувати всі мови. Вибрані мови підвищують позицію, але не приховують інші.', locationHint: 'Виберіть місце для пошуку.',
    results: {
      yourSearch: 'Ваш пошук', edit: 'Змінити пошук', places: (n: number) => `${n} ${n === 1 ? 'місце' : n < 5 ? 'місця' : 'місць'} для вас`,
      why: 'Чому:', coverage: 'Покриття:', languages: 'Мови:', actions: 'Дії:',
      verified: 'Перевірено', needsCheck: 'Потрібна перевірка', unverified: 'Не перевірено', restriction: 'Обмеження:',
      openOn: 'Відкрити на', emptyTitle: 'Місць не знайдено', emptyBody: 'Спробуйте іншу категорію або дію.',
      errorTitle: 'Не вдалося завантажити рекомендації', errorBody: 'Спробуйте ще раз.', retry: 'Повторити',
      feedback: 'SHUK допоміг вам?', yes: 'Так', notReally: 'Не дуже', suggest: 'Знаєте кращу платформу? Запропонуйте її',
      backHome: 'На головну', loading: 'Шукаємо місця…', thanks: 'Дякуємо — вашу відповідь збережено.', opensNew: '(відкриється в новій вкладці)',
    },
    reason: (action: string, categories: string, location: string) => `Підтримує дію «${action}» для категорій: ${categories} у ${location}.`,
  },
  de: {
    passItOn: { title: 'Weitergeben', step: 'Weitergeben · Schritt 1 von 1', heading: 'Was hast du?', submit: 'Empfehlungen anzeigen' },
    findIt: { title: 'Finden', step: 'Finden · Schritt 1 von 1', heading: 'Was möchtest du finden?', submit: 'Empfehlungen anzeigen' },
    action: 'Aktion', category: 'Kategorie', location: 'Ort', platformLanguage: 'Plattformsprache',
    actionHint: 'Wähle eine oder mehrere Aktionen. Eine passende Aktion genügt.',
    categoryHint: 'Keine Auswahl bedeutet alle Kategorien.',
    languageHint: 'Keine Auswahl bedeutet alle Sprachen. Ausgewählte Sprachen verbessern die Platzierung, blenden aber keine Ergebnisse aus.', locationHint: 'Wähle den Suchbereich.',
    results: {
      yourSearch: 'Deine Suche', edit: 'Suche bearbeiten', places: (n: number) => `${n} ${n === 1 ? 'Ort' : 'Orte'} für dich`,
      why: 'Warum:', coverage: 'Abdeckung:', languages: 'Sprachen:', actions: 'Aktionen:',
      verified: 'Verifiziert', needsCheck: 'Prüfung nötig', unverified: 'Nicht verifiziert', restriction: 'Einschränkung:',
      openOn: 'Öffnen auf', emptyTitle: 'Keine Orte gefunden', emptyBody: 'Versuche eine andere Kategorie oder Aktion.',
      errorTitle: 'Empfehlungen konnten nicht geladen werden', errorBody: 'Bitte versuche es erneut.', retry: 'Erneut versuchen',
      feedback: 'Hat SHUK dir geholfen?', yes: 'Ja', notReally: 'Nicht wirklich', suggest: 'Kennst du eine bessere Plattform? Schlag sie vor',
      backHome: 'Zur Startseite', loading: 'Orte werden gesucht…', thanks: 'Danke — deine Antwort wurde gespeichert.', opensNew: '(öffnet in neuem Tab)',
    },
    reason: (action: string, categories: string, location: string) => `Unterstützt ${action} für ${categories} in ${location}.`,
  },
} satisfies Record<Locale, unknown>;

export function taxonomyLabel(taxonomy: { kind: string; id: string; labels: Record<Locale, string> }[], kind: string, id: string, locale: Locale) {
  return taxonomy.find(t => t.kind === kind && t.id === id)?.labels[locale] ?? id;
}
