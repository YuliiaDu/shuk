export type Locale = 'en' | 'uk' | 'de';
export type Journey = 'pass-it-on' | 'find-it';
export type Localized = Record<Locale, string>;
export type TaxonomyKind = 'category' | 'location' | 'language' | 'action' | 'type';

export type TaxonomyItem = {
  kind: TaxonomyKind;
  id: string;
  labels: Localized;
  journey: Journey | null;
};

export type Weights = {
  category: number;
  locality: number;
  language: number;
  verification: number;
};

export type PlatformImportMetadata = {
  spreadsheetId: string;
  rawType: string;
  rawActions: string[];
  rawCategories: string[];
  rawLanguages: string[];
  rawCoverage: string;
  where: string;
  rawRestrictions: string;
  rawLink: string;
  sources: string[];
  verificationSource: string;
  lastChecked: string;
  notes: string;
};

export type Platform = {
  id: string;
  name: string;
  type: string;
  destination: string;
  descriptions: Localized;
  verification: 'unverified' | 'verified' | 'needs_check';
  lastCheckedAt: string | null;
  rankAdjustment: number;
  importMetadata: PlatformImportMetadata | null;
  coverage: { location: string; direct: boolean }[];
  languages: string[];
  capabilities: { action: string; category: string; destination: string | null }[];
  restrictions: {
    action: string | null;
    category: string | null;
    impact: 'exclude' | 'disclose';
    subtypeNote: string | null;
    explanations: Localized;
  }[];
};

export type Catalog = {
  weights: Weights;
  platforms: Platform[];
  taxonomy: TaxonomyItem[];
};

export type DiscoveryRequest = {
  journey: Journey;
  actions: string[];
  categories: string[];
  location: string;
  languages: string[];
  locale: Locale;
};

export type RankedPlatform = {
  platform: Platform;
  score: number;
  matchedCategories: string[];
  matchedCapability: { action: string; category: string; destination: string | null };
  applicableRestrictions: Platform['restrictions'];
  directCoverage: boolean;
  languageOverlap: number;
};

export type RecommendationCard = {
  id: string;
  name: string;
  typeLabel: string;
  description: string;
  reason: string;
  coverageLabel: string;
  languagesLabel: string;
  actionLabel: string;
  restrictions: { impact: 'exclude' | 'disclose'; text: string }[];
  verification: Platform['verification'];
  verificationLabel: string;
  lastCheckedAt: string | null;
  destination: string;
  receipt?: string;
};
