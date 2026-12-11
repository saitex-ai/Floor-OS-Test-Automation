import { type Locator, type Page } from '@playwright/test';

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Raw element locators for a Sample Request's Detail page
 * (/sample-development/sample-requests/<SR ID>) — no actions or
 * assertions here, see src/pages/sample-development/sample-request-detail.page.ts.
 *
 * Confirmed live on dev (2026-12-03). The page carries data-testids for
 * its main regions (sr-detail, detail-title, detail-status, detail-subtitle,
 * detail-stats, detail-hold, detail-style-tabs, detail-style,
 * detail-no-techpack, detail-sizes, detail-downstream), so those are used
 * where the accessible tree has no role/name to hold on to (the header line
 * and the summary tiles are plain text).
 */
export class SampleRequestDetailLocators {
  readonly root: Locator;
  readonly heading: Locator;
  readonly backLink: Locator;

  // Header
  readonly header: Locator;
  /** The page title (the first style's number · name). */
  readonly title: Locator;
  /** The SR ID beside the title, e.g. "Sample_2026_0127". */
  readonly srId: Locator;
  /** The status pill, e.g. "Active" / "Master hold". */
  readonly status: Locator;
  /** The lock marker next to the status. */
  readonly readOnlyMarker: Locator;
  /** "<buyer> · <season code> · created <date> · GMT <gmt>". */
  readonly subtitle: Locator;
  readonly createOrderButton: Locator;
  readonly reassignButton: Locator;

  /** Summary tiles: Styles, Buyer qty, MO qty, Buyer date, Internal date. */
  readonly stats: Locator;

  /** Master hold banner ("Held in Draft - …") and its one-line-per-value list. */
  readonly holdBanner: Locator;
  readonly holdValues: Locator;

  /** Styles switcher — only rendered for a multi-style SR. */
  readonly styleTabs: Locator;
  readonly styleTabButtons: Locator;

  readonly styleDetails: Locator;
  readonly noTechpack: Locator;
  readonly sizes: Locator;
  readonly sizeRows: Locator;

  readonly downstream: Locator;
  readonly downstreamSteps: Locator;
  readonly downstreamLoading: Locator;

  /** Every level-3 section heading on the page, in page order. */
  readonly sectionHeadings: Locator;
  /** Anything a user could type into or pick from. */
  readonly editableFields: Locator;
  /** An Edit / Save style action — there should be none. */
  readonly editOrSaveButtons: Locator;

  /** The in-page file viewer opened by a file's "View". */
  readonly fileViewer: Locator;

  constructor(private readonly page: Page) {
    this.root = page.getByTestId('sr-detail');
    this.heading = this.root.getByRole('heading', { level: 1 });
    this.backLink = page.getByTestId('detail-back');

    this.header = this.root.locator('header');
    this.title = page.getByTestId('detail-title');
    this.srId = this.header.getByText(/^Sample_\d{4}_\d+$/);
    this.status = page.getByTestId('detail-status');
    this.readOnlyMarker = this.root.getByText('Read-only once created', { exact: true });
    this.subtitle = page.getByTestId('detail-subtitle');
    this.createOrderButton = page.getByTestId('detail-create-order');
    this.reassignButton = this.root.getByRole('button', { name: 'Reassign', exact: true });

    this.stats = page.getByTestId('detail-stats');

    this.holdBanner = page.getByTestId('detail-hold');
    this.holdValues = this.holdBanner.getByRole('listitem');

    this.styleTabs = page.getByTestId('detail-style-tabs');
    this.styleTabButtons = this.styleTabs.getByRole('button');

    this.styleDetails = page.getByTestId('detail-style');
    this.noTechpack = page.getByTestId('detail-no-techpack');
    this.sizes = page.getByTestId('detail-sizes');
    this.sizeRows = this.sizes.getByRole('row');

    this.downstream = page.getByTestId('detail-downstream');
    this.downstreamSteps = this.downstream.getByRole('listitem');
    this.downstreamLoading = page.getByTestId('downstream-loading');

    this.sectionHeadings = this.root.getByRole('heading', { level: 3 });
    this.editableFields = this.root.locator(
      'input:not([type="hidden"]), textarea, select, [contenteditable="true"], [role="combobox"], [role="spinbutton"]',
    );
    this.editOrSaveButtons = this.root.getByRole('button', { name: /^(Edit|Save)\b/i });

    this.fileViewer = page.getByRole('dialog');
  }

  /** A level-3 section card, e.g. "Request", "Techpacks", "Options". */
  section(name: string): Locator {
    return this.root
      .locator('[data-slot="card"]')
      .filter({ has: this.page.getByRole('heading', { name, level: 3, exact: true }) });
  }

  /**
   * A label/value field's value inside `scope`, e.g. field(section('Request'), 'Raised via').
   * Every field renders as `<div><span>label</span><span>value</span></div>`.
   */
  field(scope: Locator, label: string): Locator {
    return scope.locator(`div:has(> span:text-is(${JSON.stringify(label)})) > span:nth-child(2)`);
  }

  /** A summary tile by its label: "Styles", "Buyer qty", "MO qty", "Buyer date", "Internal date". */
  statTile(label: string): Locator {
    return this.stats.locator(':scope > div').filter({
      has: this.page.getByText(label, { exact: true }),
    });
  }

  /** A file row (techpack, reference image, 3D reference) by its file name. */
  file(fileName: string): Locator {
    return this.root.getByRole('listitem').filter({ hasText: fileName });
  }

  fileViewButton(fileName: string): Locator {
    return this.file(fileName).getByRole('button', { name: 'View', exact: true });
  }

  fileDownloadButton(fileName: string): Locator {
    return this.file(fileName).getByRole('button', { name: 'Download', exact: true });
  }

  /** One downstream step, e.g. "Techpack" or "Sale order", matched on "<n> <name>". */
  downstreamStep(name: string): Locator {
    return this.downstreamSteps.filter({
      hasText: new RegExp(`^\\s*\\d+\\s*${escapeRegExp(name)}`),
    });
  }
}
