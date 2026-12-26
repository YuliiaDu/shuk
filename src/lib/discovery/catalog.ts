import { publicSupabase } from '../supabase/public';
import type { Catalog, Localized, Platform, PlatformImportMetadata, TaxonomyItem, Weights } from './types';

type RawPlatform = Omit<Platform, 'descriptions' | 'importMetadata'> & {
  descriptions: Localized & { importMetadata?: PlatformImportMetadata };
};

export async function loadTaxonomy(): Promise<TaxonomyItem[]> {
  const db = publicSupabase();
  const { data, error } = await db.rpc('read_shuk_taxonomy');
  if (error) throw new Error('Could not load taxonomy');
  return (data ?? []) as TaxonomyItem[];
}

export async function loadCatalog(): Promise<Catalog> {
  const db = publicSupabase();
  const [catalogResult, taxonomyResult] = await Promise.all([
    db.rpc('read_shuk_catalog'),
    db.rpc('read_shuk_taxonomy'),
  ]);
  if (catalogResult.error || taxonomyResult.error) throw new Error('Could not load catalog');
  const raw = (catalogResult.data ?? {}) as { weights?: Weights; platforms?: RawPlatform[] };
  const platforms = (raw.platforms ?? []).map(platform => {
    const { importMetadata, ...descriptions } = platform.descriptions;
    return { ...platform, descriptions, importMetadata: importMetadata ?? null };
  });
  return {
    weights: raw.weights ?? { category: 4, locality: 3, language: 2, verification: 1 },
    platforms,
    taxonomy: (taxonomyResult.data ?? []) as TaxonomyItem[],
  };
}
