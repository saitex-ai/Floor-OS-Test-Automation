import { test as base } from '@playwright/test';
import { BomMaterialsPage } from '../pages/bom/bom-materials.page';
import { CostSheetPage } from '../pages/costing/cost-sheet.page';
import { FabricRequestPage } from '../pages/costing/fabric-requests.page';
import { ApprovalQuotationPage } from '../pages/costing/approval-quotation.page';
import { BizDocPage } from '../pages/crm/biz-doc.page';

interface EndToEndFixtures {
  bomMaterialsPage: BomMaterialsPage;
  costSheetPage: CostSheetPage;
  fabricRequestPage: FabricRequestPage;
  approvalQuotationPage: ApprovalQuotationPage;
  bizDocPage: BizDocPage;
}

/**
 * Pages for the cross-module end-to-end flow
 * (tests/regression/end-to-end-flow/): it walks Techpack → BOM → Costing →
 * CRM, so unlike a module's own fixtures this set spans modules on purpose.
 */
export const test = base.extend<EndToEndFixtures>({
  bomMaterialsPage: async ({ page }, use) => {
    await use(new BomMaterialsPage(page));
  },
  costSheetPage: async ({ page }, use) => {
    await use(new CostSheetPage(page));
  },
  fabricRequestPage: async ({ page }, use) => {
    await use(new FabricRequestPage(page));
  },
  approvalQuotationPage: async ({ page }, use) => {
    await use(new ApprovalQuotationPage(page));
  },
  bizDocPage: async ({ page }, use) => {
    await use(new BizDocPage(page));
  },
});

export { expect } from '@playwright/test';
