import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = process.argv[2];
const site = process.env.SHUK_SITE_URL ?? 'https://shuk-three.vercel.app';

if (!url || !serviceKey) throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required');
if (!email) throw new Error('Usage: npm run admin:link -- <email>');

const db = createClient(url, serviceKey, { auth: { persistSession: false } });
const redirectTo = `${site}/admin/accept-invite`;

const { data: list, error: listError } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
if (listError) throw listError;
const existing = list.users.find(user => user.email?.toLowerCase() === email.toLowerCase());

if (!existing) {
  const { data, error } = await db.auth.admin.generateLink({ type: 'invite', email, options: { redirectTo } });
  if (error) throw error;
  const { error: memberError } = await db.from('admin_memberships').upsert({ user_id: data.user.id, active: true }, { onConflict: 'user_id' });
  if (memberError) throw memberError;
  console.log(`Invited ${email} and granted admin membership.`);
  console.log(data.properties.action_link);
} else {
  const { data, error } = await db.auth.admin.generateLink({ type: 'recovery', email, options: { redirectTo } });
  if (error) throw error;
  const { error: memberError } = await db.from('admin_memberships').upsert({ user_id: existing.id, active: true }, { onConflict: 'user_id' });
  if (memberError) throw memberError;
  console.log(`Issued a password link for ${email}. Existing password is unchanged until it is used.`);
  console.log(data.properties.action_link);
}

console.log('\nSingle use. Open it once, choose a password, then sign in at /admin/sign-in.');
