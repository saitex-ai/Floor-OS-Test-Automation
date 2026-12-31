/**
 * End-to-end flow: Techpack → BOM → Costing → Quotation → CRM Biz Docs.
 *
 * One serial run that walks a garment from a new techpack to a quotation
 * sent to the buyer, then checks the buyer's CRM Biz Docs:
 *   Techpack (Classic) created for the QA buyer, linked to a QA Sample
 *   Request, approved → its BOM (rev 0, created by approval) gets
 *   Interlining, Pocketing, Button and Fabric lines → SKU + standard
 *   consumption per line → Items Confirmed → Costing Approve → Create
 *   Costing Request → Costing: the Fabric Yield Request (Fab CAD: fabric
 *   types, Net YY, CAD file) and Fabric Cost Request (prices) are filled
 *   and submitted → Confirm cost sheet → Send for approval → the approver
 *   approves → Generate Quotation → send it to the buyer → CRM Biz Docs.
 *
 * Test cases: test-cases/end-to-end-flow/techpack-to-crm.md; ClickUp set
 * https://app.clickup.com/t/z941ac46r6 (Regression Suite › End to End Flow).
 * Confirmed live on uat, 2026-12-07.
 *
 * Test data:
 * - Customer "QA-AUTO Full Buyer 10070515" (QA data; its quotation emails go
 *   to qa-auto-costing@example.invalid, so "send to buyer" reaches no real
 *   buyer) and its Sample Request SRC0000009. A costing needs a Sample
 *   Request before it can be sent for approval (400
 *   approval.multiple_sample_requests without one). Season, Style, Fabric,
 *   Wash, Techpack Type and Product Type are random approved values, so
 *   reruns don't collide on the techpack's uniqueness key.
 * - The techpack's Description carries the QA-AUTO tag, which the techpack
 *   and BOM lists show as Remark; every record downstream hangs off it.
 * - BOM materials are uat master data (see MATERIALS).
 * - The approver is the seeded Qc-lead (COSTING_APPROVER_* in .env): the
 *   signed-in user isn't offered as their own reviewer. The approval and
 *   later cases skip when it is unset.
 *
 * The cases share one flow, so they run in order (`mode: 'serial'`): a
 * failure skips the cases after it, since each needs the record the one
 * before it produced.
 */
import * as fs from 'fs';
import * as path from 'path';
import * as allure from 'allure-js-commons';
import { test, expect } from '../../src/fixtures/end-to-end.fixtures';
import { createApprovedTechpack } from '../../src/fixtures/cross-module.helpers';
import { loginAsUser, userCredentials } from '../../src/fixtures/multi-user';
import { ApprovalQuotationPage } from '../../src/pages/costing/approval-quotation.page';
import type { BomMaterial } from '../../src/pages/bom/bom-materials.page';

const TEST_DATA_TAG = 'QA-AUTO — end-to-end flow test data (pw-hybrid-framework). Safe to delete.';

/** The QA buyer and its Sample Request (uat master data). */
const CUSTOMER = { search: 'QA-AUTO Full Buyer', name: 'QA-AUTO Full Buyer 10070515' };
const SAMPLE_REQUEST = 'SRC0000009';

/**
 * One material per category the flow needs (uat, 2026-12-07). The Button
 * has colours, so one is picked; its SKU is then chosen on the line.
 */
const MATERIALS: readonly BomMaterial[] = [
  { category: 'Inter Lining', code: '8864SF-W' },
  { category: 'Pocketing', code: 'PRATO TWILL O' },
  { category: 'Button', code: 'AC1449', colour: 'antic silver' },
  { category: 'Fabric', code: 'QA209D9-2' },
];

/** The fabric-type lines become the yield / cost request's articles. */
const YIELD_ARTICLES = [
  { code: 'QA209D9-2', fabricType: 'Body Denim', netYy: '1.5' },
  { code: '8864SF-W', fabricType: 'Interlining', netYy: '0.3' },
  { code: 'PRATO TWILL O', fabricType: 'Pocketing', netYy: '0.4' },
] as const;
const PRICED_ARTICLES = YIELD_ARTICLES.map((a) => ({
  code: a.code,
  fabFob: '4.50',
  seaFreight: '0.20',
  airFreight: '0.60',
}));

