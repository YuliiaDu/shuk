import { revalidateTag, unstable_cache } from 'next/cache.js';
import { publicSupabase } from '../supabase/public.ts';
import type { Catalog, Localized, Platform, PlatformImportMetadata, TaxonomyItem, Weights } from './types';

type RawPlatform = Omit<Platform, 'descriptions' | 'importMetadata'> & {
  descriptions: Localized & { importMetadata?: PlatformImportMetadata };
};

const TAXONOMY_TAG = 'discovery-taxonomy';
const CATALOG_TAG = 'discovery-catalog';

async function readTaxonomy(): Promise<TaxonomyItem[]> {
  const db = publicSupabase();
  const { data, error } = await db.rpc('read_shuk_taxonomy');
  if (error) throw new Error('Could not load taxonomy');
  return (data ?? []) as TaxonomyItem[];
}

export const loadTaxonomy = unstable_cache(readTaxonomy, ['shuk-taxonomy'], { revalidate: 300, tags: [TAXONOMY_TAG] });

export async function readCatalog(getTaxonomy: () => Promise<TaxonomyItem[]>): Promise<Catalog> {
  const db = publicSupabase();
  const [catalogResult, taxonomy] = await Promise.all([
    db.rpc('read_shuk_catalog'),
    getTaxonomy(),
  ]);
  if (catalogResult.error) throw new Error('Could not load catalog');
  const raw = (catalogResult.data ?? {}) as { weights?: Weights; platforms?: RawPlatform[] };
  const platforms = (raw.platforms ?? []).map(platform => {
    const { importMetadata, ...descriptions } = platform.descriptions;
    return { ...platform, descriptions, importMetadata: importMetadata ?? null };
  });
  return {
    weights: raw.weights ?? { category: 4, locality: 3, language: 2, verification: 1 },
    platforms,
    taxonomy,
  };
}

export const loadCatalog = unstable_cache(() => readCatalog(loadTaxonomy), ['shuk-catalog'], { revalidate: 30, tags: [CATALOG_TAG] });

export function revalidateDiscoveryCatalog() {
  revalidateTag(CATALOG_TAG, 'max');
}

export function revalidateDiscoveryTaxonomy() {
  revalidateTag(TAXONOMY_TAG, 'max');
  revalidateDiscoveryCatalog();
}
