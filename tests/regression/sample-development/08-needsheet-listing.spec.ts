import * as allure from 'allure-js-commons';
import { test, expect } from '../../../src/fixtures/sample-development.fixtures';
import { loginAsUser, userCredentials } from '../../../src/fixtures/multi-user';
import {
  NEEDSHEET_COLUMNS,
  NeedsheetListPage,
} from '../../../src/pages/sample-development/needsheet-list.page';

/**
 * Sample Development — Needsheet: listing, search, filters and export.
 *
 * Story: https://app.clickup.com/t/z941ac05rq
 * ClickUp test-case set: https://app.clickup.com/t/z941ac3ryz (30 TCs)
 * Doc: test-cases/sample-development/needsheet-listing.md
 * Confirmed live on dev 2026-12-04 (Sample Development → Needsheet).
 *
 * Test data: dev had no needsheets, and only 3 sale orders could go on one
 * (each needs an approved techpack with an approved BOM revision, and an
 * order can sit on one needsheet only). Two QA needsheets were created
 * once, through the UI, for these read-only checks. They can't be deleted.
 * Other needsheets may be added later, so the checks scope to these codes
 * or compare against the list API rather than counting rows.
 *
 * Headline findings (2026-12-04):
 * - Applied filters show only as a "Filters (n applied)" badge: no
 *   removable chips beneath the search box and no "Clear all" (TC:18,
 *   kept as a BUG: step).
 * - Customer and Season cells show the codes (CTC0000002 / ABCD); Created
 *   by shows the login name (alice).
 * - Export with no rows is blocked by disabling the button (the story's
 *   "There is nothing to export." message isn't shown — wording only).
 * - The load-failure message reads "Could not load needsheets. The service
 *   is unreachable or returned an error." with "Try again".
 */
const DATA = {
  // ACME Apparel · season ABCD · Sample_2026_0072-S1 · needed by 2026-11-24 · Draft · totals not calculated
  ns1: { code: 'NS-2026-0001', saleOrder: 'Sample_2026_0072-S1', season: 'ABCD' },
  // ACME Apparel · season ABCDE · Sample_2026_0096-S1 · needed by 2026-12-03 · Draft · totals not calculated
  ns2: { code: 'NS-2026-0002', saleOrder: 'Sample_2026_0096-S1', season: 'ABCDE' },
  style: 'STYLE2',
  customerName: 'ACME Apparel',
  createdBy: 'alice',
};

/**
 * The filter-panel label of `code`'s current status (e.g. awaiting_audit →
 * /^Awaiting audit$/i). Needsheets move on through the audit flow on dev, so
 * the combined-filter cases filter on whatever status NS-2026-0002 has now
 * rather than assuming Draft.
 */
async function currentStatusLabel(
  list: import('../../../src/pages/sample-development/needsheet-list.page').NeedsheetListPage,
  code: string,
): Promise<{ label: RegExp; text: string }> {
  const row = (await list.listViaApi()).find((r) => r.needsheetCode === code);
  expect(row, `${code} is in the list API`).toBeTruthy();
  const text = row!.status.replace(/_/g, ' ');
  return { label: new RegExp(`^${text}$`, 'i'), text };
}

const TMS: Record<number, string> = {
  1: 'z941ac3t11',
  2: 'z941ac3t12',
  3: 'z941ac3t13',
  4: 'z941ac3t14',
  5: 'z941ac3t15',
  6: 'z941ac3t16',
  7: 'z941ac3t17',
  8: 'z941ac3t18',
  9: 'z941ac3t19',
  10: 'z941ac3t1a',
  11: 'z941ac3t1b',
  12: 'z941ac3t1c',
  13: 'z941ac3t1d',
  14: 'z941ac3t1e',
  15: 'z941ac3t1f',
  16: 'z941ac3t1g',
  17: 'z941ac3t1h',
  18: 'z941ac3t1j',
  19: 'z941ac3t1k',
  20: 'z941ac3t1m',
  21: 'z941ac3t1n',
  22: 'z941ac3t1p',
  23: 'z941ac3t1q',
  24: 'z941ac3t1r',
  25: 'z941ac3t1t',
  26: 'z941ac3t1v',
  27: 'z941ac3t1w',
  28: 'z941ac3t1y',
  29: 'z941ac3t20',
  30: 'z941ac3t22',
};
const tms = (n: number) => allure.tms(`https://app.clickup.com/t/${TMS[n]}`, `TC:${n} (ClickUp)`);

