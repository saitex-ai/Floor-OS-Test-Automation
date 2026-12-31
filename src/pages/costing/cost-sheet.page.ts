import { type Page, type Response, expect } from '@playwright/test';
import { BasePage } from '../base.page';
import { MODULES } from '../../config/modules';
import { CostSheetLocators } from '../../locators/costing/cost-sheet.locators';
import { CostingPage } from './costing.page';
import { COSTING_REMOTE_LOAD_TIMEOUT } from './costing-timeouts';

const COSTING_REQUESTS_PATH = `${MODULES['costing'].path}/costing-requests`;

/** A costing request as the Costing list's API returns it (only the fields used here). */
interface CostingListItem {
  costingCode: string;
  techpackCode: string;
}

/**
 * A costing request's cost sheet (/costing/costing-requests/{CST code}),
 * plus finding a request in the Costing list and its "Send for approval".
 * Element locators live in CostSheetLocators (`this.locators`).
 *
 * Confirmed live on uat, 2026-12-07 (a request raised from a BOM's Create
 * Costing Request):
 * - It arrives Unassigned, with the techpack and BOM codes on Overview,
 *   priced trims on BOM Items, and a linked Fabric Yield Request and
 *   Fabric Cost Request ("CAD pending" / "Fabric pending") until both are
 *   submitted.
 * - "Confirm cost sheet" asks which freight routes to send (both ticked)
 *   and leaves it "Confirmed · ready for approval"; approval itself is
 *   sent from the Costing list (tick the row → "Send for approval (1)").
 * - Send for approval needs the costing to have a Sample Request:
 *   without one it answers 400 approval.multiple_sample_requests ("Could
 *   not resolve the sample request…"). The signed-in user isn't offered as
 *   their own reviewer.
 */
export class CostSheetPage extends BasePage {
  readonly locators: CostSheetLocators;
  private readonly costing: CostingPage;

  constructor(page: Page) {
    super(page);
    this.locators = new CostSheetLocators(page);
    this.costing = new CostingPage(page);
  }

  async open(code: string): Promise<void> {
    await this.gotoAuthenticated(`${COSTING_REQUESTS_PATH}/${code}`);
    await expect(this.locators.heading(code)).toBeVisible({
      timeout: COSTING_REMOTE_LOAD_TIMEOUT,
    });
  }

  /**
   * The costing code of the request raised for `techpackCode`, read from
   * the Costing list's own API response (the grid doesn't show techpack
   * codes). Create Costing Request is asynchronous (202), so this reloads
   * the list until the request shows up.
   */
  async findCostingCodeForTechpack(techpackCode: string, timeout = 90_000): Promise<string> {
    let found: string | undefined;
    await expect(async () => {
      // The unfiltered list call ("?offset=0&limit=50", newest first) — waited
      // for directly: the grid can show a row before this call returns.
      const [response] = await Promise.all([
        this.page.waitForResponse(
          (r) =>
            r.request().method() === 'GET' && /\/api\/costing-requests\?offset=0&/.test(r.url()),
          { timeout: 60_000 },
        ),
        this.costing.open().then(() => this.costing.openScreen('costingRequests')),
      ]);
      const body = (await response.json()) as { items?: CostingListItem[] };
      found = body.items?.find((i) => i.techpackCode === techpackCode)?.costingCode;
      expect(found, `costing request for ${techpackCode} in the Costing list`).toMatch(
        /^CST-\d{4}-\d+$/,
      );
    }).toPass({ timeout, intervals: [5_000, 10_000] });
    return found!;
  }

  async openTab(name: string): Promise<void> {
    await this.locators.tab(name).click();
    await expect(this.locators.tab(name)).toHaveAttribute('aria-selected', 'true');
  }

  /** The header status badge, e.g. "Unassigned", "Confirmed". */
  async expectStatus(status: string): Promise<void> {
    await expect(this.locators.header).toContainText(status);
  }

  /** Overview shows `label` followed by `value` (label/value pairs are separate elements). */
  async expectOverviewField(label: string, value: string | RegExp): Promise<void> {
    await this.openTab('Overview');
    const pattern =
      typeof value === 'string'
        ? new RegExp(`${label}\\s*\\n\\s*${value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`)
        : new RegExp(`${label}\\s*\\n\\s*${value.source}`);
    await expect.poll(() => this.locators.tabPanel.innerText()).toMatch(pattern);
  }

  /** The current tab panel's text — for asserting what a tab shows. */
  async expectTabShows(name: string, text: string | RegExp): Promise<void> {
    await this.openTab(name);
    await expect(this.locators.tabPanel).toContainText(text);
  }

  /** The FYR / FCR number linked on the Fabric Yield / Fabric Cost tab. */
  async linkedRequestNumber(tab: 'Fabric Yield' | 'Fabric Cost'): Promise<string> {
    await this.openTab(tab);
    const prefix = tab === 'Fabric Yield' ? 'FYR' : 'FCR';
    await expect(this.locators.tabPanel).toContainText(new RegExp(`${prefix}-\\d{4}-\\d+`));
    const text = await this.locators.tabPanel.innerText();
    return text.match(new RegExp(`${prefix}-\\d{4}-\\d+`))![0];
  }

  /** "Confirm cost sheet" with both freight routes (the default), then waits for Confirmed. */
  async confirmCostSheet(): Promise<void> {
    const l = this.locators;
    await l.confirmCostSheetButton.click();
    await expect(l.confirmCostSheetDialog).toBeVisible();
    await l.confirmCostSheetDialog
      .getByRole('button', { name: 'Confirm cost sheet', exact: true })
      .click();
    await expect(l.confirmCostSheetDialog).toBeHidden();
    await this.expectStatus('Confirmed');
    await expect(l.main).toContainText('Confirmed · ready for approval');
  }

  /**
   * "Generate Quotation" (once the costing is CM Approved): creates the
   * quotation and opens it at /costing/quotations/{id}.
   */
  async generateQuotation(): Promise<void> {
    const [response] = await Promise.all([
      this.page.waitForResponse(
        (r) =>
          /\/costing-requests\/[^/]+\/quotation$/.test(r.url()) && r.request().method() === 'POST',
      ),
      this.locators.generateQuotationButton.click(),
    ]);
    expect(response.status(), 'Generate Quotation').toBe(200);
    await expect(this.page).toHaveURL(/\/costing\/quotations\/[0-9a-f-]+$/);
  }

  /**
   * Costing list: tick the request's row → "Send for approval (1)" → one
   * level (L1) with the reviewer whose email is `reviewerEmail` → Send.
   * Returns the API's answer.
   */
  async sendForApproval(code: string, reviewerEmail: string): Promise<Response> {
    const l = this.locators;
    await this.costing.openScreen('costingRequests');
    await this.costing.expectRows();
    await l.listRow(code).getByRole('checkbox').check();
    await l.sendForApprovalBarButton.click();
    await expect(l.sendForApprovalDialog).toBeVisible();
    await l.firstLevelReviewers.click();
    await l.reviewer(reviewerEmail).click();
    // The picker closes on an outside click (its backdrop covers the dialog).
    await l.sendForApprovalHeading.click({ force: true });
    await expect(l.firstLevelReviewers).toContainText(/L1\s*\S/);
    const [response] = await Promise.all([
      this.page.waitForResponse(
        (r) => /\/send-for-approval$/.test(r.url()) && r.request().method() === 'POST',
      ),
      l.sendForApprovalSubmit.click(),
    ]);
    return response;
  }
}
