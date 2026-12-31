import { type Page, expect } from '@playwright/test';
import { BasePage } from '../base.page';
import { MODULES } from '../../config/modules';
import { SampleRequestDetailLocators } from '../../locators/sample-development/sample-request-detail.locators';

export interface DetailStats {
  styles: string;
  buyerQty: string;
  moQty: string;
  /** The MO rule uplift line under MO qty, e.g. "+3 per MO rule". */
  moUplift: string;
  buyerDate: string;
  internalDate: string;
}

/**
 * A Sample Request's read-only Detail page
 * (/sample-development/sample-requests/<SR ID>). Confirmed live on dev
 * (2026-12-03): header (style title, SR ID, status pill, "Read-only once
 * created", Create order, Reassign, "<buyer> · <season> · created … · GMT …"),
 * an optional Master hold banner, five summary tiles, then the Request card,
 * a styles switcher (multi-style SRs only) and the selected style's
 * Techpacks, Style details, BOM details, Sizes & quantity, Options and
 * Downstream status (14 process steps since Sprint 3) cards.
 */
export class SampleRequestDetailPage extends BasePage {
  readonly locators: SampleRequestDetailLocators;

  /** Section headings in page order (Request is SR-level, the rest per style). */
  static readonly SECTIONS = [
    'Request',
    'Techpacks',
    'Style details',
    'BOM details',
    'Sizes & quantity',
    'Options',
    'Downstream status',
  ] as const;

  /** The Downstream status card's 14 process steps (Sprint 3), in order. */
  static readonly DOWNSTREAM_STEPS = [
    'Techpack',
    'BOM',
    'Thread cons',
    'Fabric cons',
    'Shrinkage test',
    'Sale order',
    'Manufacturing handbook · QC file',
    'Needsheet',
    'Purchasing',
    'Cutting',
    'Sewing',
    'Washing',
    'Finishing',
    'Shipment',
  ] as const;

  constructor(page: Page) {
    super(page);
    this.locators = new SampleRequestDetailLocators(page);
  }

  async open(sampleRequestId: string): Promise<void> {
    await this.gotoAuthenticated(
      `${MODULES['sample-development'].path}/sample-requests/${sampleRequestId}`,
    );
    await this.expectOpenFor(sampleRequestId);
  }

  /** The Detail page of this SR is showing, with its downstream status loaded. */
  async expectOpenFor(sampleRequestId: string): Promise<void> {
    await expect(this.page).toHaveURL(
      new RegExp(`/sample-development/sample-requests/${sampleRequestId}$`),
      { timeout: 30_000 },
    );
    await expect(this.locators.srId).toHaveText(sampleRequestId, { timeout: 45_000 });
    await expect(this.locators.downstreamLoading).toHaveCount(0, { timeout: 30_000 });
  }

  async backToList(): Promise<void> {
    await this.page.goBack();
  }

  async expectHeader(values: { status: string; subtitle: readonly string[] }): Promise<void> {
    await expect(this.locators.status).toHaveText(values.status);
    await expect(this.locators.readOnlyMarker).toBeVisible();
    for (const part of values.subtitle) {
      await expect(this.locators.subtitle).toContainText(part);
    }
  }

  async expectStatus(status: string): Promise<void> {
    await expect(this.locators.status).toHaveText(status);
  }

  async expectStats(stats: DetailStats): Promise<void> {
    const l = this.locators;
    await expect(l.statTile('Styles').locator('p').first()).toHaveText(stats.styles);
    await expect(l.statTile('Buyer qty').locator('p').first()).toHaveText(stats.buyerQty);
    await expect(l.statTile('MO qty').locator('p').first()).toHaveText(stats.moQty);
    await expect(l.statTile('MO qty')).toContainText(stats.moUplift);
    await expect(l.statTile('Buyer date').locator('p').first()).toHaveText(stats.buyerDate);
    await expect(l.statTile('Internal date').locator('p').first()).toHaveText(stats.internalDate);
  }

  /** A Request-card field, e.g. "Raised via" → "Manual entry". */
  async expectRequestField(label: string, value: string): Promise<void> {
    await expect(this.locators.field(this.locators.section('Request'), label)).toHaveText(value);
  }

  /** A Style details field of the selected style, e.g. "Style number". */
  async expectStyleField(label: string, value: string): Promise<void> {
    await expect(this.locators.field(this.locators.section('Style details'), label)).toHaveText(
      value,
    );
  }

  /** An Options field of the selected style, e.g. "Leg tube required" → "Yes". */
  async expectOptionsField(label: string, value: string): Promise<void> {
    await expect(this.locators.field(this.locators.section('Options'), label)).toHaveText(value);
  }

  async expectSections(sections: readonly string[]): Promise<void> {
    await expect(this.locators.sectionHeadings).toHaveText([...sections]);
  }