test.describe('Sample Development - Needsheet listing, search, filters and export', () => {
  test.beforeEach(async () => {
    await allure.epic('Sample Development');
    await allure.feature('Needsheet — listing, search, filters and export');
    await allure.owner('Sample Development QA');
    // dev is slow (pages take 10–25 s); list loads alone can use most of the default 60 s.
    test.setTimeout(150_000);
  });

  test('TC:1 Verify Needsheet Opens From The Left Menu With Its Header, Sub-line And Create Button', async ({
    needsheetListPage: list,
  }) => {
    await tms(1);
    await test.step('Open Sample Development and click Needsheet in the left menu', async () => {
      await list.openFromMenu();
    });
    await test.step('Header, sub-line and Create needsheet are shown', async () => {
      await expect(list.locators.heading).toBeVisible();
      await expect(list.locators.subLine).toBeVisible();
      await expect(list.locators.createButton).toBeVisible();
    });
  });

  test('TC:2 Verify Search And Filter Sit On One Line Above The Table With No Status Pills', async ({
    needsheetListPage: list,
  }) => {
    await tms(2);
    await list.open();
    await test.step('Search and Filters share one line above the table', async () => {
      await expect(list.locators.searchInput).toHaveAttribute(
        'placeholder',
        'Search needsheet, customer, season, style, sale order, created by…',
      );
      const s = await list.locators.searchInput.boundingBox();
      const f = await list.locators.filtersButton.boundingBox();
      const t = await list.locators.table.boundingBox();
      expect(s && f && t).toBeTruthy();
      expect(Math.abs(s!.y + s!.height / 2 - (f!.y + f!.height / 2))).toBeLessThan(12);
      expect(s!.y).toBeLessThan(t!.y);
    });
    await test.step('No status pills', async () => {
      await expect(list.locators.statusPills).toHaveCount(0);
    });
  });

  test('TC:3 Verify The List Is Sorted Newest First By Default', async ({
    needsheetListPage: list,
  }) => {
    await tms(3);
    await list.open();
    await test.step('Rows follow created date/time, newest first', async () => {
      const api = await list.listViaApi('sortBy=createdAt&sortDir=asc&limit=50&offset=0');
      const newestFirst = [...api]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((r) => r.needsheetCode);
      expect(await list.rowCodes()).toEqual(newestFirst.slice(0, (await list.rowCodes()).length));
    });
  });

  test("TC:4 Verify The Table Shows Every Column In The Story's Order", async ({
    needsheetListPage: list,
  }) => {
    await tms(4);
    await list.open();
    await test.step('Column headers match the story, in order', async () => {
      expect(await list.headerNames()).toEqual(NEEDSHEET_COLUMNS);
    });
  });

  test('TC:5 Verify Sale Orders Covered Shows The Count And The Order Numbers', async ({
    needsheetListPage: list,
  }) => {
    await tms(5);
    await list.open();
    await test.step(`${DATA.ns1.code} reads "1 order" with ${DATA.ns1.saleOrder}`, async () => {
      await expect(list.locators.saleOrdersToggle(DATA.ns1.code)).toHaveText(
        /1 order\s*Sample_2026_0072-S1/,
      );
    });
    await test.step('The toggle expands to the list of orders', async () => {
      await list.locators.saleOrdersToggle(DATA.ns1.code).click();
      await expect(list.locators.row(DATA.ns1.code)).toContainText(DATA.ns1.saleOrder);
    });
  });

  test('TC:6 Verify Totals Not Yet Calculated Show A Dash, Not 0', async ({
    needsheetListPage: list,
  }) => {
    await tms(6);
    await list.open();
    // Totals are calculated once a needsheet's items are saved, and dev can't
    // create new needsheets, so pick any needsheet whose totals are still null.
    const fresh = (await list.listViaApi()).find((r) => r.totals === null);
    test.skip(
      !fresh,
      'no needsheet on this environment has uncalculated totals (all have been saved)',
    );
    const code = fresh!.needsheetCode;
    await test.step('Total items, Items short and Total requirement read "-"', async () => {
      const cells = await list.locators.row(code).getByRole('cell').allInnerTexts();
      const idx = (c: string) => NEEDSHEET_COLUMNS.indexOf(c);
      for (const c of ['Total items', 'Items short', 'Total requirement']) {
        expect((cells[idx(c)] ?? '').trim(), `${code} ${c}`).toMatch(/^[-—]$/);
      }
    });
  });

  test('TC:7 Verify An Overdue Needsheet Row Has A Red Left Edge', async ({
    needsheetListPage: list,
  }) => {
    await tms(7);
    await list.open();
    await test.step(`${DATA.ns1.code} is overdue (needed by 2026-11-24, Draft)`, async () => {
      const row = (await list.listViaApi()).find((r) => r.needsheetCode === DATA.ns1.code);
      expect(row?.overdue).toBe(true);
    });
    await test.step('Its row has a red left edge', async () => {
      expect(await list.hasRedLeftEdge(DATA.ns1.code)).toBe(true);
    });
  });

  test('TC:8 Verify Search Finds A Needsheet By Its Code', async ({ needsheetListPage: list }) => {
    await tms(8);
    await list.open();
    await list.search(DATA.ns1.code);
    await test.step(`Only ${DATA.ns1.code} is listed`, async () => {
      await list.expectRowsExactly([DATA.ns1.code]);
    });
  });

  test('TC:9 Verify Search Finds A Needsheet By Sale Order Number', async ({
    needsheetListPage: list,
  }) => {
    await tms(9);
    await list.open();
    await list.search('Sample_2026_0096');
    await test.step(`Only ${DATA.ns2.code} is listed`, async () => {
      await list.expectRowsExactly([DATA.ns2.code]);
    });
  });

  test('TC:10 Verify Search Finds Needsheets By Style', async ({ needsheetListPage: list }) => {
    await tms(10);
    await list.open();
    await list.search(DATA.style);
    await test.step('Both QA needsheets are listed and every row covers STYLE2', async () => {
      await list.expectRowsInclude([DATA.ns1.code, DATA.ns2.code]);
      await list.expectEveryRowContains(DATA.style);
    });
  });

  test('TC:11 Verify Search Finds Needsheets By Customer', async ({ needsheetListPage: list }) => {
    await tms(11);
    await list.open();
    await list.search(DATA.customerName);
    await test.step('The ACME Apparel needsheets are listed', async () => {
      await list.expectRowsInclude([DATA.ns1.code, DATA.ns2.code]);
    });
  });

  test('TC:12 Verify Search Finds A Needsheet By Season', async ({ needsheetListPage: list }) => {
    await tms(12);
    await list.open();
    await list.search(DATA.ns2.season);
    await test.step(`${DATA.ns2.code} is listed, ${DATA.ns1.code} is not`, async () => {
      await list.expectRowsInclude([DATA.ns2.code]);
      await expect(list.locators.row(DATA.ns1.code)).toHaveCount(0);
    });
  });

  test('TC:13 Verify Search Finds Needsheets By Created By', async ({
    needsheetListPage: list,
  }) => {
    await tms(13);
    await list.open();
    await list.search(DATA.createdBy);
    await test.step('Both QA needsheets are listed and every row was created by alice', async () => {
      await list.expectRowsInclude([DATA.ns1.code, DATA.ns2.code]);
      await list.expectEveryRowContains(DATA.createdBy);
    });
  });

  test('TC:14 Verify A Search With No Match Shows The Empty State', async ({
    needsheetListPage: list,
  }) => {
    await tms(14);
    await list.open();
    await list.search('zzqq-nomatch');
    await test.step('Empty state message, no rows, no error', async () => {
      await expect(list.locators.emptySearchState).toBeVisible({ timeout: 30_000 });
      await expect(list.locators.loadError).toHaveCount(0);
    });
  });

  test('TC:15 Verify The Filter Panel Offers All Eight Filters', async ({
    needsheetListPage: list,
  }) => {
    await tms(15);
    await list.open();
    await list.openFilters();
    await test.step('Seven dropdowns plus the Needed-by range, with Clear and Apply', async () => {
      for (const f of [
        'Customer',
        'Season',
        'Sample type',
        'Status',
        'Created by',
        'Has items short',
        'Has a PO raised',
      ]) {
        await expect(list.locators.filterField(f), f).toBeVisible();
      }
      await expect(list.locators.neededByFrom).toBeVisible();
      await expect(list.locators.neededByTo).toBeVisible();
      await expect(list.locators.filterClear).toBeVisible();
      await expect(list.locators.filterApply).toBeVisible();
    });
  });

  test('TC:16 Verify Filtering By Status Draft Shows Only Draft Needsheets', async ({
    needsheetListPage: list,
  }) => {
    await tms(16);
    await list.open();
    await test.step('Filters → Status = Draft → Apply', async () => {
      await list.openFilters();
      await list.pickFilter('Status', 'Draft');
      await list.applyFiltersAndClose();
    });
    await test.step('Only Draft needsheets are listed; the button reads "Filters (1 applied)"', async () => {
      const drafts = (await list.listViaApi('sortBy=createdAt&sortDir=desc&limit=50&offset=0'))
        .filter((r) => r.status === 'draft')
        .map((r) => r.needsheetCode);
      await list.expectRowsExactly(drafts);
      await expect(list.locators.filtersButton).toHaveAccessibleName('Filters (1 applied)');
    });
  });

  test('TC:17 Verify Several Filters Apply Together', async ({ needsheetListPage: list }) => {
    await tms(17);
    await list.open();
    const status = await currentStatusLabel(list, DATA.ns2.code);
    await test.step(`Filters → Status = ${DATA.ns2.code}'s status (${status.text}) and Season = ABCDE → Apply`, async () => {
      await list.openFilters();
      await list.pickFilter('Status', status.label);
      await list.pickFilter('Season', DATA.ns2.season);
      await list.applyFiltersAndClose();
    });
    await test.step(`Only ${DATA.ns2.code} matches both; the button reads "Filters (2 applied)"`, async () => {
      await list.expectRowsInclude([DATA.ns2.code]);
      await expect(list.locators.row(DATA.ns1.code)).toHaveCount(0);
      await expect(list.locators.filtersButton).toHaveAccessibleName('Filters (2 applied)');
    });
  });

  test('TC:18 Verify Applied Filters Show As Removable Chips With Clear All', async ({
    needsheetListPage: list,
  }) => {
    await tms(18);
    await list.open();
    await list.search(DATA.style);
    await test.step('Filters → Status = Draft → Apply', async () => {
      await list.openFilters();
      await list.pickFilter('Status', 'Draft');
      await list.applyFiltersAndClose();
      await expect(list.locators.filtersButton).toHaveAccessibleName('Filters (1 applied)');
    });
    await test.step('BUG: no removable filter chips and no Clear all beneath the search box (ClickUp z941ac3t2c)', async () => {
      await expect(list.filterChip(/Remove.*Draft|Status: Draft/)).toBeVisible({ timeout: 5_000 });
      await expect(list.locators.clearAllButton).toBeVisible({ timeout: 5_000 });
    });
  });

  test('TC:19 Verify A Needed-by Range With The End Before The Start Is Rejected', async ({
    needsheetListPage: list,
  }) => {
    await tms(19);
    await list.open();
    await list.expectRowsInclude([DATA.ns1.code, DATA.ns2.code]);
    const before = await list.rowCodes();
    await list.openFilters();
    await test.step('From 2026-12-20, To 2026-12-01 shows the range message', async () => {
      await list.setNeededByRange('2026-12-20', '2026-12-01');
      await expect(list.locators.rangeError).toBeVisible();
    });
    await test.step('Apply does not apply the range', async () => {
      await list.locators.filterApply.click();
      await expect(list.locators.rangeError).toBeVisible();
      await list.locators.filterClose.click();
      await expect(list.locators.filtersButton).toHaveAccessibleName('Filters');
      await list.expectRowsExactly(before);
    });
  });

  test('TC:20 Verify Every Column Can Be Sorted', async ({ needsheetListPage: list }) => {
    await tms(20);
    await list.open();
    await list.search(DATA.style);
    await list.expectRowsInclude([DATA.ns1.code, DATA.ns2.code]);
    await test.step('Needsheet code sorts ascending, then descending', async () => {
      await list.sortBy('Needsheet code');
      await expect(async () => {
        const c = (await list.rowCodes()).filter((x) => x === DATA.ns1.code || x === DATA.ns2.code);
        expect(c).toEqual([DATA.ns1.code, DATA.ns2.code]);
      }).toPass({ timeout: 30_000 });
      await list.sortBy('Needsheet code');
      await expect(async () => {
        const c = (await list.rowCodes()).filter((x) => x === DATA.ns1.code || x === DATA.ns2.code);
        expect(c).toEqual([DATA.ns2.code, DATA.ns1.code]);
      }).toPass({ timeout: 30_000 });
    });
    const sortable = NEEDSHEET_COLUMNS.filter((c) => c !== 'Total requirement');
    await test.step('Every other column header is a sort control', async () => {
      for (const c of sortable) await expect(list.locators.sortButton(c), c).toBeVisible();
    });
    await test.step('BUG: Total requirement header is not sortable (ClickUp z941ac3t2d)', async () => {
      await expect(list.locators.sortButton('Total requirement')).toBeVisible({ timeout: 5_000 });
    });
  });

  test('TC:21 Verify Clicking A Row Opens The Needsheet', async ({ needsheetListPage: list }) => {
    await tms(21);
    await list.open();
    await test.step(`Click ${DATA.ns1.code}; its needsheet opens`, async () => {
      await list.openRow(DATA.ns1.code);
    });
  });

  test('TC:22 Verify Export Downloads Exactly The Rows And Columns On Screen', async ({
    needsheetListPage: list,
  }) => {
    await tms(22);
    await list.open();
    await list.search(DATA.style);
    await list.expectRowsInclude([DATA.ns1.code, DATA.ns2.code]);
    const shown = await list.rowCodes();
    const { download, text } = await list.export();
    await test.step('A CSV downloads', async () => {
      expect(download.suggestedFilename()).toMatch(/^needsheets-.*\.csv$/);
    });
    await test.step('Same columns in the same order, and the same rows in the same order', async () => {
      const lines = text.split(/\r?\n/).filter(Boolean);
      const headerIdx = lines.findIndex((l) => l.startsWith('Needsheet code,'));
      expect((lines[headerIdx] ?? '').split(',')).toEqual(NEEDSHEET_COLUMNS);
      expect(lines.slice(headerIdx + 1).map((l) => l.split(',')[0])).toEqual(shown);
    });
  });

  test('TC:23 Verify Export With Filters Names The Filters In The File', async ({
    needsheetListPage: list,
  }) => {
    await tms(23);
    await list.open();
    const status = await currentStatusLabel(list, DATA.ns2.code);
    await list.openFilters();
    await list.pickFilter('Status', status.label);
    await list.pickFilter('Season', DATA.ns2.season);
    await list.applyFiltersAndClose();
    await list.expectRowsExactly([DATA.ns2.code]);
    const shown = await list.rowCodes();
    const { text } = await list.export();
    await test.step('The file names both filters', async () => {
      expect(text).toContain(`Season,${DATA.ns2.season}`);
      expect(text).toMatch(new RegExp(`Status,${status.text}`, 'i'));
    });
    await test.step('It holds only the filtered rows', async () => {
      const lines = text.split(/\r?\n/).filter(Boolean);
      const headerIdx = lines.findIndex((l) => l.startsWith('Needsheet code,'));
      expect(lines.slice(headerIdx + 1).map((l) => l.split(',')[0])).toEqual(shown);
    });
  });

  test('TC:24 Verify Export Is Blocked When No Rows Are Shown', async ({
    needsheetListPage: list,
  }) => {
    await tms(24);
    await list.open();
    await list.search('zzqq-nomatch');
    await expect(list.locators.emptySearchState).toBeVisible({ timeout: 30_000 });
    await test.step('Export is disabled', async () => {
      await expect(list.locators.exportButton).toBeDisabled();
    });
  });

  test('TC:25 Verify A Merchandiser Sees Create Needsheet', async ({ browser }) => {
    await tms(25);
    const merch = userCredentials('SAMPLE_DEVELOPMENT', 'MERCH');
    test.skip(!merch, 'needs SAMPLE_DEVELOPMENT_MERCH_USER_<ENV> / _PASSWORD_<ENV>');
    const session = await loginAsUser(browser, merch!.username, merch!.password);
    try {
      const list = new NeedsheetListPage(session.page);
      await test.step('Sign in as the Merchandiser and open Needsheet', async () => {
        await list.open();
      });
      await test.step('Every needsheet is listed and Create needsheet is shown', async () => {
        await list.search(DATA.style);
        await list.expectRowsInclude([DATA.ns1.code, DATA.ns2.code]);
        await expect(list.locators.createButton).toBeVisible();
      });
    } finally {
      await session.close();
    }
  });

  test('TC:26 Verify Create Needsheet Is Hidden For A Non-Merchandiser', async ({ browser }) => {
    await tms(26);
    const audit = userCredentials('SAMPLE_DEVELOPMENT', 'AUDIT');
    test.fixme(
      !audit,
      'needs a non-Merchandiser (Audit) login: SAMPLE_DEVELOPMENT_AUDIT_USER_<ENV> / _PASSWORD_<ENV>',
    );
    const session = await loginAsUser(browser, audit!.username, audit!.password);
    try {
      const list = new NeedsheetListPage(session.page);
      await list.open();
      await test.step('The list loads but Create needsheet is not shown', async () => {
        await expect(list.locators.createButton).toHaveCount(0);
      });
    } finally {
      await session.close();
    }
  });

  test('TC:27 Verify A List Load Failure Shows A Message With Retry', async ({
    needsheetListPage: list,
    page,
  }) => {
    await tms(27);
    await test.step('The list service fails: message and Try again are shown', async () => {
      await page.route('**/api/sample-development/needsheets?**', (r) =>
        r.fulfill({ status: 503, body: '{}' }),
      );
      await page.goto('/sample-development/needsheets');
      await expect(list.locators.loadError).toBeVisible({ timeout: 60_000 });
      await expect(list.locators.retryButton).toBeVisible();
    });
    await test.step('Once the service is back, Try again loads the list', async () => {
      await page.unroute('**/api/sample-development/needsheets?**');
      await list.locators.retryButton.click();
      await expect(list.locators.bodyRows.first()).toBeVisible({ timeout: 60_000 });
      await expect(list.locators.loadError).toHaveCount(0);
    });
  });

  test('TC:28 Verify The List Pages With A Default Page Size Of 50', async ({
    needsheetListPage: list,
  }) => {
    await tms(28);
    await list.open();
    await test.step('Footer shows the count, page controls and "Show: 50 rows"', async () => {
      await expect(list.locators.pagerSummary).toBeVisible();
      await expect(list.locators.pageSize).toHaveText('Show: 50 rows');
    });
  });

  test('TC:29 Verify The List Stays Responsive With 500 Needsheets', async () => {
    await tms(29);
    test.fixme(
      true,
      'needs 500 needsheets on the environment; dev has 2 and only 1 more sale order is eligible',
    );
  });

  test('TC:30 Verify Items Short Is Red Above Zero And Normal At Zero', async () => {
    await tms(30);
    test.fixme(
      true,
      'needs needsheets with calculated totals (items short > 0 and = 0); both dev needsheets are Draft with no totals',
    );
  });
});
