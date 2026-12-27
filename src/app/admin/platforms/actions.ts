'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { adminAccess } from '../../../lib/admin/authorize';
import { savePlatform, setPlatformStatus, verifyPlatform, type PlatformInput } from '../../../lib/admin/directory';
import { revalidateDiscoveryCatalog } from '../../../lib/discovery/catalog';

async function guard() {
  const access = await adminAccess();
  if (access.status !== 200) redirect(access.status === 401 ? '/admin/sign-in' : '/admin/sign-in?forbidden=1');
  return access;
}

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? '').trim();
}

export async function savePlatformAction(formData: FormData) {
  await guard();
  const localized = (prefix: string) => ({ en: text(formData, `${prefix}_en`), uk: text(formData, `${prefix}_uk`), de: text(formData, `${prefix}_de`) });
  const capabilities = formData.getAll('capability').map(value => String(value)).filter(Boolean).map(pair => {
    const [action, category, destination] = pair.split('|');
    return { action, category, destination: destination || null };
  });
  const restrictions = formData.getAll('restriction').map(value => String(value)).filter(Boolean).map(pair => {
    const [action, category, impact, subtype, en, uk, de] = pair.split('|');
    return { action: action || null, category: category || null, impact: impact as 'exclude' | 'disclose', subtype: subtype || null, explanations: { en, uk, de } };
  });
  const input: PlatformInput = {
    id: text(formData, 'id') || null,
    name: text(formData, 'name'),
    type: text(formData, 'type'),
    destination: text(formData, 'destination'),
    descriptions: localized('description'),
    publication: text(formData, 'publication') as PlatformInput['publication'],
    verification: text(formData, 'verification') as PlatformInput['verification'],
    lastCheckedAt: text(formData, 'lastCheckedAt') || null,
    restrictionStatus: text(formData, 'restrictionStatus') as PlatformInput['restrictionStatus'],
    rankAdjustment: Number(text(formData, 'rankAdjustment') || '0'),
    version: text(formData, 'version') ? Number(text(formData, 'version')) : null,
    coverage: [{ location: text(formData, 'location'), direct: true }],
    languages: formData.getAll('language').map(String),
    capabilities,
    restrictions,
  };
  const result = await savePlatform(input);
  if (result.ok) revalidateDiscoveryCatalog();
  revalidatePath('/admin/platforms');
  if (input.id) revalidatePath(`/admin/platforms/${input.id}`);
  if (!result.ok) redirect(`/admin/platforms${input.id ? `/${input.id}` : ''}?error=${result.error}`);
  redirect('/admin/platforms?saved=1');
}

export async function transitionAction(formData: FormData) {
  await guard();
  const id = text(formData, 'id');
  const version = Number(text(formData, 'version'));
  const command = text(formData, 'command');
  const result = command === 'verify' ? await verifyPlatform(id, version) : await setPlatformStatus(id, text(formData, 'publication'), version);
  if (result.ok) revalidateDiscoveryCatalog();
  revalidatePath('/admin/platforms');
  revalidatePath(`/admin/platforms/${id}`);
  if (!result.ok) redirect(`/admin/platforms/${id}?error=${result.error}`);
  redirect(`/admin/platforms/${id}?saved=1`);
}
