import { expect, test } from './fixtures';

test('a guest suggestion is accepted once and published nowhere', async ({ page }) => {
  await page.goto('/en/suggest');
  await page.getByLabel('Platform name').fill('[Fixture] Suggested Community');
  await page.getByLabel('Link').fill('https://example.org/suggested');
  await page.getByLabel('Platform type').selectOption('facebook');
  await page.getByRole('button', { name: 'Kids & Baby', exact: true }).click();
  await page.getByRole('button', { name: 'Ukrainian', exact: true }).last().click();
  await page.getByLabel('Comment (optional)').fill('Local group for families.');
  await page.getByRole('button', { name: 'Send suggestion' }).click();
  await expect(page.getByRole('heading', { name: /suggestion is in review/ })).toBeVisible();
  const catalog = await (await fetch('http://localhost:3000/en/pass-it-on')).text();
  expect(catalog).not.toContain('Suggested Community');
});

test('invalid required details are explained without losing the draft', async ({ page }) => {
  await page.goto('/en/suggest');
  await page.getByLabel('Platform name').fill('Draft Name');
  await page.getByRole('button', { name: 'Send suggestion' }).click();
  await expect(page.getByText('Please complete the required fields.')).toBeVisible();
  await expect(page.getByLabel('Platform name')).toHaveValue('Draft Name');
});

test('guest feedback records an answer and confirms it', async ({ page }) => {
  await page.goto('/en/feedback');
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  await page.getByLabel('Comment (optional)').fill('Found a good group.');
  await page.getByRole('button', { name: 'Send feedback' }).click();
  await expect(page.getByRole('heading', { name: /your answer was recorded/ })).toBeVisible();
  await expect(page.getByText('Yes', { exact: true })).toBeVisible();
});

test('inline results feedback records once and confirms', async ({ page }) => {
  await page.goto('/en/find-it');
  await page.getByRole('button', { name: 'Get for free', exact: true }).click();
  await page.getByRole('button', { name: 'Home & Furniture', exact: true }).click();
  await page.getByRole('button', { name: 'Show recommendations' }).click();
  await page.getByRole('button', { name: 'Not really', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'recorded' })).toBeVisible();
});
