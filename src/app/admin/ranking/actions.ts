'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { adminAccess } from '../../../lib/admin/authorize';
import { updateWeights } from '../../../lib/admin/directory';
import { revalidateDiscoveryCatalog } from '../../../lib/discovery/catalog';

export async function weightsAction(formData: FormData) {
  const access = await adminAccess();
  if (access.status !== 200) redirect('/admin/sign-in');
  const value = (key: string) => Number(String(formData.get(key) ?? ''));
  const result = await updateWeights(value('category'), value('locality'), value('language'), value('verification'));
  if (!result.ok) redirect(`/admin/ranking?error=${result.error}`);
  revalidateDiscoveryCatalog();
  revalidatePath('/admin/ranking');
  redirect('/admin/ranking?saved=1');
}
