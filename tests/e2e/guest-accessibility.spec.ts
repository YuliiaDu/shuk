import { expect, test } from './fixtures';

for (const viewport of [{ width: 320, height: 760 }, { width: 393, height: 852 }]) {
  test(`guest intake and results pass automated accessibility checks at ${viewport.width}px`, async ({ page, accessibility }) => {
    await page.setViewportSize(viewport);
    await page.goto('/en/find-it');
    expect((await accessibility.analyze()).violations).toEqual([]);
    await page.getByRole('button', { name: 'Get for free', exact: true }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Get for free', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Home & Furniture', exact: true }).click();
    await page.getByRole('button', { name: 'Show recommendations' }).click();
    await expect(page.getByRole('heading', { name: /places? for you/ })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    expect((await accessibility.analyze()).violations).toEqual([]);
  });
}

test('restriction and warning notices use the red treatment', async ({ page, accessibility }) => {
  await page.goto('/en/pass-it-on');
  await page.getByRole('button', { name: 'Donate', exact: true }).click();
  await page.getByRole('button', { name: 'Fashion', exact: true }).click();
  await page.getByRole('button', { name: 'Show recommendations' }).click();
  const notice = page.locator('.recommendation .notice--restriction').first();
  await expect(notice).toBeVisible();
  await expect(notice.locator('[aria-hidden="true"]')).toHaveText('!');
  await expect(notice).toHaveCSS('background-color', 'rgb(253, 227, 224)');
  await expect(notice).toHaveCSS('border-color', 'rgb(179, 38, 30)');
  expect((await accessibility.analyze()).violations).toEqual([]);
});

test('the home page exposes one language control with full names', async ({ page }) => {
  await page.goto('/en');
  await expect(page.getByRole('navigation', { name: 'Interface language' })).toBeVisible();
  const selector = page.getByRole('radiogroup', { name: 'Interface language' });
  await expect(selector.getByRole('radio', { name: 'UA — Українська' })).toBeVisible();
  expect((await selector.getByRole('radio').count())).toBe(3);
});

test('the language control uses roving keyboard focus and Enter confirmation', async ({ page }) => {
  await page.goto('/en');
  const selector = page.getByRole('radiogroup', { name: 'Interface language' });
  const english = selector.getByRole('radio', { name: 'EN — English' });
  const ukrainian = selector.getByRole('radio', { name: 'UA — Українська' });
  await english.focus();
  await page.keyboard.press('ArrowRight');
  await expect(ukrainian).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/uk$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
});
