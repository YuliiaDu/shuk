import { expect, test } from './fixtures';

test('serves an accessible SHUK entry page', async ({ page, accessibility }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.getByRole('heading', { name: 'Give things a second chance' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Start: Find it' })).toHaveAttribute('href', '/en/find-it');
  await page.getByRole('radio', { name: 'UA — Українська' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
  await expect(page.getByRole('heading', { name: 'Дайте речам другий шанс' })).toBeVisible();
  expect((await accessibility.analyze()).violations).toEqual([]);
});
