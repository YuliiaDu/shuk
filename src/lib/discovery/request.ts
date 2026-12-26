import type { DiscoveryRequest, Journey, Locale, TaxonomyItem } from './types';

const journeys: Journey[] = ['pass-it-on', 'find-it'];
const locales: Locale[] = ['en', 'uk', 'de'];

export type RequestResult =
  | { ok: true; value: DiscoveryRequest }
  | { ok: false; fields: Record<string, string> };

export function parseDiscoveryRequest(input: unknown, taxonomy: TaxonomyItem[]): RequestResult {
  const fields: Record<string, string> = {};
  if (!input || typeof input !== 'object') return { ok: false, fields: { request: 'Invalid request' } };
  const raw = input as Record<string, unknown>;
  const journey = raw.journey;
  const action = raw.action;
  const categories = raw.categories;
  const location = raw.location;
  const languages = raw.languages ?? [];
  const locale = raw.locale;

  if (typeof journey !== 'string' || !journeys.includes(journey as Journey)) fields.journey = 'Choose a journey';
  if (typeof action !== 'string' || !taxonomy.some(t => t.kind === 'action' && t.id === action && t.journey === journey)) fields.action = 'Choose an action for this journey';
  if (!Array.isArray(categories) || categories.length === 0 || categories.length > 7 || new Set(categories).size !== categories.length || categories.some(c => typeof c !== 'string' || !taxonomy.some(t => t.kind === 'category' && t.id === c))) fields.categories = 'Choose at least one category';
  if (typeof location !== 'string' || !taxonomy.some(t => t.kind === 'location' && t.id === location)) fields.location = 'Choose a location';
  if (!Array.isArray(languages) || languages.length > 4 || new Set(languages).size !== languages.length || languages.some(l => typeof l !== 'string' || !taxonomy.some(t => t.kind === 'language' && t.id === l))) fields.languages = 'Choose valid platform languages';
  if (typeof locale !== 'string' || !locales.includes(locale as Locale)) fields.locale = 'Choose a language';

  if (Object.keys(fields).length) return { ok: false, fields };
  return {
    ok: true,
    value: {
      journey: journey as Journey,
      action: action as string,
      categories: categories as string[],
      location: location as string,
      languages: languages as string[],
      locale: locale as Locale,
    },
  };
}
