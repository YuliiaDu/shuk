import { expect, test } from './fixtures';

test('a free request never returns paid-only or donation-only places', async ({ page }) => {
  await page.goto('/de/find-it');
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await page.getByRole('button', { name: 'Kostenlos bekommen', exact: true }).click();
  await page.getByRole('button', { name: 'Wohnen & Möbel', exact: true }).click();
  await page.getByRole('button', { name: 'Empfehlungen anzeigen' }).click();
  await expect(page.getByRole('heading', { name: '[Fixture] Munich Free Box' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '[Fixture] Donation Only' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: '[Fixture] Fashion Only Vinted' })).toHaveCount(0);
});

test('switching interface language preserves the selected criteria', async ({ page }) => {
  await page.goto('/en/find-it');
  await page.getByRole('button', { name: 'Get for free', exact: true }).click();
  await page.getByRole('button', { name: 'Home & Furniture', exact: true }).click();
  await page.getByRole('radio', { name: 'DE — Deutsch' }).click();
  await expect(page).toHaveURL(/\/de\/find-it$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await expect(page.getByRole('button', { name: 'Kostenlos bekommen', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Wohnen & Möbel', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('a request with no eligible place shows a true empty state', async ({ page }) => {
  await page.goto('/en/find-it');
  await page.getByRole('button', { name: 'Find for €1', exact: true }).click();
  await page.getByRole('button', { name: 'Electronics', exact: true }).click();
  await page.getByRole('button', { name: 'Show recommendations' }).click();
  await expect(page.getByRole('heading', { name: 'No places found' })).toBeVisible();
});
