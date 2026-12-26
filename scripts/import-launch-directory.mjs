import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const adminEmail = process.env.SHUK_TEST_ADMIN_EMAIL;

if (!url || !serviceKey || !adminEmail) {
  throw new Error('NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SHUK_TEST_ADMIN_EMAIL are required');
}

const entries = JSON.parse(await readFile(new URL('../supabase/launch-directory.json', import.meta.url), 'utf8'));
const db = createClient(url, serviceKey, { auth: { persistSession: false } });

function platformId(spreadsheetId) {
  const hex = createHash('sha1').update(`shuk-platform:${spreadsheetId}`).digest('hex').slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

async function adminUserId() {
  const { data, error } = await db.auth.admin.listUsers({ page: 1, perPage: 100 });
  if (error) throw error;
  const user = data.users.find(candidate => candidate.email === adminEmail);
  if (!user) throw new Error(`Admin user ${adminEmail} not found`);
  return user.id;
}

async function replaceRows(table, ids, rows) {
  const { error: deleteError } = await db.from(table).delete().in('platform_id', ids);
  if (deleteError) throw deleteError;
  if (!rows.length) return;
  const { error: insertError } = await db.from(table).insert(rows);
  if (insertError) throw insertError;
}

async function main() {
  const verifiedBy = await adminUserId();
  const ids = entries.map(entry => platformId(entry.id));
  const { data: existing, error: existingError } = await db.from('platforms').select('id,name');
  if (existingError) throw existingError;
  const staleIds = (existing ?? [])
    .filter(platform => !ids.includes(platform.id))
    .map(platform => platform.id);
  if (staleIds.length) {
    const { error: staleError } = await db.from('platforms').delete().in('id', staleIds);
    if (staleError) throw staleError;
  }
  const platformRows = entries.map(entry => {
    const description = `${entry.name}. ${entry.notes}`;
    return {
      id: platformId(entry.id),
      name: entry.name,
      type_id: entry.type,
      destination: entry.destination,
      descriptions: {
        en: description,
        uk: description,
        de: description,
        importMetadata: {
          spreadsheetId: entry.id,
          rawType: entry.rawType,
          rawActions: entry.rawActions,
          rawCategories: entry.rawCategories,
          rawLanguages: entry.rawLanguages,
          rawCoverage: entry.coverage,
          where: entry.where,
          rawRestrictions: entry.restrictions,
          rawLink: entry.rawLink,
          sources: entry.sources,
          verificationSource: entry.verification,
          lastChecked: entry.lastChecked,
          notes: entry.notes,
        },
      },
      publication: entry.publication,
      verification: entry.verificationState,
      last_checked_at: `${entry.lastChecked}T00:00:00Z`,
      verified_by: entry.verificationState === 'verified' ? verifiedBy : null,
      restriction_review_status: entry.restrictionStatus,
      rank_adjustment: 0,
      version: 1,
    };
  });

  const { error: platformError } = await db.from('platforms').upsert(platformRows, { onConflict: 'id' });
  if (platformError) throw platformError;

  await replaceRows('platform_coverage', ids, entries.map(entry => ({
    platform_id: platformId(entry.id),
    location_id: 'munich',
    direct: entry.direct,
  })));

  await replaceRows('platform_languages', ids, entries.flatMap(entry =>
    entry.languages.map(language => ({
      platform_id: platformId(entry.id),
      language_id: language,
    }))
  ));

  await replaceRows('platform_capabilities', ids, entries.flatMap(entry =>
    entry.actions.flatMap(action =>
      entry.categories.map(category => ({
        platform_id: platformId(entry.id),
        action_id: action,
        category_id: category,
        destination: null,
      }))
    )
  ));

  await replaceRows('platform_restrictions', ids, entries
    .filter(entry => entry.restrictionStatus === 'listed')
    .map(entry => ({
      platform_id: platformId(entry.id),
      action_id: null,
      category_id: null,
      subtype_note: null,
      impact: 'disclose',
      explanations: {
        en: entry.restrictions,
        uk: entry.restrictions,
        de: entry.restrictions,
      },
    }))
  );

  const published = entries.filter(entry => entry.publication === 'published').length;
  console.log(`Imported ${entries.length} launch-directory candidates (${published} published, ${entries.length - published} draft); removed ${staleIds.length} stale platform rows.`);
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
