import { defineConfig, devices, type Project } from '@playwright/test';
import { MODULE_IDS, MODULES, type ModuleId } from './src/config/modules';
import { env, moduleShellBaseUrl } from './src/config/env';
import { authFile } from './src/fixtures/auth-setup';

/**
 * Two Playwright projects per floorOS module: "<id>-setup" logs in once
 * (see src/fixtures/auth-setup.ts) and "<id>" runs that module's full
 * regression suite reusing the saved session. This is what makes
 * `npm run test:crm` touch only the CRM QA's files — module projects are
 * fully independent, each pointed at its own testDir and its own storage
 * state. Full suites live under tests/regression/<id>/, parallel to the
 * lighter tests/sanity/<id>/ suites below.
 */
/**
 * A module's own baseURL — the shared shell URL unless that module has an
 * `<envPrefix>_<ENV>_APP_SHELL_URL` override (see moduleShellBaseUrl in
 * src/config/env.ts). Applied to every project of that module (setup,
 * regression, sanity, smoke) so its login and its tests hit the same host.
 */
const baseURLFor = (id: ModuleId): string => moduleShellBaseUrl(MODULES[id]);

const moduleProjects: Project[] = MODULE_IDS.flatMap((id) => {
  const testDir = `./tests/regression/${id}`;
  return [
    {
      name: `${id}-setup`,
      testDir,
      testMatch: /auth\.setup\.ts/,
      use: { ...devices['Desktop Chrome'], baseURL: baseURLFor(id) },
    },
    {
      name: id,
      testDir,
      testIgnore: /auth\.setup\.ts/,
      dependencies: [`${id}-setup`],
      use: { ...devices['Desktop Chrome'], baseURL: baseURLFor(id), storageState: authFile(id) },
    },
  ];
});

/**
 * A lighter, separate suite per module — `tests/sanity/<id>/` — for a
 * small smoke-test subset, distinct from that module's full regression
 * suite in `tests/regression/<id>/`. Reuses the same `<id>-setup` auth project
 * above (same login, same cached session) rather than logging in twice.
 * Not every module needs one yet — add an id here when its QA is ready
 * to build sanity coverage for it.
 */
const SANITY_MODULE_IDS = [
  'crm',
  'mill',
  'costing',
  'planning',
  'techpack',
  'master-data',
] as const;

const sanityProjects: Project[] = SANITY_MODULE_IDS.map((id) => ({
  name: `sanity-${id}`,
  testDir: `./tests/sanity/${id}`,
  dependencies: [`${id}-setup`],
  use: { ...devices['Desktop Chrome'], baseURL: baseURLFor(id), storageState: authFile(id) },
}));

/**
 * The fastest, smallest suite per module — `tests/smoke/<id>/` — just
 * enough to say "is anything badly broken," smaller in scope than that
 * module's sanity suite above. Covers all 8 modules (unlike sanity)
 * since even a module with no built-out test cases yet still gets a
 * module-loads check here. Reuses the same `<id>-setup` auth project.
 */
const smokeProjects: Project[] = MODULE_IDS.map((id) => ({
  name: `smoke-${id}`,
  testDir: `./tests/smoke/${id}`,
  dependencies: [`${id}-setup`],
  use: { ...devices['Desktop Chrome'], baseURL: baseURLFor(id), storageState: authFile(id) },
}));

/**
 * The cross-module end-to-end flow — `tests/end-to-end/` (kept out of
 * tests/regression/ on purpose):
 * Techpack → BOM → Costing → Quotation → CRM Biz Docs in one serial run.
 * Not a module of its own, so it reuses the Techpack login (every module
 * signs in as the same seeded user, so that session works on every
 * module's screens); the Costing approver signs in separately inside the
 * spec (COSTING_APPROVER_* in .env).
 */
const endToEndProject: Project = {
  name: 'end-to-end-flow',
  testDir: './tests/end-to-end',
  dependencies: ['techpack-setup'],
  use: {
    ...devices['Desktop Chrome'],
    baseURL: baseURLFor('techpack'),
    storageState: authFile('techpack'),
  },
};

/**
 * @see https://playwright.dev/docs/test-configuration
 */
export default defineConfig({
  // dev's federated module bundles (e.g. the CRM remote) load over a real
  // network/VPN, not an already-warm local dev server — confirmed by
  // watching it headed: "Loading CRM…" alone can outlast 30s on dev, with
  // zero worker contention, every run. This was bumped 60s -> 90s on
  // 2026-09-18 after a run under worker contention saw 39 failures, all
  // timeouts waiting on a basic element like "Create Customer" — but the
  // real cause turned out to be gotoAuthenticated() silently skipping the
  // sign-in click when its own 15s guard timed out (fixed in base.page.ts),
  // not insufficient headroom here. Reverted back to 60s now that the
  // actual bug is fixed; workers is also capped for dev below so this
  // shouldn't need raising again. Local keeps the same value for parity.
  // uat is a shared remote environment with the same cold-start/network
  // characteristics as dev (not a local server) — treat both the same,
  // distinct only from local.
  // Raised from 60 s on 2026-10-22: dev's new shell takes ~35-60 s to
  // render an authenticated page (saved session or fresh login alike), so a
  // test that opens a page twice no longer fits in 60 s. Lower it again once
  // dev's shell start-up is fast.
  timeout: env.testEnv !== 'local' ? 120_000 : 30_000,
  expect: {
    // Same reasoning as the test timeout above — individual
    // expect(...).toBeVisible() calls need more than 5s when dev/uat's
    // remote is slow to render, not just the overall test budget.
    timeout: env.testEnv !== 'local' ? 15_000 : 5_000,
  },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // Dev/uat are shared, VPN-gated remote environments, not a local server —
  // too many concurrent workers all logging in/loading modules at once is
  // what triggered the gotoAuthenticated() timing bug above in the first
  // place. Cap dev/uat at 2 workers (matching CI) until that load is
  // addressed server-side; local keeps full parallelism since there's no
  // shared load.
  // Production: one test at a time, so a smoke run never adds load for real users.
  workers: process.env.CI
    ? 2
    : env.testEnv === 'prod'
      ? 1
      : env.testEnv !== 'local'
        ? 2
        : undefined,
  reporter: [
    ['html', { open: 'never' }],
    ['list'],
    ['allure-playwright', { resultsDir: 'allure-results', detail: true, suiteTitle: false }],
  ],

  use: {
    // Every module is mounted under the shell (see src/config/modules.ts) —
    // one shared baseURL, switched local/dev/uat via TEST_ENV (see
    // src/config/env.ts). Each module's projects override it with
    // baseURLFor() above, which only differs when that module has its own
    // <MODULE>_<ENV>_APP_SHELL_URL set.
    baseURL: env.shellBaseUrl,
    // dev and uat serve a certificate the browser trusts but Node doesn't
    // ("unable to get local issuer certificate"), so API calls made from a
    // test with page.request / request failed while the UI worked. This
    // applies to the browser and to its API requests alike. It only relaxes
    // certificate checks for the test runner on our own test environments.
    ignoreHTTPSErrors: true,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },

  projects: [...moduleProjects, endToEndProject, ...sanityProjects, ...smokeProjects],
});
