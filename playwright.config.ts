import { readFileSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

function localEnv() {
  try {
    return Object.fromEntries(readFileSync('.env.local', 'utf8').split('\n').filter(line => line.includes('=')).map(line => {
      const index = line.indexOf('=');
      return [line.slice(0, index).trim(), line.slice(index + 1).trim()];
    }));
  } catch {
    return {};
  }
}

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  use: { baseURL: 'http://localhost:3000' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run build && npm run start -- --port 3000',
    url: 'http://localhost:3000',
    reuseExistingServer: false,
    timeout: 180_000,
    env: localEnv(),
  },
});
