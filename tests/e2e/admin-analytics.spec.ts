import { readFileSync } from 'node:fs';
import { expect, test } from './fixtures';

function credentials() {
  const env = Object.fromEntries(readFileSync('.env.local', 'utf8').split('\n').filter(line => line.includes('=')).map(line => [line.slice(0, line.indexOf('=')).trim(), line.slice(line.indexOf('=') + 1).trim()]));
  return { email: env.SHUK_TEST_ADMIN_EMAIL, password: env.SHUK_TEST_ADMIN_PASSWORD };
}

test('admin analytics presents accessible charts without page overflow', async ({ page, accessibility }) => {
  const { email, password } = credentials();
  await page.goto('/admin/sign-in');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/admin\/platforms$/);
  await page.goto('/admin/analytics');
  await expect(page.getByRole('heading', { name: 'Analytics', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Recommendation sessions', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Discovery funnel', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Most opened platforms', exact: true })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Recommendation sessions by day' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Discovery funnel by stage' })).toBeVisible();
  await page.locator('summary', { hasText: 'View data table' }).first().click();
  await expect(page.getByRole('columnheader', { name: 'Day', exact: true })).toBeVisible();
  await expect(page.locator('#daily-sessions-data tbody tr')).toHaveCount(14);

  for (const width of [390, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  }
  expect((await accessibility.analyze()).violations).toEqual([]);
});
