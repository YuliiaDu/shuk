import AxeBuilder from '@axe-core/playwright';
import { test as base, expect } from '@playwright/test';

export const test = base.extend<{ accessibility: AxeBuilder }>({
  accessibility: async ({ page }, provide) => {
    await provide(new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']));
  },
});

export { expect };
