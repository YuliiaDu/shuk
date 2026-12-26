'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { adminAccess } from '../../../lib/admin/authorize';
import { moderateSuggestion } from '../../../lib/admin/directory';

export async function suggestionAction(formData: FormData) {
  const access = await adminAccess();
  if (access.status !== 200) redirect('/admin/sign-in');
  const id = String(formData.get('id') ?? '');
  const decision = String(formData.get('decision') ?? '');
  if (decision !== 'approved' && decision !== 'rejected') redirect('/admin/suggestions?error=INVALID_DECISION');
  const platformId = String(formData.get('platformId') ?? '') || null;
  const result = await moderateSuggestion(id, decision, platformId);
  if (!result.ok) redirect(`/admin/suggestions?error=${result.error}`);
  revalidatePath('/admin/suggestions');
  redirect('/admin/suggestions?saved=1');
}