const STANDARD_CONSUMPTION = '1.25';
const ORDER_QUANTITY = 1200;

/** The approver, as the Send for approval picker lists them. */
const APPROVER = { name: 'Bob QCLead', email: 'bob@flooros.dev' };
const approverLogin = userCredentials('COSTING', 'APPROVER');
const NO_APPROVER = 'COSTING_APPROVER_USER/PASSWORD for this env are not set in .env';

/**
 * Where the quotation is sent. The Buyer Master's contact for the QA buyer
 * is already a test address (qa@example.com, uat 2026-12-07); the test
 * still overwrites it so no run can email a real buyer.
 */
const QUOTATION_TO = 'qa-auto-costing@example.invalid';

const SAMPLE_PDF = path.join(
  __dirname,
  '..',
  'regression',
  'techpack',
  'fixtures',
  'sample-techpack.pdf',
);
const CAD_FILE = path.join(__dirname, 'fixtures', 'cad-yield.csv');

/** What each case hands to the next. */
const flow: {
  techpackCode?: string;
  costingCode?: string;
  fyrNo?: string;
  fcrNo?: string;
  quotationNo?: string;
} = {};

test.describe.configure({ mode: 'serial' });

test.describe('End to End - Techpack to CRM', () => {
  test.beforeEach(async () => {
    await allure.epic('End to End');
    await allure.feature('Techpack to CRM');
    await allure.owner('CRM QA');
  });

  test('TC:1 Verify a techpack created for the customer and approved is Approved', async ({
    page,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941ac46r7', 'TC:1 (ClickUp)');
    test.setTimeout(420_000);
    await test.step('Create a Classic techpack for the QA buyer with its Sample Request, then Approve it on its canvas', async () => {
      flow.techpackCode = await createApprovedTechpack(page, {
        description: TEST_DATA_TAG,
        document: {
          name: 'sample-techpack.pdf',
          mimeType: 'application/pdf',
          buffer: fs.readFileSync(SAMPLE_PDF),
        },
        customer: { search: CUSTOMER.search, option: new RegExp(`^${CUSTOMER.name}`) },
        sampleRequest: new RegExp(SAMPLE_REQUEST),
      });
      test.info().annotations.push({ type: 'techpack', description: flow.techpackCode });
    });
    await test.step('The techpack has a code and its Status is Approved', async () => {
      expect(flow.techpackCode).toMatch(/^TP\d{6}-\d+$/);
    });
  });

  test('TC:2 Verify approving the techpack creates its BOM (rev 0, Open, no lines)', async ({
    bomMaterialsPage,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941ac46r8', 'TC:2 (ClickUp)');
    await test.step('Open BOM rev 0 for the techpack', async () => {
      await bomMaterialsPage.open(flow.techpackCode!, 0);
    });
    await test.step('The BOM is Open, for the QA buyer, with no lines', async () => {
      await bomMaterialsPage.expectStatus('Open');
      expect(await bomMaterialsPage.detail.headerField('Customer')).toBe(CUSTOMER.name);
      expect(await bomMaterialsPage.lineCount()).toBe(0);
    });
  });

  test('TC:3 Verify Interlining, Pocketing, Button and Fabric lines can be added with Add material', async ({
    bomMaterialsPage,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941ac46r9', 'TC:3 (ClickUp)');
    await bomMaterialsPage.open(flow.techpackCode!, 0);
    await test.step('Add material: pick one Inter Lining, Pocketing, Button and Fabric material, each No split', async () => {
      const summary = await bomMaterialsPage.addMaterials(MATERIALS);
      expect(summary).toContain(`${MATERIALS.length} materials → ${MATERIALS.length} lines`);
    });
    await test.step('The BOM has the four lines', async () => {
      await bomMaterialsPage.expectLines(MATERIALS.map((m) => m.code));
    });
    await test.step('Costing Approve is blocked until every line has a SKU and a standard consumption', async () => {
      await bomMaterialsPage.expectCostingApproveBlocked();
    });
  });

  test("TC:4 Verify setting each line's SKU and standard consumption clears the blockers and the items can be confirmed", async ({
    bomMaterialsPage,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941ac46ra', 'TC:4 (ClickUp)');
    await bomMaterialsPage.open(flow.techpackCode!, 0);
    await test.step('Set the SKU (where missing) and the standard consumption on every line', async () => {
      const lines = await bomMaterialsPage.lineCount();
      for (let line = 1; line <= lines; line++) {
        await bomMaterialsPage.setSkuAndConsumption(line, STANDARD_CONSUMPTION);
      }
    });
    await test.step('No issue blocks Costing Approve any more', async () => {
      await bomMaterialsPage.expectNoCostingApproveBlockers();
    });
    await test.step('Items Confirmed: the BOM status is Items Confirmed and Costing Approve is enabled', async () => {
      await bomMaterialsPage.confirmItems();
      await bomMaterialsPage.expectCostingApproveEnabled();
    });
  });

  test('TC:5 Verify Costing Approve approves and locks the BOM', async ({ bomMaterialsPage }) => {
    await allure.tms('https://app.clickup.com/t/z941ac46rb', 'TC:5 (ClickUp)');
    await bomMaterialsPage.open(flow.techpackCode!, 0);
    await test.step('Costing Approve → Approve', async () => {
      await bomMaterialsPage.costingApprove();
    });
    await test.step('The BOM is Approved and locked, and offers Create Costing Request', async () => {
      await bomMaterialsPage.expectStatus('Approved');
      await expect(bomMaterialsPage.locators.createCostingRequestButton).toBeVisible();
    });
  });

  test('TC:6 Verify Create Costing Request raises a costing request in Costing for the techpack', async ({
    bomMaterialsPage,
    costSheetPage,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941ac46rc', 'TC:6 (ClickUp)');
    await bomMaterialsPage.open(flow.techpackCode!, 0);
    await test.step('Create Costing Request: a wash type and the estimated quantity → Create request', async () => {
      await bomMaterialsPage.createCostingRequest(ORDER_QUANTITY);
    });
    await test.step('The Costing list has a new request for the techpack', async () => {
      flow.costingCode = await costSheetPage.findCostingCodeForTechpack(flow.techpackCode!);
      test.info().annotations.push({ type: 'costing', description: flow.costingCode });
    });
    await test.step('Its cost sheet is Unassigned and shows the techpack, BOM, buyer, Sample Request and quantity', async () => {
      await costSheetPage.open(flow.costingCode!);
      await costSheetPage.expectStatus('Unassigned');
      await costSheetPage.expectOverviewField('Techpack code', flow.techpackCode!);
      await costSheetPage.expectOverviewField('BOM code', `BOM-${flow.techpackCode!}`);
      await costSheetPage.expectOverviewField('Buyer', CUSTOMER.name);
      await costSheetPage.expectOverviewField('Sample request', SAMPLE_REQUEST);
      await costSheetPage.expectOverviewField('Estimated qty', '1,200');
    });
  });

  test('TC:7 Verify the cost sheet loads the BOM items and links a Fabric Yield and a Fabric Cost Request', async ({
    costSheetPage,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941ac46rd', 'TC:7 (ClickUp)');
    await costSheetPage.open(flow.costingCode!);
    await test.step('BOM Items shows the Button line, priced', async () => {
      await costSheetPage.expectTabShows('BOM Items', 'AC1449');
    });
    await test.step('Fabric Yield links a pending yield request (CAD pending)', async () => {
      flow.fyrNo = await costSheetPage.linkedRequestNumber('Fabric Yield');
      await expect(costSheetPage.locators.tabPanel).toContainText('CAD pending');
    });
    await test.step('Fabric Cost links a pending cost request (Fabric pending)', async () => {
      flow.fcrNo = await costSheetPage.linkedRequestNumber('Fabric Cost');
      await expect(costSheetPage.locators.tabPanel).toContainText('Fabric pending');
    });
  });

  test('TC:8 Verify the Fab CAD (Fabric Yield Request) can be filled and submitted', async ({
    fabricRequestPage,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941ac46re', 'TC:8 (ClickUp)');
    await fabricRequestPage.openYieldRequest(flow.fyrNo!);
    await test.step('Assign the request to myself', async () => {
      await fabricRequestPage.assignTo('Alice Planner');
    });
    await test.step("Set each article's fabric type and Net YY, and upload the CAD file", async () => {
      await fabricRequestPage.fillYield(YIELD_ARTICLES);
      await fabricRequestPage.uploadCadFile(CAD_FILE);
    });
    await test.step('Submit Net YY → Confirm & submit: the request is Submitted', async () => {
      await fabricRequestPage.submitNetYy();
    });
  });

  test('TC:9 Verify the Fabric Cost Request can be priced and confirmed', async ({
    fabricRequestPage,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941ac46rf', 'TC:9 (ClickUp)');
    await fabricRequestPage.openCostRequest(flow.fcrNo!);
    await test.step('Assign the request to myself', async () => {
      await fabricRequestPage.assignTo('Alice Planner');
    });
    await test.step('Enter Fab/FOB, sea and air freight for each article', async () => {
      await fabricRequestPage.fillPrices(PRICED_ARTICLES);
    });
    await test.step('Confirm fabric cost → Confirm & lock', async () => {
      await fabricRequestPage.confirmFabricCost();
    });
  });

  test('TC:10 Verify the cost sheet picks up the fabric costs and can be confirmed', async ({
    costSheetPage,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941ac46rg', 'TC:10 (ClickUp)');
    await costSheetPage.open(flow.costingCode!);
    await test.step('Fabric Yield and Fabric Cost are no longer pending', async () => {
      await costSheetPage.openTab('Fabric Yield');
      await expect(costSheetPage.locators.tabPanel).not.toContainText('CAD pending');
      await costSheetPage.openTab('Fabric Cost');
      await expect(costSheetPage.locators.tabPanel).not.toContainText('Fabric pending');
    });
    await test.step('Cost build-up shows a fabric cost', async () => {
      await costSheetPage.openTab('Cost build-up');
      await expect(costSheetPage.locators.tabPanel).not.toContainText(/Fab\/cost\s*%\s*\$0\.00/);
    });
    await test.step('Confirm cost sheet (Sea and Air): Confirmed · ready for approval', async () => {
      await costSheetPage.confirmCostSheet();
    });
  });

  test('TC:11 Verify the confirmed costing can be sent for approval', async ({ costSheetPage }) => {
    await allure.tms('https://app.clickup.com/t/z941ac46rh', 'TC:11 (ClickUp)');
    test.skip(!approverLogin, NO_APPROVER);
    await test.step(`Costing list: tick the request → Send for approval, L1 = ${APPROVER.name}`, async () => {
      const response = await costSheetPage.sendForApproval(flow.costingCode!, APPROVER.email);
      const body = await response.text();
      expect(response.status(), body).toBe(200);
      expect(JSON.parse(body)).toMatchObject({ sent: [flow.costingCode] });
    });
    await test.step('The cost sheet is Submitted for CM Approval', async () => {
      await costSheetPage.open(flow.costingCode!);
      await costSheetPage.expectStatus('Submitted for CM Approval');
    });
  });

  test('TC:12 Verify the approver can approve the costing, which unlocks quotation generation', async ({
    browser,
    costSheetPage,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941ac46rj', 'TC:12 (ClickUp)');
    test.skip(!approverLogin, NO_APPROVER);
    const approver = await loginAsUser(browser, approverLogin!.username, approverLogin!.password);
    try {
      const approvals = new ApprovalQuotationPage(approver.page);
      await test.step(`As ${APPROVER.name}: Approvals → open the Pending approval that lists the costing`, async () => {
        const approvalCode = await approvals.openPendingApprovalFor(
          flow.costingCode!,
          SAMPLE_REQUEST,
        );
        test.info().annotations.push({ type: 'approval', description: approvalCode });
      });
      await test.step('Approve → Approve & finalise: the approval is CM Approved', async () => {
        expect(await approvals.approve()).toBe('CM Approved');
      });
    } finally {
      await approver.close();
    }
    await test.step('The cost sheet is CM Approved and offers Generate Quotation', async () => {
      await costSheetPage.open(flow.costingCode!);
      await costSheetPage.expectStatus('CM Approved');
      await expect(costSheetPage.locators.generateQuotationButton).toBeEnabled();
    });
  });

  test('TC:13 Verify Generate Quotation creates a quotation ready to send', async ({
    costSheetPage,
    approvalQuotationPage,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941ac46rk', 'TC:13 (ClickUp)');
    test.skip(!approverLogin, NO_APPROVER);
    await costSheetPage.open(flow.costingCode!);
    await test.step('Generate Quotation: the new quotation opens', async () => {
      await costSheetPage.generateQuotation();
      flow.quotationNo = await approvalQuotationPage.quotationNumber();
      test.info().annotations.push({ type: 'quotation', description: flow.quotationNo });
    });
    await test.step("It is ready to send to the buyer, on the buyer's template", async () => {
      await expect(approvalQuotationPage.locators.main).toContainText(
        'Reviewed — you can now send this quotation to the buyer.',
      );
      await expect(approvalQuotationPage.locators.main).toContainText(`${CUSTOMER.name} template`);
      await expect(approvalQuotationPage.locators.sendQuoteButton).toBeEnabled();
    });
  });

  test('TC:14 Verify the quotation can be sent to the buyer', async ({
    approvalQuotationPage,
    costSheetPage,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941ac46rm', 'TC:14 (ClickUp)');
    test.skip(!approverLogin, NO_APPROVER);
    await test.step("Open the quotation from Costing → Quotations (its costing's row)", async () => {
      await approvalQuotationPage.openQuotationFor(flow.costingCode!);
      expect(await approvalQuotationPage.quotationNumber()).toBe(flow.quotationNo);
    });
    await test.step(`Send quote to buyer → To ${QUOTATION_TO} → Confirm & send`, async () => {
      const response = await approvalQuotationPage.sendToBuyer(QUOTATION_TO);
      expect(response.ok(), await response.text()).toBe(true);
    });
    await test.step('The costing is Sent to Buyer', async () => {
      await costSheetPage.open(flow.costingCode!);
      await costSheetPage.expectStatus('Sent to Buyer');
    });
  });

  test('TC:15 Verify CRM Biz Docs for the customer shows the techpack, sample request and the quoted costing', async ({
    bizDocPage,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941ac46rq', 'TC:15 (ClickUp)');
    await test.step(`CRM → Customers → ${CUSTOMER.name} → Biz Docs`, async () => {
      await bizDocPage.openForCustomerNamed(CUSTOMER.name);
    });
    await test.step('Tech Packs lists the techpack, Approved', async () => {
      await bizDocPage.expectRecordListed('Tech Packs', flow.techpackCode!, ['Approved']);
    });
    await test.step('Sample Requests lists the sample request', async () => {
      await bizDocPage.expectRecordListed('Sample Requests', SAMPLE_REQUEST);
    });
    await test.step('Quotes lists the costing (its code, sample request, quantity), Awaiting the buyer', async () => {
      test.skip(!flow.quotationNo, NO_APPROVER);
      await bizDocPage.expectRecordListed('Quotes', flow.costingCode!, [
        SAMPLE_REQUEST,
        '1,200',
        'Awaiting',
      ]);
    });
  });
});
