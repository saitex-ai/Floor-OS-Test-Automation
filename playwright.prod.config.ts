import path from 'path';
import dotenv from 'dotenv';
import { defineConfig, devices } from '@playwright/test';
import { PROD_AUTH_FILE } from './tests/prod-smoke/paths';

/**
 * Production smoke: a separate config, so the main playwright.config.ts
 * (and every regression, sanity and smoke project in it) still can't be
 * pointed at production. TEST_ENV stays local/dev/uat only.
 *
 * Run it with `npm run test:smoke:prod:readonly`. It only runs tests/prod-smoke/,
 * one test at a time, and every check there is read-only. On top of that,
 * tests/prod-smoke/read-only.ts blocks any request that could change
 * data (anything but GET/HEAD/OPTIONS), apart from the Keycloak login
 * itself. So even a mistake in a test can't save anything in production.
 *
 * Needs PROD_APP_SHELL_URL, PROD_USER and PROD_PASSWORD in .env.
 */
dotenv.config({ path: path.resolve(__dirname, '.env') });

const baseURL = process.env.PROD_APP_SHELL_URL;
if (!baseURL) {
  throw new Error('PROD_APP_SHELL_URL is not set (see .env.example).');
}

export default defineConfig({
  testDir: './tests/prod-smoke',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  // One test at a time, never retried: production is shared with real users.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: true,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report-prod' }]],
  outputDir: 'test-results-prod',
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    // Unlike dev and uat, production must present a certificate Node
    // trusts, so certificate errors are not ignored here.
    ignoreHTTPSErrors: false,
    trace: 'off',
    screenshot: 'only-on-failure',
    video: 'off',
  },
  projects: [
    { name: 'prod-setup', testMatch: /prod\.setup\.ts/ },
    {
      name: 'smoke-prod',
      testMatch: /\.smoke\.spec\.ts/,
      dependencies: ['prod-setup'],
      use: { storageState: PROD_AUTH_FILE },
    },
  ],
});