  async sectionHeadings(): Promise<string[]> {
    return this.locators.sectionHeadings.allInnerTexts();
  }

  async expectSizeGrid(rows: readonly string[][]): Promise<void> {
    const l = this.locators;
    await expect(l.sizeRows.first()).toHaveText(/Waist\s*Inseam\s*Buyer qty\s*MO qty\s*Extra/);
    await expect(l.sizeRows).toHaveCount(rows.length + 1);
    for (const [i, cells] of rows.entries()) {
      await expect(l.sizeRows.nth(i + 1).getByRole('cell')).toHaveText(cells);
    }
  }

  async expectStyleSwitcher(count: number): Promise<void> {
    await expect(this.locators.styleTabs).toBeVisible();
    await expect(this.locators.styleTabButtons).toHaveCount(count);
  }

  async expectNoStyleSwitcher(): Promise<void> {
    await expect(this.locators.styleTabs).toHaveCount(0);
  }

  /** Each switcher entry's text, e.g. "1 D32187 Account · 2 pcs · Unpaid". */
  async styleSwitcherEntries(): Promise<string[]> {
    return (await this.locators.styleTabButtons.allInnerTexts()).map((t) =>
      t.replace(/\s+/g, ' ').trim(),
    );
  }

  /** Selects a style in the switcher (0-based) and waits until it is the pressed one. */
  async selectStyle(index: number): Promise<void> {
    const tab = this.locators.styleTabButtons.nth(index);
    await tab.click();
    await expect(tab).toHaveAttribute('aria-pressed', 'true');
  }

  async expectNoTechpackLabel(): Promise<void> {
    await expect(this.locators.section('Techpacks')).toContainText(
      'None - built in Techpack Creation',
    );
    await expect(this.locators.noTechpack).toHaveText(
      'This style was captured manually - its techpack is built from the details below, in Techpack Creation.',
    );
  }

  async expectTechpackFile(fileName: string, note: string): Promise<void> {
    await expect(this.locators.file(fileName)).toBeVisible();
    await expect(this.locators.file(fileName)).toContainText(note);
    await expect(this.locators.fileViewButton(fileName)).toBeVisible();
    await expect(this.locators.fileDownloadButton(fileName)).toBeVisible();
  }

  async expectSectionText(section: string, text: string | RegExp): Promise<void> {
    await expect(this.locators.section(section)).toContainText(text);
  }

  /** "View" opens the file in an in-page viewer titled with the file name. */
  async viewFile(fileName: string): Promise<void> {
    await this.locators.fileViewButton(fileName).click();
    await expect(this.locators.fileViewer).toBeVisible({ timeout: 30_000 });
    await expect(this.locators.fileViewer.getByRole('heading', { name: fileName })).toBeVisible();
    await this.page.keyboard.press('Escape');
    await expect(this.locators.fileViewer).toBeHidden();
  }

  /** "Download" starts a browser download; returns its suggested file name. */
  async downloadFile(fileName: string): Promise<string> {
    const download = this.page.waitForEvent('download', { timeout: 30_000 });
    await this.locators.fileDownloadButton(fileName).click();
    return (await download).suggestedFilename();
  }

  async expectReadOnly(): Promise<void> {
    await expect(this.locators.readOnlyMarker).toBeVisible();
    await expect(this.locators.editableFields).toHaveCount(0);
    await expect(this.locators.editOrSaveButtons).toHaveCount(0);
  }

  /**
   * Clicks a displayed value (e.g. a Style details field) and confirms it
   * stays plain text — no input opens in its place.
   */
  async expectValueNotEditable(section: string, label: string): Promise<void> {
    const value = this.locators.field(this.locators.section(section), label);
    await value.click();
    await value.dblclick();
    await expect(this.locators.editableFields).toHaveCount(0);
  }

  async expectHoldBanner(values: readonly string[]): Promise<void> {
    await expect(this.locators.holdBanner).toBeVisible();
    await expect(this.locators.holdBanner).toContainText(
      'Held in Draft - a new master value was used. Waiting on the Master Manager to approve it before this SR goes live.',
    );
    for (const value of values) {
      await expect(this.locators.holdValues.filter({ hasText: value })).toHaveCount(1);
    }
  }

  async expectNoHoldBanner(): Promise<void> {
    await expect(this.locators.holdBanner).toHaveCount(0);
  }

  async expectDownstreamSteps(steps: readonly string[]): Promise<void> {
    await expect(this.locators.downstreamSteps).toHaveCount(steps.length);
    for (const [i, step] of steps.entries()) {
      await expect(this.locators.downstreamSteps.nth(i)).toContainText(`${i + 1}`);
      await expect(this.locators.downstreamSteps.nth(i)).toContainText(step);
    }
  }

  async expectDownstreamStepState(step: string, state: string): Promise<void> {
    await expect(this.locators.downstreamStep(step)).toContainText(state);
  }
}
