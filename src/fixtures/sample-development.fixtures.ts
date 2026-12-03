import { test as base } from '@playwright/test';
import { SampleRequestListPage } from '../pages/sample-development/sample-request-list.page';
import { CreateSampleRequestPage } from '../pages/sample-development/create-sample-request.page';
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

interface SampleDevelopmentFixtures {
  sampleRequestListPage: SampleRequestListPage;
  createSampleRequestPage: CreateSampleRequestPage;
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
