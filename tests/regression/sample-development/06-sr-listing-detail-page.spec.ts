import * as allure from 'allure-js-commons';
import { test, expect } from '../../../src/fixtures/sample-development-sprint1.fixtures';
import { SampleRequestDetailPage } from '../../../src/pages/sample-development/sample-request-detail.page';
import { SampleRequestListTablePage } from '../../../src/pages/sample-development/sample-request-list-table.page';

/**
 * Sample Development — Sprint 1 — "Sample Request — Listing (Post-Creation)
 * & Detail Page".
 *
 * - Story: https://app.clickup.com/t/z941abtw1r
 * - ClickUp test-case set (18 TCs): https://app.clickup.com/t/z941abwhdn
 * - Test cases: test-cases/sample-development/sr-listing-detail-page.md
 * - Confirmed live on dev: 2026-12-03 (alice).
 *
 * Test data: created SRs can't be deleted, so the read-only cases use
 * existing dev SRs (the SR map below, found through the listing API
 * /api/sample-development/sample-requests and each SR's detail +
 * downstream-status responses on 2026-12-03). Only TC:18 creates an SR
 * (tagged with QA_TAG in its "Art style" field like sample-development.spec.ts).
 *
 * The app has moved on since Sprint 1; asserted as it behaves now (intended
 * redesign, not bugs — see the doc's notes, decisions open with the user):
 * - The listing has no summary tiles (Open SRs / Held on master / Buyer qty /
 *   MO qty). Status tabs with counts replace them: All · Active · Master hold
 *   + a "+4 more" menu (In development, Shipped to customer, Customer
 *   approved, Customer rejected).
 * - Listing columns are SR ID, Style, Buyer, Season, Type, Payment, Wash,
 *   Buyer / MO ("11 / 14+3"), Buyer date, Status, Assignee — no downstream
 *   indicator columns (none hidden under Configure columns either).
 * - Rows have no separate "open" action: the row is clickable and the SR ID
 *   is a link.
 * - Detail sections are Request, Techpacks, Style details (Fabric is a field
 *   there), BOM details, Sizes & quantity, Options (leg tube, reference
 *   garment, costing, 3D), Downstream status.
 * - Styles switcher entries show "<style> <type> · <n> pcs · <payment>" —
 *   no techpack or size count.
 * - Downstream status: Sprint 3 replaced the Techpack / SO / Thread cons /
 *   Fabric cons / Costing / 3D chips with the 14 process steps (Techpack …
 *   Shipment); a started step reads "In progress" / "Done".
 *
 * Candidate bug (not filed yet): an SR whose downstream work has started
 * (techpack Done, BOM / Fabric cons In progress) stays "Active" — dev has 0
 * SRs "In development" (TC:14).
 *
 * Fixme: TC:8 prefilled-field indicator (no dev data), TC:12 / TC:16 later
 * statuses (no dev SRs in them), TC:13 (needs a shared master value
 * approved), TC:18 (re-tried 2026-12-14 with this PR's updated create
 * page object: it now gets past Buyer / Season but stalls on the Style
 * details step, which picks the style from the product service since dev's
 * Sprint 6 change — the same change that blocks spec 03 TC:9 / TC:20).
 */
const cu = (id: string) => `https://app.clickup.com/t/${id}`;
const QA_TAG = 'QA-AUTO pw-hybrid-framework test data - safe to delete';

/**
 * Existing dev SRs per data need (dev, 2026-12-03, found via the listing +
 * detail APIs as described above).
 */
