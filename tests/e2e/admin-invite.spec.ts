import { expect, test } from './fixtures';
import type { Page } from '@playwright/test';

const user = { id: '00000000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated', email: 'invited@example.test', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };
const accessToken = `${Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')}.${Buffer.from(JSON.stringify({ sub: user.id, aud: 'authenticated', role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 3600 })).toString('base64url')}.test-signature`;
const invite = (type = 'invite') => `/admin/accept-invite#access_token=${accessToken}&refresh_token=fake-refresh-token&type=${type}`;

async function mockAuth(page: Page, { invalid = false, updateStatus = 200 } = {}) {
  const passwords: string[] = [];
  const authRequests: string[] = [];
  await page.route('**/*', async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname.startsWith('/auth/v1/')) {
      authRequests.push(request.method());
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204 });
      if (invalid) return route.fulfill({ status: 401, json: { code: 'bad_jwt', message: 'Invalid token' } });
      if (request.method() === 'PUT') {
        passwords.push(request.postDataJSON().password);
        return route.fulfill({ status: updateStatus, json: updateStatus === 200 ? user : { code: 'session_not_found', message: 'Session expired' } });
      }
      if (url.pathname.endsWith('/user')) return route.fulfill({ json: user });
      return route.abort();
    }
    if (url.pathname.startsWith('/admin/') && url.pathname !== '/admin/accept-invite') {
      return route.fulfill({ contentType: 'text/html', body: '<h1>Mock admin destination</h1>' });
    }
    if (url.origin !== new URL(test.info().project.use.baseURL!).origin) return route.abort();
    return route.continue();
  });
  return { passwords, authRequests };
}

for (const type of ['invite', 'recovery']) {
  test(`${type} establishes cookie session, saves password and uses fixed destination`, async ({ page, context }) => {
    const { passwords } = await mockAuth(page);
    await page.goto(invite(type).replace('#', '?redirect=https://example.test/evil#'));
    await expect(page.getByLabel('New password')).toBeVisible();
    expect(new URL(page.url()).hash).toBe('');
    expect((await context.cookies()).some(cookie => cookie.name.includes('-auth-token'))).toBe(true);
    await page.getByLabel('New password').fill('Long-test-password!');
    await page.getByLabel('Confirm password').fill('Long-test-password!');
    await page.getByRole('button', { name: 'Save password' }).click();
    await expect(page).toHaveURL(/\/admin\/platforms$/);
    expect(passwords).toEqual(['Long-test-password!']);
  });
}

test('invalid token is rejected and removed from browser history', async ({ page }) => {
  const { passwords } = await mockAuth(page, { invalid: true });
  await page.goto(invite());
  await expect(page.locator('.field-error[role="alert"]')).toContainText('invalid or has expired');
  await expect(page.getByLabel('New password')).toHaveCount(0);
  expect(new URL(page.url()).hash).toBe('');
  expect(passwords).toEqual([]);
});

test('expired, incomplete and unsupported fragments fail without calling auth', async ({ page }) => {
  const { authRequests } = await mockAuth(page);
  const cases = ['error=access_denied&error_code=otp_expired', 'access_token=incomplete&type=invite', 'access_token=fake&refresh_token=fake&type=signup'];
  for (const [index, hash] of cases.entries()) {
    await page.goto(`/admin/accept-invite?case=${index}#${hash}`);
    await expect(page.locator('.field-error[role="alert"]')).toContainText('invalid or has expired');
    expect(new URL(page.url()).hash).toBe('');
  }
  expect(authRequests).toEqual([]);
});

test('missing invitation and session cannot set a password', async ({ page }) => {
  const { passwords } = await mockAuth(page);
  await page.goto('/admin/accept-invite');
  await expect(page.locator('.field-error[role="alert"]')).toContainText('invalid or has expired');
  await expect(page.getByRole('button', { name: 'Save password' })).toHaveCount(0);
  expect(passwords).toEqual([]);
});

test('password length and confirmation are validated before any update', async ({ page }) => {
  const { passwords } = await mockAuth(page);
  await page.goto(invite());
  await expect(page.getByLabel('New password')).toBeVisible();
  await page.locator('form').evaluate((form: HTMLFormElement) => { form.noValidate = true; });
  await page.getByLabel('New password').fill('short');
  await page.getByLabel('Confirm password').fill('short');
  await page.getByRole('button', { name: 'Save password' }).click();
  await expect(page.locator('.field-error[role="alert"]')).toContainText('at least 12 characters');
  await page.getByLabel('New password').fill('Long-test-password!');
  await page.getByLabel('Confirm password').fill('Different-password!');
  await page.getByRole('button', { name: 'Save password' }).click();
  await expect(page.locator('.field-error[role="alert"]')).toHaveText('Passwords do not match.');
  expect(passwords).toEqual([]);
  await page.getByLabel('Confirm password').fill('Long-test-password!');
  await page.getByRole('button', { name: 'Save password' }).click();
  await expect(page).toHaveURL(/\/admin\/platforms$/);
  expect(passwords).toEqual(['Long-test-password!']);
});

test('already consumed invitation uses existing cookie session without fragment', async ({ page, context }) => {
  const { passwords } = await mockAuth(page);
  await page.goto(invite());
  await expect(page.getByLabel('New password')).toBeVisible();
  const cookies = (await context.cookies()).filter(cookie => cookie.name.includes('-auth-token'));
  await context.clearCookies();
  // Inject after the server request, keeping the SSR proxy isolated from real Auth.
  await page.addInitScript(values => {
    for (const { name, value } of values) document.cookie = `${name}=${value}; path=/; SameSite=Lax`;
  }, cookies);
  await page.goto('/admin/accept-invite');
  await expect(page.getByLabel('New password')).toBeVisible();
  await page.getByLabel('New password').fill('Long-test-password!');
  await page.getByLabel('Confirm password').fill('Long-test-password!');
  await page.getByRole('button', { name: 'Save password' }).click();
  await expect(page).toHaveURL(/\/admin\/platforms$/);
  expect(passwords).toEqual(['Long-test-password!']);
});

test('session expiry during password update shows invitation error', async ({ page }) => {
  await mockAuth(page, { updateStatus: 401 });
  await page.goto(invite());
  await page.getByLabel('New password').fill('Long-test-password!');
  await page.getByLabel('Confirm password').fill('Long-test-password!');
  await page.getByRole('button', { name: 'Save password' }).click();
  await expect(page.locator('.field-error[role="alert"]')).toContainText('invalid or has expired');
  await expect(page.getByRole('button', { name: 'Save password' })).toHaveCount(0);
});
