import { readFileSync } from 'node:fs';
import { expect, test } from './fixtures';
import type { Page } from '@playwright/test';

function credentials() {
  const env = Object.fromEntries(readFileSync('.env.local', 'utf8').split('\n').filter(line => line.includes('=')).map(line => [line.slice(0, line.indexOf('=')).trim(), line.slice(line.indexOf('=') + 1).trim()]));
  return { email: env.SHUK_TEST_ADMIN_EMAIL, password: env.SHUK_TEST_ADMIN_PASSWORD, url: env.NEXT_PUBLIC_SUPABASE_URL, key: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY };
}

async function recommendedNames(request: import('@playwright/test').APIRequestContext) {
  const response = await request.post('/api/discovery/recommendations', { data: { journey: 'pass-it-on', action: 'give', categories: ['kids'], location: 'munich', languages: [], locale: 'en' } });
  expect(response.ok()).toBe(true);
  return (await response.json()).cards.map((card: { name: string }) => card.name) as string[];
}

async function signIn(page: Page) {
  const { email, password } = credentials();
  await page.goto('/admin/sign-in');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Platforms' })).toBeVisible();
}

test('guests are redirected away from admin pages', async ({ page }) => {
  await page.goto('/admin/platforms');
  await expect(page).toHaveURL(/\/admin\/sign-in$/);
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});

test('the admin root redirects guests to sign in and admins to platforms', async ({ page }) => {
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin\/sign-in$/);
  await signIn(page);
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin\/platforms$/);
  await expect(page.getByRole('heading', { name: 'Platforms' })).toBeVisible();
});

test('anonymous database clients cannot read private catalog tables', async ({ request }) => {
  const { url, key } = credentials();
  const response = await request.get(`${url}/rest/v1/platforms?select=id`, { headers: { apikey: key, authorization: `Bearer ${key}` } });
  expect([401, 403]).toContain(response.status());
});

test('an admin can filter, verify, deactivate and republish a platform', async ({ page, request }) => {
  await signIn(page);
  await page.getByLabel('Search').fill('Fixture');
  await page.getByRole('button', { name: 'Filter' }).click();
  await expect(page.getByRole('row', { name: /Ukrainian Kids Telegram/ })).toBeVisible();
  await page.getByRole('link', { name: /Edit.*\[Fixture\] Ukrainian Kids Telegram/ }).click();
  await expect(page.getByRole('heading', { name: 'Edit platform' })).toBeVisible();
  await page.getByRole('button', { name: 'Mark verified now' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
  await page.getByLabel('New publication status').selectOption('inactive');
  await page.getByRole('button', { name: 'Update status' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
  await page.setExtraHTTPHeaders({ 'Cache-Control': 'no-cache' });
  await page.reload();
  await expect(page.getByLabel('New publication status')).toHaveValue('inactive');
  await expect.poll(async () => (await recommendedNames(request)).includes('[Fixture] Ukrainian Kids Telegram'), { timeout: 10_000 }).toBe(false);
  await page.getByLabel('New publication status').selectOption('published');
  await page.getByRole('button', { name: 'Update status' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('New publication status')).toHaveValue('published');
  await expect.poll(async () => (await recommendedNames(request)).includes('[Fixture] Ukrainian Kids Telegram'), { timeout: 10_000 }).toBe(true);
});

test('an incomplete platform cannot be published', async ({ page }) => {
  await signIn(page);
  await page.goto('/admin/platforms/new');
  await page.getByLabel('Name').fill('[Fixture] Incomplete Draft');
  await page.getByLabel('Link', { exact: true }).fill('https://example.org/incomplete');
  await page.getByLabel('Description (EN)').fill('x');
  await page.getByLabel('Description (UA)').fill('x');
  await page.getByLabel('Description (DE)').fill('x');
  await page.getByLabel('Type').selectOption('telegram');
  await page.getByLabel('Publication', { exact: true }).selectOption('published');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(/incomplete|invalid/i)).toBeVisible();
});

test('ranking weights reject a zero language weight', async ({ page }) => {
  await signIn(page);
  await page.goto('/admin/ranking');
  await page.locator('form').evaluate((form: HTMLFormElement) => form.noValidate = true);
  await page.getByLabel('Category overlap').fill('11');
  await page.getByRole('button', { name: 'Save weights' }).click();
  await expect(page.getByText('invalid weights')).toBeVisible();
  await page.getByLabel('Category overlap').fill('4');
  await page.getByRole('button', { name: 'Save weights' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
});

test('filter controls align and capability groups preserve selected pairs', async ({ page }) => {
  await signIn(page);
  const filter = page.locator('.admin-filters');
  const button = filter.getByRole('button', { name: 'Filter' });
  const input = filter.getByLabel('Search');
  const [buttonBox, inputBox] = await Promise.all([button.boundingBox(), input.boundingBox()]);
  expect(Math.abs((buttonBox!.y + buttonBox!.height) - (inputBox!.y + inputBox!.height))).toBeLessThanOrEqual(1);
  await page.goto('/admin/platforms/new');
  const group = page.locator('details.admin-capability-action').filter({ has: page.locator('summary', { hasText: 'Sell' }) });
  await group.locator('summary').click();
  const kids = group.getByLabel('Kids & Baby');
  await kids.check();
  await expect(kids).toBeChecked();
  await group.locator('summary').click();
  const values = await page.locator('form.admin-card').evaluate((form: HTMLFormElement) => new FormData(form).getAll('capability'));
  expect(values).toContain('sell|kids|');
});
