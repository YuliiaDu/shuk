'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { adminAccess } from '../../../lib/admin/authorize';
import { updateTaxonomy } from '../../../lib/admin/directory';
import { revalidateDiscoveryTaxonomy } from '../../../lib/discovery/catalog';

export async function taxonomyAction(formData: FormData) {
  const access = await adminAccess();
  if (access.status !== 200) redirect('/admin/sign-in');
  const field = (key: string) => String(formData.get(key) ?? '').trim();
  const result = await updateTaxonomy(field('kind'), field('id'), { en: field('en'), uk: field('uk'), de: field('de') }, formData.get('enabled') === 'on');
  if (!result.ok) redirect(`/admin/taxonomy?error=${result.error}`);
  revalidateDiscoveryTaxonomy();
  revalidatePath('/admin/taxonomy');
  redirect('/admin/taxonomy?saved=1');
}