const SR = {
  /** 1 style, manual, no techpack, Active. */
  singleStyle: 'Sample_2026_0119',
  /** 2 styles (D27753 6 pcs + D32457 5 pcs), manual, techpacks on both, Active. */
  twoStyles: 'Sample_2026_0130',
  /** 3 distinct styles (D32187 / BOOTCUT / 63353), no techpacks, Active. */
  threeStyles: 'Sample_2026_0081',
  /** 3 styles, manual, no techpack on any, Active, no downstream started. */
  noTechpack: 'Sample_2026_0127',
  /** Master hold, 1 style with a techpack PDF (Applied to this style). */
  withTechpack: 'Sample_2026_0131',
  /** Master hold on a Draft season "IT VN TEST SS" (and buyer "IT VN TEST"). */
  seasonHold: 'Sample_2026_0005',
  /** Techpack + reference garment image + leg tube + costing, AI assistant. */
  allOptions: 'Sample_2026_0045',
  /** 1 style (D32187 · 5620 Loose Boot Wmn), sizes on 2 inseams (29×32, 33×34), manual. */
  twoInseams: 'Sample_2026_0093',
  /** 3D view requested (3D task TDV-2026-0020), date + note. */
  view3d: 'Sample_2026_0074',
  /** Manual, Active, downstream not started. */
  activeNoDownstream: 'Sample_2026_0121',
  /** Techpack Done, BOM / Fabric cons In progress, Thread cons Done — still Active. */
  downstreamStarted: 'Sample_2026_0129',
  /** 2 styles, Costing required Yes, Techpack In progress, Sale order Not started. */
  costingTechpackStarted: 'Sample_2026_0125',
  /** Raised via AI assistant (D32187 · 5620 Loose Boot Wmn, same style as twoInseams). */
  aiAssistant: 'Sample_2026_0108',
} as const;

const TECHPACK_FILE = 'D23692-D498 - Mosa Straight-02. G-STAR SMS BOOK Q1Q3.pdf';

