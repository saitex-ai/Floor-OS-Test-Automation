import { type Page, type Response, expect } from '@playwright/test';
import { BasePage } from '../base.page';
import { MODULES } from '../../config/modules';
import { ApprovalQuotationLocators } from '../../locators/costing/approval-quotation.locators';
import { COSTING_REMOTE_LOAD_TIMEOUT } from './costing-timeouts';

/** An internal approval as the Approvals list's API returns it (only the fields used here). */
interface ApprovalListItem {
  id: string;
  approvalCode: string;
  sampleRequestId: string;
  status: string;
  submittedAt: string;
}

/**
 * The approver's side of a costing (an internal approval, CIA-…) and the
 * quotation generated from it (QT-…). Element locators live in
 * ApprovalQuotationLocators (`this.locators`).
 *
 * Confirmed live on uat, 2026-12-07:
 * - An approval covers every cost request of one Sample Request; its list
 *   rows don't name the costing, but its detail page's Costing summary does.
 * - Approve → "Approve this sample?" ("Final approval finalises all N cost
 *   request in SRC… and unlocks Quotation Generation.") → "Approve &
 *   finalise": the approval and the costing turn CM Approved.
 * - Generate Quotation (on the cost sheet) opens the new quotation:
 *   "Reviewed — you can now send this quotation to the buyer."
 * - "Send quote to buyer" pre-fills To from the Buyer Master's primary
 *   contact; Confirm & send moves the quotation to Awaiting Buyer Response.
 */
export class ApprovalQuotationPage extends BasePage {
  readonly locators: ApprovalQuotationLocators;

  constructor(page: Page) {
    super(page);
    this.locators = new ApprovalQuotationLocators(page);
  }

  /**
   * Opens the Pending approval that holds `costingCode`: the newest Pending
   * approvals for its Sample Request, checked one by one. Returns its CIA code.
   */
  async openPendingApprovalFor(costingCode: string, sampleRequestId: string): Promise<string> {
    const [response] = await Promise.all([
      this.page.waitForResponse(
        (r) =>
          r.request().method() === 'GET' &&
          /\/api\/internal-approvals\?offset=0&limit=\d+$/.test(r.url()),
        { timeout: 90_000 },
      ),
      this.gotoAuthenticated(`${MODULES['costing'].path}/approvals`),
    ]);
    const { items = [] } = (await response.json()) as { items?: ApprovalListItem[] };
    const candidates = items
      .filter((i) => i.sampleRequestId === sampleRequestId && i.status === 'Pending review')
      .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
    for (const approval of candidates) {
      await this.gotoAuthenticated(`${MODULES['costing'].path}/approvals/${approval.id}`);
      await expect(this.locators.main).toContainText('Costing summary', {
        timeout: COSTING_REMOTE_LOAD_TIMEOUT,
      });
      if ((await this.locators.main.innerText()).includes(costingCode))
        return approval.approvalCode;
    }
    throw new Error(`No Pending approval for ${sampleRequestId} lists ${costingCode}`);
  }

  /** Approve → "Approve & finalise". Returns the approval's new status. */
  async approve(): Promise<string> {
    const l = this.locators;
    await l.approveButton.click();
    await expect(l.dialog).toContainText('Approve this sample?');
    await expect(l.dialog).toContainText('unlocks Quotation Generation');
    const [response] = await Promise.all([
      this.page.waitForResponse(
        (r) =>
          /\/internal-approvals\/[^/]+\/approve$/.test(r.url()) && r.request().method() === 'POST',
      ),
      l.dialog.getByRole('button', { name: 'Approve & finalise' }).click(),
    ]);
    expect(response.status(), 'Approve').toBe(200);
    return ((await response.json()) as { status: string }).status;
  }

  /** Costing → Quotations: opens the quotation of `costingCode` (the list shows costing codes). */
  async openQuotationFor(costingCode: string): Promise<void> {
    await this.gotoAuthenticated(`${MODULES['costing'].path}/quotations`);
    await this.locators.quotationRow(costingCode).click();
    await expect(this.page).toHaveURL(/\/costing\/quotations\/[0-9a-f-]+$/);
  }

  /** The open quotation's number, from its heading ("QT-2026-00046 | Quotation"). */
  async quotationNumber(): Promise<string> {
    await expect(this.locators.quotationHeading).toBeVisible({
      timeout: COSTING_REMOTE_LOAD_TIMEOUT,
    });
    return (await this.locators.quotationHeading.innerText()).split('|')[0]!.trim();
  }

  /**
   * "Send quote to buyer" → To = `to` (replacing the Buyer Master contact)
   * → Confirm & send. Returns the API's answer.
   */
  async sendToBuyer(to: string): Promise<Response> {
    const l = this.locators;
    await expect(l.sendQuoteButton).toBeEnabled();
    await l.sendQuoteButton.click();
    await expect(l.sendDialog).toContainText('Awaiting Buyer Response');
    await l.sendTo.fill(to);
    const [response] = await Promise.all([
      this.page.waitForResponse(
        (r) => /\/api\/.*quotation/.test(r.url()) && r.request().method() === 'POST',
      ),
      l.confirmAndSendButton.click(),
    ]);
    await expect(l.sendDialog).toBeHidden();
    return response;
  }
}
