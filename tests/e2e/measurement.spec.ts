import { expect, test } from './fixtures';

test('an external link still opens when opening telemetry is rejected', async ({ page, context }) => {
  await page.route('**/api/discovery/opening', route => route.fulfill({ status: 500, body: '{}' }));
  await page.goto('/en/find-it');
  await page.getByRole('button', { name: 'Get for free', exact: true }).click();
  await page.getByRole('button', { name: 'Home & Furniture', exact: true }).click();
  await page.getByRole('button', { name: 'Show recommendations' }).click();
  const link = page.getByRole('link', { name: /Open on \[Fixture\] Munich Free Box/ });
  await expect(link).toHaveAttribute('href', 'https://example.org/free-box');
  const opening = context.waitForEvent('page');
  await link.click();
  const opened = await opening;
  expect(opened.url()).toBe('https://example.org/free-box');
  await opened.close();
});

test('repeat measurement is opt-in and revocable', async ({ page, context }) => {
  await page.goto('/en/find-it');
  await context.request.post('/api/discovery/consent', { data: { optIn: true } });
  const cookie = (await context.cookies()).find(value => value.name === 'shuk_visitor');
  expect(cookie?.httpOnly).toBe(true);
  const withdrawn = await context.request.post('/api/discovery/consent', { data: { optIn: false } });
  expect(withdrawn.ok()).toBe(true);
  expect((await context.cookies()).find(value => value.name === 'shuk_visitor')?.value).toBeFalsy();
});

test('a forged receipt cannot record an opening', async ({ request }) => {
  const response = await request.post('/api/discovery/opening', { data: { receipt: 'forged.signature', eventKey: 'k1' } });
  expect(response.status()).toBe(400);
});