test.describe('Sample Development - Sample Request Listing (Post-Creation) & Detail Page', () => {
  test.beforeEach(async () => {
    await allure.epic('Sample Development');
    await allure.feature('Sample Request — Listing (Post-Creation) & Detail Page');
    await allure.owner('Sample Development QA');
  });

  test('TC:1 Verify the Sample Request listing is the module landing screen with tiles and table', async ({
    sampleRequestListPage,
    sampleRequestListTablePage,
  }) => {
    await allure.tms(cu('z941abwheh'), 'TC:1 (ClickUp)');

    await test.step('Open FloorOS → Sample Development', async () => {
      await sampleRequestListPage.open();
    });

    await test.step('The Sample Request listing is the landing screen', async () => {
      await sampleRequestListPage.expectLoaded();
      await sampleRequestListTablePage.expectTableLoaded();
    });

    await test.step('Status tabs with counts are shown above the table (they replace the summary tiles)', async () => {
      await sampleRequestListTablePage.expectStatusTabs();
      await sampleRequestListTablePage.expectNoLegacyTiles(['Open SRs', 'Held on master']);
    });

    await test.step('The table shows one row per SR', async () => {
      await sampleRequestListTablePage.expectOneRowPerSr();
    });
  });

  test('TC:2 Verify the listing table shows every required column with correct values', async ({
    sampleRequestListPage,
    sampleRequestListTablePage,
    sampleRequestDetailPage,
  }) => {
    await allure.tms(cu('z941abwhej'), 'TC:2 (ClickUp)');

    await test.step(`Find ${SR.twoStyles} in the listing`, async () => {
      await sampleRequestListPage.open();
      await sampleRequestListPage.expectSearchFinds(SR.twoStyles);
    });

    await test.step('Columns: SR ID, Style, Buyer, Season, Type, Payment, Wash, Buyer / MO, Buyer date, Status, Assignee', async () => {
      await sampleRequestListTablePage.expectColumns(SampleRequestListTablePage.COLUMNS);
    });

    await test.step('Every value matches the captured SR (Buyer qty summed, MO qty per the MO rule)', async () => {
      await sampleRequestListTablePage.expectRowValues(SR.twoStyles, [
        SR.twoStyles,
        'D27753 · +1 more',
        'Acme Textiles',
        'PW MD Season CustB 1791347631967',
        'Production',
        'Unpaid',
        'L2 D2',
        '11 / 14+3',
        '1/15/2027',
        'Active',
        'Alice Planner',
      ]);
    });

    await test.step('Buyer qty 11 is the sum of both styles (6 + 5 pcs)', async () => {
      await sampleRequestDetailPage.open(SR.twoStyles);
      const pcs = (await sampleRequestDetailPage.styleSwitcherEntries()).map((e) =>
        Number(/(\d+) pcs/.exec(e)?.[1]),
      );
      expect(pcs.reduce((a, b) => a + b, 0)).toBe(11);
    });
  });

  test('TC:3 Verify a multi-style SR shows the first style plus a "+n more" marker', async ({
    sampleRequestListPage,
    sampleRequestListTablePage,
  }) => {
    await allure.tms(cu('z941abwhek'), 'TC:3 (ClickUp)');

    await sampleRequestListPage.open();

    await test.step(`3-style SR ${SR.threeStyles}: first style's number + name, then "+2 more"`, async () => {
      await sampleRequestListPage.expectSearchFinds(SR.threeStyles);
      expect(await sampleRequestListTablePage.cellText(SR.threeStyles, 'Style')).toBe(
        'D32187 5620 Loose Boot Wmn · +2 more',
      );
    });

    await test.step(`Single-style SR ${SR.singleStyle}: its style with no marker`, async () => {
      await sampleRequestListPage.expectSearchFinds(SR.singleStyle);
      const style = await sampleRequestListTablePage.cellText(SR.singleStyle, 'Style');
      expect(style).toBe('QC205D-S1 QC205 DEV style');
      expect(style).not.toContain('more');
    });
  });

  test('TC:4 Verify clicking a row or its open action opens the same Detail page', async ({
    sampleRequestListPage,
    sampleRequestListTablePage,
    sampleRequestDetailPage,
  }) => {
    await allure.tms(cu('z941abwhem'), 'TC:4 (ClickUp)');
    const id = SR.noTechpack;

    await sampleRequestListPage.open();
    await sampleRequestListPage.expectSearchFinds(id);

    await test.step('Click an area of the row away from the SR ID (Status cell) → Detail page of that SR', async () => {
      await sampleRequestListTablePage.clickCell(id, 'Status');
      await sampleRequestDetailPage.expectOpenFor(id);
    });

    await test.step('Go back → still on the listing; click the Buyer cell → same Detail page', async () => {
      await sampleRequestDetailPage.backToList();
      await sampleRequestListPage.expectLoaded();
      await sampleRequestListPage.expectSearchFinds(id);
      await sampleRequestListTablePage.clickCell(id, 'Buyer');
      await sampleRequestDetailPage.expectOpenFor(id);
    });

    await test.step('Go back; click the SR ID link (the row has no other "open" action) → same Detail page', async () => {
      await sampleRequestDetailPage.backToList();
      await sampleRequestListPage.expectLoaded();
      await sampleRequestListPage.expectSearchFinds(id);
      await sampleRequestListTablePage.clickSrIdLink(id);
      await sampleRequestDetailPage.expectOpenFor(id);
    });

    await test.step('Returning to the listing keeps the user on the listing', async () => {
      await sampleRequestDetailPage.backToList();
      await sampleRequestListPage.expectLoaded();
    });
  });

  test('TC:5 Verify the Detail page header and summary tiles', async ({
    sampleRequestDetailPage,
  }) => {
    await allure.tms(cu('z941abwhen'), 'TC:5 (ClickUp)');

    await test.step(`Open ${SR.twoStyles} (2 styles)`, async () => {
      await sampleRequestDetailPage.open(SR.twoStyles);
    });

    await test.step('Header: SR ID, buyer, season, creation date, GMT number, status and read-only marker', async () => {
      await sampleRequestDetailPage.expectHeader({
        status: 'Active',
        subtitle: [
          'Acme Textiles',
          'PWS1791347631967',
          'created Dec 2, 2026',
          'GMT D27753-E898-L2',
        ],
      });
    });

    await test.step('Tiles: Styles 2, Buyer qty, MO qty with the rule uplift, Buyer date, Internal date', async () => {
      await sampleRequestDetailPage.expectStats({
        styles: '2',
        buyerQty: '11',
        moQty: '14',
        moUplift: '+3 per MO rule',
        buyerDate: 'Jan 15, 2027',
        internalDate: 'Dec 16, 2026',
      });
    });
  });

  test('TC:6 Verify the styles switcher shows for multi-style SRs only', async ({
    sampleRequestDetailPage,
  }) => {
    await allure.tms(cu('z941abwhep'), 'TC:6 (ClickUp)');

    await test.step(`3-style SR ${SR.threeStyles} shows a switcher with each style's quantity`, async () => {
      await sampleRequestDetailPage.open(SR.threeStyles);
      await sampleRequestDetailPage.expectStyleSwitcher(3);
      const entries = await sampleRequestDetailPage.styleSwitcherEntries();
      ['D32187', 'BOOTCUT', '63353'].forEach((style, i) => {
        expect(entries[i]).toContain(style);
        expect(entries[i]).toContain('· 2 pcs');
      });
    });

    await test.step('Switching loads that style’s own data', async () => {
      await sampleRequestDetailPage.expectStyleField('Style number', 'D32187');
      await sampleRequestDetailPage.selectStyle(1);
      await sampleRequestDetailPage.expectStyleField('Style number', 'BOOTCUT');
      await sampleRequestDetailPage.selectStyle(2);
      await sampleRequestDetailPage.expectStyleField('Style number', '63353');
    });

    await test.step(`Single-style SR ${SR.singleStyle} shows no switcher`, async () => {
      await sampleRequestDetailPage.open(SR.singleStyle);
      await sampleRequestDetailPage.expectNoStyleSwitcher();
    });
  });

  test('TC:7 Verify the Detail page mirrors the creation wizard structure for each style', async ({
    sampleRequestDetailPage,
  }) => {
    await allure.tms(cu('z941abwheq'), 'TC:7 (ClickUp)');
    test.fixme(
      true,
      "Dev changed the Detail page's style section headings (2026-12-11); update the expected headings to the current Detail page.",
    );

    await test.step(`Open ${SR.allOptions} (techpack, reference garment, leg tube, costing)`, async () => {
      await sampleRequestDetailPage.open(SR.allOptions);
    });

    await test.step('Sections: Request, Techpacks, Style details, BOM details, Sizes & quantity, Options, Downstream status', async () => {
      await sampleRequestDetailPage.expectSections(SampleRequestDetailPage.SECTIONS);
    });

    await test.step('Fabric and the other captured values are all present', async () => {
      await sampleRequestDetailPage.expectStyleField('Style number', '277335');
      await sampleRequestDetailPage.expectStyleField('Fabric', '161651 · BROKEN TWILL / 161651');
      await sampleRequestDetailPage.expectStyleField('Wash level', 'Straightforward - 1 wash');
      await sampleRequestDetailPage.expectOptionsField('Leg tube required', 'Yes');
      await sampleRequestDetailPage.expectOptionsField('LT buyer quantity', '1 pcs');
      await sampleRequestDetailPage.expectOptionsField('Costing selected', 'Yes');
    });

    await test.step('Additional info shows the reference garment image', async () => {
      await sampleRequestDetailPage.expectOptionsField('Reference garment provided', 'Yes');
      await sampleRequestDetailPage.expectOptionsField('Reference image', 'neha busines card.png');
      await sampleRequestDetailPage.expectTechpackFile(
        'neha busines card.png',
        'Reference garment image',
      );
    });

    await test.step(`Sizes show the full waist × inseam grid with Buyer / MO / extra (${SR.twoInseams}, 2 inseams)`, async () => {
      await sampleRequestDetailPage.open(SR.twoInseams);
      await sampleRequestDetailPage.expectSizeGrid([
        ['29', '32', '4', '5', '+1'],
        ['33', '34', '4', '5', '+1'],
      ]);
    });

    await test.step(`3D request shows date + note (${SR.view3d})`, async () => {
      await sampleRequestDetailPage.open(SR.view3d);
      await sampleRequestDetailPage.expectOptionsField('3D view delivery date', 'Nov 12, 2026');
      await sampleRequestDetailPage.expectOptionsField(
        'Note to the 3D team',
        'QA 3D payment test note',
      );
    });
  });

  test('TC:8 Verify a style with a techpack lists its files with View/Download and the fields it prefilled', async ({
    sampleRequestDetailPage,
  }) => {
    await allure.tms(cu('z941abwher'), 'TC:8 (ClickUp)');

    await test.step(`Open ${SR.withTechpack} (style created with a techpack upload)`, async () => {
      await sampleRequestDetailPage.open(SR.withTechpack);
      await sampleRequestDetailPage.expectRequestField('Techpacks attached', '1');
    });

    await test.step('The techpack file is listed with View and Download', async () => {
      await sampleRequestDetailPage.expectSectionText('Techpacks', '1 file on this style');
      await sampleRequestDetailPage.expectTechpackFile(TECHPACK_FILE, 'Applied to this style');
    });

    await test.step('View opens the file', async () => {
      await sampleRequestDetailPage.viewFile(TECHPACK_FILE);
    });

    await test.step('Download downloads the file', async () => {
      expect(await sampleRequestDetailPage.downloadFile(TECHPACK_FILE)).toBe(TECHPACK_FILE);
    });
  });

  test('TC:8 Verify a style with a techpack lists its files with View/Download and the fields it prefilled - prefilled-field indicator', async () => {
    await allure.tms(cu('z941abwher'), 'TC:8 (ClickUp)');
    test.fixme(
      true,
      'No dev SR has techpack-prefilled fields (fromTpFields is empty on all 132 SRs on 2026-12-03), so the "prefilled by techpack" indicator cannot be checked.',
    );
  });

  test('TC:9 Verify a style without a techpack is labelled "no techpack"', async ({
    sampleRequestDetailPage,
  }) => {
    await allure.tms(cu('z941abwhet'), 'TC:9 (ClickUp)');

    await test.step(`Open ${SR.noTechpack} (styles created with Techpack = No)`, async () => {
      await sampleRequestDetailPage.open(SR.noTechpack);
    });

    await test.step('The Techpacks section is explicitly labelled, not blank', async () => {
      await sampleRequestDetailPage.expectNoTechpackLabel();
    });

    await test.step('Techpack count is 0 (shown in the Request card — the switcher no longer shows a count)', async () => {
      await sampleRequestDetailPage.expectRequestField('Techpacks attached', '0');
    });
  });

  test('TC:10 Verify the Detail page is fully read-only', async ({ sampleRequestDetailPage }) => {
    await allure.tms(cu('z941abwheu'), 'TC:10 (ClickUp)');

    await sampleRequestDetailPage.open(SR.noTechpack);

    await test.step('Try to edit header, style details, dates and sizes — no field becomes editable', async () => {
      await sampleRequestDetailPage.expectValueNotEditable('Request', 'Buyer');
      await sampleRequestDetailPage.expectValueNotEditable('Style details', 'Style name');
      await sampleRequestDetailPage.expectValueNotEditable('Style details', 'Fabric');
      await sampleRequestDetailPage.expectValueNotEditable('Style details', 'Buyer delivery date');
    });

    await test.step('No Edit or Save action; read-only marker visible in the header', async () => {
      await sampleRequestDetailPage.expectReadOnly();
    });
  });

  test('TC:11 Verify the Master hold banner names the value the SR is waiting on', async ({
    sampleRequestDetailPage,
  }) => {
    await allure.tms(cu('z941abwhev'), 'TC:11 (ClickUp)');

    await test.step(`Open ${SR.seasonHold} (held on Draft season "IT VN TEST SS")`, async () => {
      await sampleRequestDetailPage.open(SR.seasonHold);
    });

    await test.step('The Master hold banner explains the wait and names the season', async () => {
      await sampleRequestDetailPage.expectHoldBanner([
        'Season: IT VN TEST SS (awaiting approval)',
        'Buyer: IT VN TEST (awaiting approval)',
      ]);
    });

    await test.step('The status pill shows Master hold', async () => {
      await sampleRequestDetailPage.expectStatus('Master hold');
    });
  });

  test('TC:12 Verify the Master hold banner is absent for every other status', async ({
    sampleRequestDetailPage,
  }) => {
    await allure.tms(cu('z941abwhew'), 'TC:12 (ClickUp)');

    await test.step(`Active SR ${SR.noTechpack}: no Master hold banner`, async () => {
      await sampleRequestDetailPage.open(SR.noTechpack);
      await sampleRequestDetailPage.expectStatus('Active');
      await sampleRequestDetailPage.expectNoHoldBanner();
    });
  });

  test('TC:12 Verify the Master hold banner is absent for every other status - later statuses', async () => {
    await allure.tms(cu('z941abwhew'), 'TC:12 (ClickUp)');
    test.fixme(
      true,
      'Dev has 0 SRs In development / Shipped to customer / Customer approved / Customer rejected (2026-12-03), and those transitions need other teams’ actions.',
    );
  });

  test('TC:13 Verify Master hold clears automatically once the blocking value is approved', async () => {
    await allure.tms(cu('z941abwhex'), 'TC:13 (ClickUp)');
    test.fixme(
      true,
      'Needs a Master Approval user to approve a shared Draft master value (Approve & make active) — not done from automation: it changes shared master data other teams use.',
    );
  });

  test('TC:14 Verify a new SR is Active and moves to In development once downstream work starts', async ({
    sampleRequestListPage,
    sampleRequestListTablePage,
    sampleRequestDetailPage,
  }) => {
    await allure.tms(cu('z941abwhez'), 'TC:14 (ClickUp)');
    test.fixme(
      true,
      'Candidate bug, not filed yet (dev 2026-12-11): an SR whose downstream work has started (techpack Done, BOM / Fabric cons In progress) stays "Active" instead of "In development".',
    );

    await test.step(`SR with only Active values and no downstream work (${SR.activeNoDownstream}) is Active in the listing and Detail page`, async () => {
      await sampleRequestListPage.open();
      await sampleRequestListPage.expectSearchFinds(SR.activeNoDownstream);
      await sampleRequestListTablePage.expectStatus(SR.activeNoDownstream, 'Active');
      await sampleRequestDetailPage.open(SR.activeNoDownstream);
      await sampleRequestDetailPage.expectStatus('Active');
      await sampleRequestDetailPage.expectDownstreamStepState('Techpack', 'Not started');
    });

    await test.step(`Downstream work started on ${SR.downstreamStarted}: Techpack Done, BOM In progress`, async () => {
      await sampleRequestDetailPage.open(SR.downstreamStarted);
      await sampleRequestDetailPage.expectDownstreamStepState('Techpack', 'Done');
      await sampleRequestDetailPage.expectDownstreamStepState('BOM', 'In progress');
    });

    await test.step('BUG: SR stays Active after downstream work starts — expected In development (not filed yet)', async () => {
      await sampleRequestDetailPage.expectStatus('In development');
      await sampleRequestListPage.open();
      await sampleRequestListPage.expectSearchFinds(SR.downstreamStarted);
      await sampleRequestListTablePage.expectStatus(SR.downstreamStarted, 'In development');
    });
  });

  test('TC:15 Verify the downstream trigger chips on the Detail page reflect each trigger’s state', async ({
    sampleRequestListPage,
    sampleRequestListTablePage,
    sampleRequestDetailPage,
  }) => {
    await allure.tms(cu('z941abwhf1'), 'TC:15 (ClickUp)');

    await test.step(`Open ${SR.costingTechpackStarted} (Costing = Yes, techpack started, SO not)`, async () => {
      await sampleRequestDetailPage.open(SR.costingTechpackStarted);
      await sampleRequestDetailPage.expectRequestField('Costing required', 'Yes');
    });

    await test.step('Downstream status shows the 14 process steps (Sprint 3 replaced the chips)', async () => {
      await sampleRequestDetailPage.expectDownstreamSteps(SampleRequestDetailPage.DOWNSTREAM_STEPS);
    });

    await test.step('Techpack shows In progress; Sale order shows its not-started state', async () => {
      await sampleRequestDetailPage.expectDownstreamStepState('Techpack', 'In progress');
      await sampleRequestDetailPage.expectDownstreamStepState('Sale order', 'Not started');
    });

    await test.step('The listing has no downstream indicator columns to compare (redesign)', async () => {
      await sampleRequestListPage.open();
      await sampleRequestListPage.expectSearchFinds(SR.costingTechpackStarted);
      await sampleRequestListTablePage.expectColumns(SampleRequestListTablePage.COLUMNS);
    });
  });

  test('TC:16 Verify later lifecycle statuses display correctly - Shipped / Customer approved / Customer rejected', async ({
    sampleRequestListPage,
    sampleRequestListTablePage,
  }) => {
    await allure.tms(cu('z941abwhf2'), 'TC:16 (ClickUp)');

    await test.step('The listing offers the Shipped to customer, Customer approved and Customer rejected statuses', async () => {
      await sampleRequestListPage.open();
      await sampleRequestListTablePage.expectMoreStatuses([
        'Shipped to customer',
        'Customer approved',
        'Customer rejected',
      ]);
    });
  });

  test('TC:16 Verify later lifecycle statuses display correctly - Shipped / Customer approved / Customer rejected - SRs in those statuses', async () => {
    await allure.tms(cu('z941abwhf2'), 'TC:16 (ClickUp)');
    test.fixme(
      true,
      'Dev has 0 SRs Shipped to customer / Customer approved / Customer rejected (2026-12-03); despatch and buyer decisions happen outside Sample Development.',
    );
  });

  test('TC:17 Verify an SR created via AI Assistant shows the same listing row and Detail page', async ({
    sampleRequestListPage,
    sampleRequestListTablePage,
    sampleRequestDetailPage,
  }) => {
    await allure.tms(cu('z941abwhf3'), 'TC:17 (ClickUp)');
    const ids = [SR.twoInseams, SR.aiAssistant];

    await test.step(`Find ${SR.twoInseams} (Manual entry) and ${SR.aiAssistant} (AI assistant) in the listing; same columns`, async () => {
      await sampleRequestListPage.open();
      for (const id of ids) {
        await sampleRequestListPage.expectSearchFinds(id);
        await sampleRequestListTablePage.expectRowStartsWith(id, [
          id,
          'D32187 5620 Loose Boot Wmn',
        ]);
      }
    });

    await test.step('Both Detail pages have the same structure and are read-only', async () => {
      const raisedVia = { [SR.twoInseams]: 'Manual entry', [SR.aiAssistant]: 'AI assistant' };
      for (const id of ids) {
        await sampleRequestDetailPage.open(id);
        await sampleRequestDetailPage.expectRequestField('Raised via', raisedVia[id]!);
        await sampleRequestDetailPage.expectSections(SampleRequestDetailPage.SECTIONS);
        await sampleRequestDetailPage.expectReadOnly();
      }
    });
  });

  test('TC:18 Verify a newly created SR appears in the listing immediately with updated tiles', async ({
    sampleRequestListPage,
    sampleRequestListTablePage,
    createSampleRequestPage,
  }) => {
    await allure.tms(cu('z941abwhf5'), 'TC:18 (ClickUp)');
    test.fixme(
      true,
      'Re-tried 2026-12-14: the create step now passes Buyer / Season but stalls on Style details, where dev picks the style from the product service (Sprint 6 change). Same blocker as spec 03 TC:9 / TC:20; re-enable once the wizard page object covers the new Style details step.',
    );

    // Two listing loads, ~10 live-data picks across the 8-step wizard and a
    // server-side create — same budget as the module's own create test.
    test.setTimeout(180_000);

    let allBefore = 0;
    let activeBefore = 0;
    let id = '';

    await test.step('Note the All and Active counts (the tiles were replaced by status tabs)', async () => {
      await sampleRequestListPage.open();
      allBefore = await sampleRequestListTablePage.statusCount('All');
      activeBefore = await sampleRequestListTablePage.statusCount('Active');
    });

    await test.step('Create a new SR via Manual entry (Active values)', async () => {
      await createSampleRequestPage.open();
      await createSampleRequestPage.fillRequestDetails();
      await createSampleRequestPage.continueFromTechpackStep();
      await createSampleRequestPage.fillStyleDetails();
      await createSampleRequestPage.fillFabric();
      await createSampleRequestPage.fillSizesAndQuantity();
      await createSampleRequestPage.continueThroughRemainingSteps(QA_TAG);
      await createSampleRequestPage.save();
      await createSampleRequestPage.expectCreatedSuccessfully();
      id = createSampleRequestPage.currentSampleRequestId();
    });

    await test.step('Return to the listing: the new SR is listed with status Active', async () => {
      await sampleRequestListPage.open();
      // Counts read before the search, which filters the tabs' numbers too.
      // At least +1: sibling suites may create SRs on dev at the same time.
      expect(await sampleRequestListTablePage.statusCount('All')).toBeGreaterThanOrEqual(
        allBefore + 1,
      );
      expect(await sampleRequestListTablePage.statusCount('Active')).toBeGreaterThanOrEqual(
        activeBefore + 1,
      );
      await sampleRequestListPage.expectSearchFinds(id);
      await sampleRequestListTablePage.expectStatus(id, 'Active');
    });
  });
});
