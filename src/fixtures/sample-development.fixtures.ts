import { test as base } from '@playwright/test';
import { SampleRequestListPage } from '../pages/sample-development/sample-request-list.page';
import { CreateSampleRequestPage } from '../pages/sample-development/create-sample-request.page';
import { NeedsheetListPage } from '../pages/sample-development/needsheet-list.page';
import { NeedsheetDetailPage } from '../pages/sample-development/needsheet-detail.page';

interface SampleDevelopmentFixtures {
  sampleRequestListPage: SampleRequestListPage;
  createSampleRequestPage: CreateSampleRequestPage;
  needsheetListPage: NeedsheetListPage;
  needsheetDetailPage: NeedsheetDetailPage;
}

/**
 * Fixture set scoped to the Sample Development module only. Each module
 * gets its own file on purpose — the Sample Development QA never needs
 * to touch another module's fixtures, and vice versa.
 */
export const test = base.extend<SampleDevelopmentFixtures>({
  sampleRequestListPage: async ({ page }, use) => {
    await use(new SampleRequestListPage(page));
  },

  createSampleRequestPage: async ({ page }, use) => {
    await use(new CreateSampleRequestPage(page));
  },

  needsheetListPage: async ({ page }, use) => {
    await use(new NeedsheetListPage(page));
  },

  needsheetDetailPage: async ({ page }, use) => {
    await use(new NeedsheetDetailPage(page));
  },
});

export { expect } from '@playwright/test';
