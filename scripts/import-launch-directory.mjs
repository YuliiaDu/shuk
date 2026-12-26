import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required');

const SHEET_URL = 'https://docs.google.com/spreadsheets/d/1sBZSaIxGDDi8tkWMqK81MHBZCxprtNaHx-0ll_-jK9M/edit';
const dryRun = process.argv.includes('--dry-run');
const entries = JSON.parse(await readFile(new URL('../supabase/launch-directory.json', import.meta.url), 'utf8'));
const db = createClient(url, serviceKey, { auth: { persistSession: false } });

function platformId(spreadsheetId) {
  const hex = createHash('sha1').update(`shuk-platform:${spreadsheetId}`).digest('hex').slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function importHash(entry) {
  const { id, name, type, destination, descriptions, actions, categories, languages, direct,
    restrictions, restrictionStatus, restrictionExplanations, publication, verificationState,
    lastChecked, notes, reviewNotes } = entry;
  return createHash('sha256').update(JSON.stringify({
    id, name, type, destination, descriptions, actions, categories, languages, direct, restrictions,
    restrictionStatus, restrictionExplanations, publication, verificationState, lastChecked, notes, reviewNotes,
  })).digest('hex');
}

function toRow(entry, expectedVersion) {
  return {
    expectedVersion,
    platform: {
      id: platformId(entry.id),
      name: entry.name,
      type_id: entry.type,
      destination: entry.destination,
      descriptions: entry.descriptions,
      publication: entry.publication,
      verification: entry.verificationState,
      last_checked_at: `${entry.lastChecked}T00:00:00Z`,
      restriction_review_status: entry.restrictionStatus,
    },
    source: {
      spreadsheet_id: entry.id,
      source_sheet_url: SHEET_URL,
      raw_type: entry.rawType,
      raw_actions: entry.rawActions,
      raw_categories: entry.rawCategories,
      raw_languages: entry.rawLanguages,
      raw_coverage: entry.coverage,
      location_detail: entry.where,
      raw_restrictions: entry.restrictions,
      raw_link: entry.rawLink,
      source_urls: entry.sources,
      verification_source: entry.verification,
      source_last_checked: entry.lastChecked,
      notes: entry.notes,
      review_notes: entry.reviewNotes ?? [],
      import_hash: importHash(entry),
    },
    coverage: [{ location_id: 'munich', direct: entry.direct }],
    languages: entry.languages,
    capabilities: entry.actions.flatMap(action =>
      entry.categories.map(category => ({ action_id: action, category_id: category, destination: null }))
    ),
    restrictions: entry.restrictionStatus === 'listed'
      ? [{ action_id: null, category_id: null, impact: 'disclose', subtype_note: null, explanations: entry.restrictionExplanations }]
      : [],
  };
}

async function main() {
  const { data: existing, error: existingError } = await db
    .from('platforms')
    .select('id,version,platform_sources(spreadsheet_id)');
  if (existingError) throw existingError;

  const imported = new Map(existing.map(row => [row.id, row]));
  const ids = new Set(entries.map(entry => platformId(entry.id)));
  const adminCreated = existing.filter(row => !row.platform_sources);
  const removed = existing.filter(row => row.platform_sources && !ids.has(row.id));

  if (removed.length) {
    throw new Error(`Refusing to delete ${removed.length} imported platform(s) no longer in the directory: ${removed.map(r => r.id).join(', ')}`);
  }
  if (adminCreated.length) {
    console.warn(`Leaving ${adminCreated.length} admin-created platform(s) untouched: ${adminCreated.map(r => r.id).join(', ')}`);
  }

  const rows = entries.map(entry => {
    const id = platformId(entry.id);
    const current = imported.get(id);
    if (current?.platform_sources?.spreadsheet_id !== undefined && current.platform_sources.spreadsheet_id !== entry.id) {
      throw new Error(`Platform ${id} is not managed by source ${entry.id}`);
    }
    return toRow(entry, current ? current.version : null);
  });

  const published = entries.filter(entry => entry.publication === 'published').length;
  if (dryRun) {
    console.log(`Would import ${rows.length} rows (${published} published, ${rows.length - published} draft); ${adminCreated.length} admin-created rows untouched.`);
    return;
  }

  const { data: changed, error } = await db.rpc('import_directory_batch', { p_rows: rows });
  if (error) throw error;
  console.log(`Imported ${rows.length} source rows; ${changed} changed (${published} published, ${rows.length - published} draft); ${adminCreated.length} admin-created rows untouched.`);
}

main().catch(error => {
  console.error(error.message ?? error);
  process.exitCode = 1;
});
