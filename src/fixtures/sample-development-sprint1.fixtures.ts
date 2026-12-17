import { test as base } from './sample-development.fixtures';
import { CustomerMasterApprovalPage } from '../pages/sample-development/customer-master-approval.page';
import { SrMasterApprovalPage } from '../pages/sample-development/sr-master-approval.page';
import { CompanyMasterApprovalPage } from '../pages/sample-development/company-master-approval.page';
import { CustomerEscapeHatchPage } from '../pages/sample-development/customer-escape-hatch.page';
import { SrPermissionsPage } from '../pages/sample-development/sr-permissions.page';
import { RoleMasterPage } from '../pages/sample-development/role-master.page';
import { SampleRequestListingFilterPage } from '../pages/sample-development/sample-request-listing-filter.page';
import { SampleRequestDetailPage } from '../pages/sample-development/sample-request-detail.page';
import { SampleRequestListTablePage } from '../pages/sample-development/sample-request-list-table.page';
import { SampleRequestAiAssistantPage } from '../pages/sample-development/sample-request-ai-assistant.page';
import { SrManualWizardPage } from '../pages/sample-development/sr-manual-wizard.page';
import { SrCreatedDetailPage } from '../pages/sample-development/sr-created-detail.page';

interface SampleDevelopmentSprint1Fixtures {
  customerMasterApprovalPage: CustomerMasterApprovalPage;
  srMasterApprovalPage: SrMasterApprovalPage;
  companyMasterApprovalPage: CompanyMasterApprovalPage;
  customerEscapeHatchPage: CustomerEscapeHatchPage;
  srPermissionsPage: SrPermissionsPage;
  roleMasterPage: RoleMasterPage;
  sampleRequestListingFilterPage: SampleRequestListingFilterPage;
  sampleRequestDetailPage: SampleRequestDetailPage;
  sampleRequestListTablePage: SampleRequestListTablePage;
  sampleRequestAiAssistantPage: SampleRequestAiAssistantPage;
  srWizardPage: SrManualWizardPage;
  srDetailPage: SrCreatedDetailPage;
}

/**
 * Page objects for the Sample Development Sprint 1 suites (specs 01–07),
 * kept apart from the module's shared fixtures so this set and the
 * needsheet / colourways set can grow without touching the same lines.
 * Extends the shared Sample Development fixtures, so those stay available.
 */
export const test = base.extend<SampleDevelopmentSprint1Fixtures>({
  customerMasterApprovalPage: async ({ page }, use) => {
    await use(new CustomerMasterApprovalPage(page));
  },

  srMasterApprovalPage: async ({ page }, use) => {
    await use(new SrMasterApprovalPage(page));
  },

  companyMasterApprovalPage: async ({ page }, use) => {
    await use(new CompanyMasterApprovalPage(page));
  },

  customerEscapeHatchPage: async ({ page }, use) => {
    await use(new CustomerEscapeHatchPage(page));
  },

  srPermissionsPage: async ({ page }, use) => {
    await use(new SrPermissionsPage(page));
  },

  roleMasterPage: async ({ page }, use) => {
    await use(new RoleMasterPage(page));
  },

  sampleRequestListingFilterPage: async ({ page }, use) => {
    await use(new SampleRequestListingFilterPage(page));
  },

  sampleRequestDetailPage: async ({ page }, use) => {
    await use(new SampleRequestDetailPage(page));
  },

  sampleRequestListTablePage: async ({ page }, use) => {
    await use(new SampleRequestListTablePage(page));
  },

  sampleRequestAiAssistantPage: async ({ page }, use) => {
    await use(new SampleRequestAiAssistantPage(page));
  },

  srWizardPage: async ({ page }, use) => {
    await use(new SrManualWizardPage(page));
  },

  srDetailPage: async ({ page }, use) => {
    await use(new SrCreatedDetailPage(page));
  },
});

export { expect } from '@playwright/test';
