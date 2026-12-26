import { serverSupabase } from '../supabase/server';

export type PlatformInput = {
  id: string | null;
  name: string;
  type: string;
  destination: string;
  descriptions: Record<'en' | 'uk' | 'de', string>;
  publication: 'draft' | 'published' | 'inactive' | 'archived';
  verification: 'unverified' | 'verified' | 'needs_check';
  lastCheckedAt: string | null;
  restrictionStatus: 'unknown' | 'none' | 'listed';
  rankAdjustment: number;
  version: number | null;
  coverage: { location: string; direct: boolean }[];
  languages: string[];
  capabilities: { action: string; category: string; destination: string | null }[];
  restrictions: { action: string | null; category: string | null; impact: 'exclude' | 'disclose'; subtype: string | null; explanations: Record<'en' | 'uk' | 'de', string> }[];
};

export type AdminResult = { ok: true; data: unknown } | { ok: false; status: number; error: string };

function failure(error: { message?: string; code?: string }): AdminResult {
  const message = error.message ?? '';
  if (error.code === '42501' || message.includes('FORBIDDEN')) return { ok: false, status: 403, error: 'FORBIDDEN' };
  if (message.includes('STALE_VERSION')) return { ok: false, status: 409, error: 'STALE_VERSION' };
  if (message.includes('NOT_FOUND')) return { ok: false, status: 404, error: 'NOT_FOUND' };
  if (/INVALID_|INCOMPLETE_|VERIFICATION_DATE/.test(message)) return { ok: false, status: 422, error: message.split('\n')[0] };
  return { ok: false, status: 503, error: 'SAVE_FAILED' };
}

export async function savePlatform(input: PlatformInput): Promise<AdminResult> {
  const db = await serverSupabase();
  const { data, error } = await db.rpc('admin_save_platform', {
    p_id: input.id,
    p_name: input.name,
    p_type: input.type,
    p_destination: input.destination,
    p_descriptions: input.descriptions,
    p_publication: input.publication,
    p_verification: input.verification,
    p_last_checked_at: input.lastCheckedAt,
    p_restriction_status: input.restrictionStatus,
    p_rank_adjustment: input.rankAdjustment,
    p_version: input.version,
    p_coverage: input.coverage,
    p_languages: input.languages,
    p_capabilities: input.capabilities,
    p_restrictions: input.restrictions,
  });
  if (error) return failure(error);
  return { ok: true, data };
}

export async function setPlatformStatus(id: string, publication: string, version: number): Promise<AdminResult> {
  const db = await serverSupabase();
  const { data, error } = await db.rpc('admin_set_platform_status', { p_id: id, p_publication: publication, p_version: version });
  if (error) return failure(error);
  return { ok: true, data };
}

export async function verifyPlatform(id: string, version: number): Promise<AdminResult> {
  const db = await serverSupabase();
  const { data, error } = await db.rpc('admin_verify_platform', { p_id: id, p_version: version });
  if (error) return failure(error);
  return { ok: true, data };
}

export async function updateTaxonomy(kind: string, id: string, labels: Record<'en' | 'uk' | 'de', string>, enabled: boolean): Promise<AdminResult> {
  const db = await serverSupabase();
  const { data, error } = await db.rpc('admin_update_taxonomy', { p_kind: kind, p_id: id, p_labels: labels, p_enabled: enabled });
  if (error) return failure(error);
  return { ok: true, data };
}

export async function updateWeights(category: number, locality: number, language: number, verification: number): Promise<AdminResult> {
  const db = await serverSupabase();
  const { data, error } = await db.rpc('admin_update_weights', { p_category: category, p_locality: locality, p_language: language, p_verification: verification });
  if (error) return failure(error);
  return { ok: true, data };
}

export async function moderateSuggestion(id: string, decision: 'approved' | 'rejected', platformId: string | null): Promise<AdminResult> {
  const db = await serverSupabase();
  const { data, error } = await db.rpc('admin_moderate_suggestion', { p_id: id, p_decision: decision, p_platform_id: platformId });
  if (error) return failure(error);
  return { ok: true, data };
}
