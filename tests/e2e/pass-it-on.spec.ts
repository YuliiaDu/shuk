import { expect, test } from './fixtures';

test('a Ukrainian guest gets eligible give-away places with disclosed restrictions', async ({ page }) => {
  await page.goto('/uk');
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
  await page.getByRole('link', { name: 'Почати: Передати далі' }).click();
  await expect(page).toHaveURL(/\/uk\/pass-it-on$/);
  await page.getByRole('button', { name: 'Віддати', exact: true }).click();
  await page.getByRole('button', { name: 'Діти й немовлята', exact: true }).click();
  await page.getByRole('button', { name: 'Показати рекомендації' }).click();
  await expect(page.getByRole('heading', { name: /міс/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: '[Fixture] Ukrainian Kids Telegram' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '[Fixture] Draft Kids Group' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: '[Fixture] Inactive Group' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: '[Fixture] Berlin Sneakers' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: '[Fixture] Fashion Only Vinted' })).toHaveCount(0);
  const charity = page.locator('li', { hasText: '[Fixture] Charity With Shoe Rule' });
  await expect(charity.getByText(/Обмеження:/)).toBeVisible();
  const external = page.getByRole('link', { name: /Відкрити на/ }).first();
  await expect(external).toHaveAttribute('target', '_blank');
  await expect(external).toHaveAttribute('rel', /noopener/);
});

test('editing the search preserves criteria', async ({ page }) => {
  await page.goto('/en/pass-it-on');
  await page.getByRole('button', { name: 'Give away', exact: true }).click();
  await page.getByRole('button', { name: 'Kids & Baby', exact: true }).click();
  await page.getByRole('button', { name: 'Show recommendations' }).click();
  await expect(page.getByRole('button', { name: 'Edit search' })).toBeVisible();
  await page.getByRole('button', { name: 'Edit search' }).click();
  await expect(page.getByRole('button', { name: 'Give away', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Kids & Baby', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('missing required action is explained without requiring multi-select chips', async ({ page }) => {
  await page.goto('/en/pass-it-on');
  await page.getByRole('button', { name: 'Show recommendations' }).click();
  await expect(page.getByText('Choose an action for this journey')).toBeVisible();
  await expect(page.getByText('Choose at least one category')).toHaveCount(0);
});

test('empty category and language selections apply all enabled options', async ({ page }) => {
  await page.goto('/en/pass-it-on');
  await page.getByRole('button', { name: 'Give away', exact: true }).click();
  await page.getByRole('button', { name: 'Show recommendations' }).click();
  await expect(page.locator('.summary-chips li')).toHaveCount(13);
  await expect(page.locator('.summary-chips')).toContainText('Kids & Baby');
  await expect(page.locator('.summary-chips')).toContainText('Everything Else');
  await expect(page.locator('.summary-chips')).toContainText('English');
  await expect(page.locator('.summary-chips')).toContainText('Russian');
});
