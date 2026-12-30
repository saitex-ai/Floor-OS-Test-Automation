import * as allure from 'allure-js-commons';
import { type Page } from '@playwright/test';
import { test, expect } from '../../../src/fixtures/planning.fixtures';
import { env } from '../../../src/config/env';
import { openQuestion } from '../../../src/utils/test-annotations';
import {
  FacilitiesListPage,
  type FacilityRow,
} from '../../../src/pages/planning/facilities-list.page';
import { FacilityDetailPage } from '../../../src/pages/planning/facility-detail.page';
import { FacilityFormPage } from '../../../src/pages/planning/facility-form.page';
import {
  asPersona,
  personaCredentials,
  personaSkipReason,
  runPrefix,
  setupPage,
  uniqueTag,
} from './support/test-data';
import {
  createFacility,
  retireFacilities,
  trackFacility,
  type CreatedFacility,
} from './support/facilities';

/**
 * Planning — Facility & areas (List / Create / View & Edit Facility, Areas,
 * cross-screen) at /planning/master-data/facilities.
 *
 * Source of truth for these cases: test-cases/planning/facility-areas.md
 * (ClickUp "Planning - Facility & Areas", TC-LFA / CFA / EFA / LAR / CAR /
 * EAR / XFA). Cases were written for the 2026-10-06 build and re-based on
 * the current one: facility and area codes are generated (FAC-0001,
 * FAC-0001-A01), the form is two steps (Facility details, then Areas) and
 * areas are added and edited inline on step 2.
 *
 * Test data: each worker creates its own QA-AUTO facilities (name and
 * "What it is for" carry the run tag and the QA-AUTO marker) and areas
 * inside them. Facilities can't be deleted, so afterAll retires every
 * facility the file created. No seed record is edited: cases that read
 * seed data (TC-LFA-03, TC-EFA-03) only read.
 *
 * Not automated here (they need a department running in a QA facility, a
 * write on a Master Data department): TC-LFA-04, EFA-09, EFA-10, EFA-13, CAR-10,
 * EAR-02, EAR-03, XFA-01, XFA-02, XFA-03, XFA-05 — see the test-case doc.
 */
const cu = (id: string) => `https://app.clickup.com/t/${id}`;
const ENV = env.testEnv;

// ClickUp "Planning - Facility & Areas" (z941aby1t6) subtask per TC.
const TMS: Record<string, string> = {
  'TC-LFA-01': 'z941aby1t7',
  'TC-LFA-02': 'z941aby1t8',
  'TC-LFA-03': 'z941aby1t9',
  'TC-LFA-06': 'z941aby1tb',
  'TC-LFA-07': 'z941aby1tc',
  'TC-LFA-08': 'z941aby1td',
  'TC-LFA-09': 'z941aby1te',
  'TC-LFA-10': 'z941aby1tf',
  'TC-LFA-11': 'z941aby1tg',
  'TC-LFA-12': 'z941aby1th',
  'TC-CFA-01': 'z941aby1tj',
  'TC-CFA-02': 'z941aby1tm',
  'TC-CFA-03': 'z941aby1tn',
  'TC-CFA-04': 'z941aby1tp',
  'TC-CFA-07': 'z941aby1tt',
  'TC-CFA-08': 'z941aby1tu',
  'TC-CFA-09': 'z941aby1tv',
  'TC-CFA-10': 'z941aby1tw',
  'TC-CFA-11': 'z941aby1ty',
  'TC-CFA-13': 'z941aby1u0',
  'TC-CFA-14': 'z941aby1u1',
  'TC-CFA-15': 'z941aby1u2',
  'TC-EFA-01': 'z941aby1u5',
  'TC-EFA-02': 'z941aby1u6',
  'TC-EFA-03': 'z941aby1u7',
  'TC-EFA-04': 'z941aby1u8',
  'TC-EFA-05': 'z941aby1u9',
  'TC-EFA-06': 'z941aby1ua',
  'TC-EFA-07': 'z941aby1ub',
  'TC-EFA-08': 'z941aby1uc',
  'TC-EFA-11': 'z941aby1uf',
  'TC-EFA-12': 'z941aby1ug',
  'TC-EFA-14': 'z941aby1uj',
  'TC-EFA-15': 'z941aby1uk',
  'TC-LAR-01': 'z941aby1um',
  'TC-LAR-02': 'z941aby1un',
  'TC-LAR-03': 'z941aby1up',
  'TC-LAR-04': 'z941aby1uq',
  'TC-LAR-05': 'z941aby1ur',
  'TC-LAR-06': 'z941aby1ut',
  'TC-LAR-07': 'z941aby1uu',
  'TC-CAR-01': 'z941aby1uv',
  'TC-CAR-02': 'z941aby1uw',
  'TC-CAR-03': 'z941aby1ux',
  'TC-CAR-06': 'z941aby1v0',
  'TC-CAR-07': 'z941aby1v1',
  'TC-CAR-08': 'z941aby1v2',
  'TC-EAR-01': 'z941aby1v5',
  'TC-EAR-04': 'z941aby1v8',
  'TC-EAR-05': 'z941aby1v9',
  'TC-EAR-06': 'z941aby1va',
  'TC-EAR-07': 'z941aby1vb',
  'TC-XFA-04': 'z941aby1vf',
  'TC-XFA-06': 'z941aby1vh',
};

const PREFIX = 'FAS';
const LIST_COLUMNS = [
  'Facility',
  'Name',
  'What it is for',
  'Site',
  'Operated by',
  'Working day',
  'Lines',
  'Heads',
  'Links to other systems',
  'Active',
];
const AREA_COLUMNS = ['Area code', 'Area name', 'Work centres', 'Layout', 'Active'];

async function tc(id: string): Promise<void> {
  await allure.tms(cu(TMS[id]!), id);
}

test.describe('Planning - Facility & Areas', () => {
  /** A facility with two areas (one with layout points) and a mis_factory link. */
  let full: CreatedFacility;
  /** A facility with no areas and no departments. */
  let bare: CreatedFacility;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(240_000);
    const page = await setupPage(browser);
    full = await createFacility(page, {
      links: [{ system: 'mis_factory', id: '9901' }],
      areas: [{ layout: '420,60; 480,60' }, {}],
    });
    bare = await createFacility(page);
    await page.close();
  });

  test.afterAll(async ({ browser }) => {
    test.setTimeout(300_000);
    const page = await setupPage(browser);
    await retireFacilities(page);
    await page.close();
  });

  test.beforeEach(async () => {
    test.setTimeout(180_000);
    await allure.epic('Planning');
    await allure.feature('Facility & Areas');
    await allure.owner('Planning QA');
  });

  // ── List Facility ─────────────────────────────────────────────────

  test('TC-LFA-01 Facility & areas opens at its route with its title and subtitle', async ({
    facilitiesListPage,
    page,
  }) => {
    await tc('TC-LFA-01');
    await facilitiesListPage.open();
    await facilitiesListPage.expectHeader();
    await expect(page).toHaveURL(/\/planning\/master-data\/facilities$/);
  });

  test("TC-LFA-02 List shows the ten columns and a facility's values", async ({
    facilitiesListPage,
  }) => {
    await tc('TC-LFA-02');
    await facilitiesListPage.findRow(full.code);
    await facilitiesListPage.expectColumnHeaders(LIST_COLUMNS);
    expect(await facilitiesListPage.cellValue(full.code, 'Name')).toBe(full.name);
    expect(await facilitiesListPage.cellValue(full.code, 'What it is for')).toBe(full.purpose);
    expect(await facilitiesListPage.cellValue(full.code, 'Site')).toBe(full.row.siteName);
    expect(await facilitiesListPage.cellValue(full.code, 'Operated by')).toBe(full.row.companyCode);
    expect(await facilitiesListPage.cellValue(full.code, 'Working day')).toBe(
      full.row.calendarCode,
    );
    expect(await facilitiesListPage.cellValue(full.code, 'Lines')).toBe('0');
    expect(await facilitiesListPage.cellValue(full.code, 'Heads')).toBe('0');
    expect(await facilitiesListPage.cellValue(full.code, 'Links to other systems')).toContain(
      '9901',
    );
    expect(await facilitiesListPage.cellValue(full.code, 'Active')).toBe('Yes');
  });

  test('TC-LFA-03 Lines and Heads on the list match the server roll-up and the detail tiles', async ({
    facilitiesListPage,
    facilityDetailPage,
  }) => {
    await tc('TC-LFA-03');
    const rows = await facilitiesListPage.openAndRead();
    // Read-only: up to three facilities that have work centres, plus our own empty one.
    const sample: FacilityRow[] = [...rows.filter((r) => r.lineCount > 0).slice(0, 3), full.row];
    for (const row of sample) {
      await facilitiesListPage.findRow(row.code);
      expect(await facilitiesListPage.cellValue(row.code, 'Lines'), `${row.code} Lines`).toBe(
        String(row.lineCount),
      );
      expect(await facilitiesListPage.cellValue(row.code, 'Heads'), `${row.code} Heads`).toBe(
        String(row.headcount),
      );
      await facilityDetailPage.open(row.code);
      const tiles = await facilityDetailPage.rollUps();
      expect(tiles.lines, `${row.code} Lines tile`).toMatch(new RegExp(`^${row.lineCount} Across`));
      expect(tiles.heads, `${row.code} Heads tile`).toMatch(new RegExp(`^${row.headcount} `));
    }
  });

  test('TC-LFA-06 Search matches code, name, description, site and operator', async ({
    facilitiesListPage,
  }) => {
    await tc('TC-LFA-06');
    await facilitiesListPage.open();
    await facilitiesListPage.expectLoaded();
    for (const term of [
      full.code,
      full.tag,
      full.purposeTag,
      full.row.siteName,
      full.row.companyCode,
    ]) {
      await facilitiesListPage.search(term);
      // Site and operator match every QA facility across pages: let the search apply before paging.
      await facilitiesListPage.expectEveryRowMatches(term);
      await facilitiesListPage.expectRowInResults(full.code);
    }
    // Only description holds purposeTag, so a name-only search would have missed it.
    await facilitiesListPage.search(full.purposeTag);
    await facilitiesListPage.expectEveryRowMatches(full.purposeTag);
  });

  test('TC-LFA-07 A search with no match shows the no-match message', async ({
    facilitiesListPage,
  }) => {
    await tc('TC-LFA-07');
    await facilitiesListPage.open();
    await facilitiesListPage.expectLoaded();
    await facilitiesListPage.search(`zz-${runPrefix(PREFIX)}-no-such-facility`);
    await facilitiesListPage.expectNoMatchState();
  });

  test('TC-LFA-08 Lines and Heads sort numerically, both ways', async ({ facilitiesListPage }) => {
    await tc('TC-LFA-08');
    await facilitiesListPage.open();
    await facilitiesListPage.expectLoaded();
    for (const column of ['Lines', 'Heads']) {
      await facilitiesListPage.sortBy(column);
      await expect
        .poll(
          async () => {
            const v = await facilitiesListPage.numericColumn(column);
            return v.every((n, i) => i === 0 || v[i - 1]! <= n);
          },
          { message: `${column} ascending`, timeout: 15_000 },
        )
        .toBe(true);
      await facilitiesListPage.sortBy(column);
      await expect
        .poll(
          async () => {
            const v = await facilitiesListPage.numericColumn(column);
            return v.every((n, i) => i === 0 || v[i - 1]! >= n);
          },
          { message: `${column} descending`, timeout: 15_000 },
        )
        .toBe(true);
    }
  });

  test('TC-LFA-09 A filter rule narrows the list, shows a match count and clears', async ({
    facilitiesListPage,
  }) => {
    await tc('TC-LFA-09');
    await facilitiesListPage.open();
    await facilitiesListPage.expectLoaded();
    await facilitiesListPage.openFilters();
    await facilitiesListPage.addFilterRule('Name', full.name);
    await facilitiesListPage.expectFiltersBadge(1);
    expect((await facilitiesListPage.showing()).total).toBe(1);
    await facilitiesListPage.expectRowVisible(full.code);
    await facilitiesListPage.removeFilterRule();
    await facilitiesListPage.expectNoFiltersBadge();
  });

  test("TC-LFA-10 Hidden columns stay hidden after a reload; Facility can't be hidden", async ({
    facilitiesListPage,
    page,
  }) => {
    await tc('TC-LFA-10');
    await facilitiesListPage.open();
    await facilitiesListPage.expectLoaded();
    try {
      await facilitiesListPage.hideColumn('Heads');
      await facilitiesListPage.hideColumn('Links to other systems');
      await page.reload();
      await facilitiesListPage.expectLoaded();
      await facilitiesListPage.expectColumnHidden('Heads');
      await facilitiesListPage.expectColumnHidden('Links to other systems');
      await facilitiesListPage.expectColumnLocked('Facility');
    } finally {
      // Log, don't throw: a failed reset must not hide the assertion that failed above.
      await facilitiesListPage
        .resetColumns()
        .catch((error) => console.warn(`reset columns: ${String(error).split('\n')[0]}`));
    }
    await facilitiesListPage.expectColumnVisible('Heads');
  });

  test('TC-LFA-11 A row opens its detail page and "All facilities" returns to the list', async ({
    facilitiesListPage,
    facilityDetailPage,
    page,
  }) => {
    await tc('TC-LFA-11');
    await facilitiesListPage.findRow(full.code);
    await facilitiesListPage.openRow(full.code);
    await facilityDetailPage.expectOn(full.code);
    await facilityDetailPage.backToList();
    await expect(page).toHaveURL(/\/planning\/master-data\/facilities$/);
    await facilitiesListPage.expectLoaded();
  });

  test('TC-LFA-12 There is no delete: rows offer only Retire and Activate', async ({
    facilitiesListPage,
    facilityDetailPage,
    facilityFormPage,
  }) => {
    await tc('TC-LFA-12');
    await facilitiesListPage.findRow(full.code);
    await facilitiesListPage.selectRow(full.code);
    await facilitiesListPage.expectOnlyRetireAndActivate();
    await facilityDetailPage.open(full.code);
    await facilitiesListPage.expectNoDeleteControls();
    await facilityFormPage.openEdit(full.code);
    await facilitiesListPage.expectNoDeleteControls();
  });

  // ── Create Facility ───────────────────────────────────────────────

  test('TC-CFA-01 New facility: two steps, a generated code and seven fields in order', async ({
    facilityFormPage,
  }) => {
    await tc('TC-CFA-01');
    await facilityFormPage.open();
    await facilityFormPage.expectNewFormLayout();
  });

  test('TC-CFA-02 Each required field blocks the save', async ({ facilityFormPage }) => {
    await tc('TC-CFA-02');
    await facilityFormPage.open();
    // The toast is gone before saveStepOne gives up waiting for a write, so watch for both together.
    const [result] = await Promise.all([
      facilityFormPage.saveStepOne(),
      facilityFormPage.expectToast('Fill the 4 highlighted field(s) before saving.'),
    ]);
    expect(result).toBe('blocked');
    await facilityFormPage.expectRequiredFieldsFlagged();
  });

  test('TC-CFA-03 A new form starts Active, with Site, Operated by and Working day unset', async ({
    facilityFormPage,
  }) => {
    await tc('TC-CFA-03');
    await facilityFormPage.open();
    await facilityFormPage.expectNewDefaults();
  });

  test('TC-CFA-04 Create a facility end to end', async ({
    page,
    facilityDetailPage,
    facilitiesListPage,
  }) => {
    await tc('TC-CFA-04');
    const created = await createFacility(page, {
      links: [{ system: 'mis_factory', id: '1070' }],
      keepOpen: true,
    });
    expect(created.code).toMatch(/^FAC-\d+$/);
    await created.form.expectToast('Facility created. Add its areas next.');
    await created.form.done();
    await facilityDetailPage.expectOn(created.code);
    await facilityDetailPage.expectTitle(created.name);
    expect(await facilityDetailPage.fieldValue('Facility code')).toBe(created.code);
    expect(await facilityDetailPage.fieldValue('What it is for')).toBe(created.purpose);
    await facilityDetailPage.expectHeaderLine([created.code, 'Active']);
    await facilitiesListPage.findRow(created.code);
    expect(await facilitiesListPage.cellValue(created.code, 'Links to other systems')).toContain(
      '1070',
    );
  });

  test('TC-CFA-07 A duplicate facility name is allowed and gets its own code', async ({ page }) => {
    await tc('TC-CFA-07');
    const twin = await createFacility(page, { name: full.name });
    expect(twin.code).not.toBe(full.code);
    expect(twin.name).toBe(full.name);
  });

  test('TC-CFA-08 Site picker offers no site the lookups mark inactive', async ({
    facilityFormPage,
  }) => {
    await tc('TC-CFA-08');
    const lookups = await facilityFormPage.openAndReadLookups();
    const options = await facilityFormPage.siteOptions();
    expect(options.length).toBeGreaterThan(0);
    expect(new Set(options).size, 'no site offered twice').toBe(options.length);
    const sites = (lookups.sites ?? []) as { name?: string; isActive?: boolean }[];
    const inactive = sites.filter((s) => s.isActive === false).map((s) => s.name);
    for (const name of inactive) expect(options, `inactive site "${name}"`).not.toContain(name);
  });

  test('TC-CFA-09 Operated by lists companies as "code - name"', async ({ facilityFormPage }) => {
    await tc('TC-CFA-09');
    await facilityFormPage.open();
    const options = await facilityFormPage.operatorOptions();
    expect(options.length).toBeGreaterThan(0);
    for (const o of options) expect(o).toMatch(/^\S+ - .+/);
  });

  test('TC-CFA-10 Working day lists the Calendars master, not a fixed four', async ({
    facilityFormPage,
  }) => {
    await tc('TC-CFA-10');
    await facilityFormPage.open();
    const options = await facilityFormPage.workingDayOptions();
    expect(options.length).toBeGreaterThan(4);
    expect(options).toContain(full.row.calendarCode);
  });

  test('TC-CFA-11 A facility name over 96 characters is refused with a clear message', async ({
    facilityFormPage,
  }) => {
    await tc('TC-CFA-11');
    const tag = uniqueTag(PREFIX);
    await facilityFormPage.open();
    await facilityFormPage.fillRequired({
      name: `QA-AUTO ${tag} `.padEnd(97, 'x'),
      purpose: purposeFor(tag),
    });
    const result = await facilityFormPage.saveStepOne();
    if (result !== 'blocked') expect(result.status).toBeGreaterThanOrEqual(400);
    await facilityFormPage.expectToast(/at most 96|96 characters/);
    await facilityFormPage.expectStillOnStepOne();
  });

  test('TC-CFA-13 System links: a half-filled row is refused, a repeated system is not silently dropped', async ({
    facilityFormPage,
    facilityDetailPage,
  }) => {
    await tc('TC-CFA-13');
    const tag = uniqueTag(PREFIX);
    await facilityFormPage.open();
    await facilityFormPage.fillRequired({ name: `QA-AUTO ${tag} links`, purpose: purposeFor(tag) });
    await facilityFormPage.addLink('mis_factory', '1120');
    await facilityFormPage.removeLink(0);
    await facilityFormPage.expectNoLinks();
    await facilityFormPage.addLink('mis_factory', '');
    expect(await facilityFormPage.saveStepOne(), 'half-filled link row').toBe('blocked');
    await facilityFormPage.expectLastLinkIdentifierRequired();
    await facilityFormPage.setLastLinkIdentifier('1120');
    await facilityFormPage.addLink('mis_factory', '1121');
    const result = await facilityFormPage.saveStepOne();
    if (result === 'blocked' || result.status >= 400) return; // refused: not silently dropped
    // Saved: both values must survive (z941aby1pr — closed; it used to keep only the last one).
    const code = (JSON.parse(result.body) as { code: string }).code;
    trackFacility(code);
    await facilityDetailPage.open(code);
    const links = await facilityDetailPage.fieldValue('Links to other systems');
    expect(links).toContain('1120');
    expect(links).toContain('1121');
  });

  test('TC-CFA-14 A facility can be created already retired', async ({
    page,
    facilityDetailPage,
    facilitiesListPage,
  }) => {
    await tc('TC-CFA-14');
    const created = await createFacility(page, { active: false });
    await facilityDetailPage.open(created.code);
    await facilityDetailPage.expectRetired();
    await facilitiesListPage.findRow(created.code);
    expect(await facilitiesListPage.cellValue(created.code, 'Active')).toBe('No');
  });

  test('TC-CFA-15 Cancel discards the new facility', async ({
    facilityFormPage,
    facilitiesListPage,
    page,
  }) => {
    await tc('TC-CFA-15');
    const tag = uniqueTag(PREFIX);
    await facilityFormPage.open();
    await facilityFormPage.fillRequired({
      name: `QA-AUTO ${tag} cancelled`,
      purpose: purposeFor(tag),
    });
    await facilityFormPage.cancel();
    await expect(page).toHaveURL(/\/planning\/master-data\/facilities$/);
    await facilitiesListPage.expectLoaded();
    await facilitiesListPage.search(tag);
    await facilitiesListPage.expectNoMatchState();
  });

  // ── View & Edit Facility ──────────────────────────────────────────

  test('TC-EFA-01 Detail page header and field grid', async ({ facilityDetailPage }) => {
    await tc('TC-EFA-01');
    await facilityDetailPage.open(full.code);
    await facilityDetailPage.expectTitle(full.name);
    await facilityDetailPage.expectHeaderLine([
      full.code,
      full.row.companyCode,
      'Active',
      `${full.row.siteName} · ${full.row.calendarCode}`,
    ]);
    expect(await facilityDetailPage.fieldValue('Facility code')).toBe(full.code);
    expect(await facilityDetailPage.fieldValue('Facility name')).toBe(full.name);
    expect(await facilityDetailPage.fieldValue('What it is for')).toBe(full.purpose);
    expect(await facilityDetailPage.fieldValue('Site it stands on')).toBe(full.row.siteName);
    expect(await facilityDetailPage.fieldValue('Operated by')).toBe(
      `${full.row.companyCode} - ${full.row.companyName}`,
    );
    expect(await facilityDetailPage.fieldValue('Working day')).toBe(full.row.calendarCode);
    expect(await facilityDetailPage.fieldValue('Links to other systems')).toContain('9901');
  });

  test('TC-EFA-02 "From its work centres" tiles are derived and read-only', async ({
    facilityDetailPage,
  }) => {
    await tc('TC-EFA-02');
    await facilityDetailPage.open(full.code);
    const tiles = await facilityDetailPage.rollUps();
    expect(tiles.lines).toBe('0 Across 2 areas');
    expect(tiles.heads).toBe('0 Sum of standard headcount');
    await facilityDetailPage.expectRollUpsReadOnly();
  });

  test('TC-EFA-03 "Departments running here" is read-only', async ({
    facilitiesListPage,
    facilityDetailPage,
  }) => {
    await tc('TC-EFA-03');
    const rows = await facilitiesListPage.openAndRead();
    // Read-only: the first facility (of up to 10 with areas) that has a department.
    let found: string | undefined;
    for (const row of rows.filter((r) => r.areaCount > 0).slice(0, 10)) {
      if ((await facilityDetailPage.openAndReadDepartments(row.code)).length > 0) {
        found = row.code;
        break;
      }
    }
    test.skip(
      !found,
      `${ENV} has no facility with a department running in it — the case needs one.`,
    );
    await facilityDetailPage.expectDepartmentsReadOnly();
  });

  test('TC-EFA-04 A facility with no departments says so', async ({ facilityDetailPage }) => {
    await tc('TC-EFA-04');
    await facilityDetailPage.open(bare.code);
    await facilityDetailPage.expectNoDepartments();
  });

  test('TC-EFA-05 The rules banner shows on every facility', async ({ facilityDetailPage }) => {
    await tc('TC-EFA-05');
    for (const f of [full, bare]) {
      await facilityDetailPage.open(f.code);
      await facilityDetailPage.expectRulesBanner(
        'One operator per facility. Head office and subcontract capacity are not facilities - an office is a support department, and subcontract capacity is a subcontractor department with virtual centres.',
      );
    }
  });

  test('TC-EFA-06 Facility code is read-only on edit', async ({
    facilityDetailPage,
    facilityFormPage,
  }) => {
    await tc('TC-EFA-06');
    await facilityDetailPage.open(full.code);
    await facilityDetailPage.startEditing();
    await facilityFormPage.expectOpenForEdit();
    await facilityFormPage.expectCodeFixed(full.code);
  });

  test('TC-EFA-07 Edits save in place, with no version shown', async ({
    page,
    facilityFormPage,
    facilityDetailPage,
  }) => {
    await tc('TC-EFA-07');
    const f = await createFacility(page);
    await facilityFormPage.openEdit(f.code);
    await facilityFormPage.expectSavesInPlaceNote();
    const name = `${f.name} (east)`;
    const purpose = `${f.purpose} Edited.`;
    await facilityFormPage.setName(name);
    await facilityFormPage.setPurpose(purpose);
    const result = await facilityFormPage.saveStepOne();
    expect(result !== 'blocked' && result.status).toBe(200);
    await facilityFormPage.expectToast('Facility updated.');
    await facilityDetailPage.open(f.code);
    await facilityDetailPage.expectTitle(name);
    expect(await facilityDetailPage.fieldValue('What it is for')).toBe(purpose);
    await facilityDetailPage.expectNoVersionShown();
  });

  test('TC-EFA-08 Required fields still apply on edit', async ({ facilityFormPage }) => {
    await tc('TC-EFA-08');
    await facilityFormPage.openEdit(full.code);
    await facilityFormPage.setName('');
    expect(await facilityFormPage.saveStepOne()).toBe('blocked');
    await facilityFormPage.expectNameRequired();
  });

  test('TC-EFA-11/12/14 A facility with no work centres retires (its areas stay active) and reactivates', async ({
    page,
    facilityFormPage,
    facilityDetailPage,
  }) => {
    await tc('TC-EFA-11');
    await tc('TC-EFA-12');
    await tc('TC-EFA-14');
    const f = await createFacility(page, { areas: [{}] });
    await facilityFormPage.openEdit(f.code);
    await facilityFormPage.setActive(false);
    const retire = await facilityFormPage.saveStepOne();
    expect(retire !== 'blocked' && retire.status, 'retire').toBe(200);
    await facilityDetailPage.open(f.code);
    await facilityDetailPage.expectRetired();
    // TC-EFA-12: nothing beneath it is retired.
    for (const cells of await facilityDetailPage.areaRowCells()) expect(cells[4]).toBe('Yes');
    // TC-EFA-14
    await facilityFormPage.openEdit(f.code);
    await facilityFormPage.setActive(true);
    const reactivate = await facilityFormPage.saveStepOne();
    expect(reactivate !== 'blocked' && reactivate.status, 'reactivate').toBe(200);
    await facilityDetailPage.open(f.code);
    await facilityDetailPage.expectHeaderLine([f.code, 'Active']);
  });

  test("TC-EFA-15 A stale edit can't silently overwrite a newer save", async ({
    page,
    facilityFormPage,
    facilityDetailPage,
  }) => {
    await tc('TC-EFA-15');
    const f = await createFacility(page);
    const other = await page.context().newPage();
    try {
      const formB = new FacilityFormPage(other);
      await formB.openEdit(f.code);
      await facilityFormPage.openEdit(f.code);
      const purposeA = `${f.purpose} Saved by A.`;
      await facilityFormPage.setPurpose(purposeA);
      const a = await facilityFormPage.saveStepOne();
      expect(a !== 'blocked' && a.status, 'A saves').toBe(200);
      await formB.setName(`${f.name} by B`);
      const b = await formB.saveStepOne();
      expect(b !== 'blocked' && b.status, 'stale B is refused').toBe(409);
      await formB.expectStaleEditMessage();
    } finally {
      await other.close();
    }
    await facilityDetailPage.open(f.code);
    expect(await facilityDetailPage.fieldValue('What it is for')).toContain('Saved by A.');
    await facilityDetailPage.expectTitle(f.name);
  });

  // ── Areas: list ───────────────────────────────────────────────────

  test("TC-LAR-01 The Areas table sits on the facility's detail page", async ({
    facilityDetailPage,
  }) => {
    await tc('TC-LAR-01');
    await facilityDetailPage.open(full.code);
    await facilityDetailPage.expectAreasHeading(2);
    await facilityDetailPage.expectAreaColumns(AREA_COLUMNS);
  });

  test('TC-LAR-02 Each facility lists only its own areas', async ({ facilityDetailPage }) => {
    await tc('TC-LAR-02');
    await facilityDetailPage.open(full.code);
    const codes = (await facilityDetailPage.areaRowCells()).map((c) => c[0]);
    expect(codes.sort()).toEqual([...full.areaCodes].sort());
    for (const code of codes) expect(code).toMatch(new RegExp(`^${full.code}-A\\d+$`));
    await facilityDetailPage.open(bare.code);
    expect(await facilityDetailPage.areaCount()).toBe(0);
  });

  test('TC-LAR-03 An area with no work centres shows None', async ({ facilityDetailPage }) => {
    await tc('TC-LAR-03');
    await facilityDetailPage.open(full.code);
    for (const cells of await facilityDetailPage.areaRowCells()) expect(cells[2]).toBe('None');
  });

  test('TC-LAR-04 Layout shows stored points as "(x, y) · (x, y)", none as "-"', async ({
    facilityDetailPage,
  }) => {
    await tc('TC-LAR-04');
    await facilityDetailPage.open(full.code);
    const [withPoints, without] = full.areaCodes;
    const layout = async (code: string) =>
      (await facilityDetailPage.areaRowCells()).find((c) => c[0] === code)![3];
    expect(await layout(withPoints!)).toBe('(420, 60) · (480, 60)');
    expect(await layout(without!)).toBe('-');
  });

  test('TC-LAR-05 Area search finds by code and name, inside the open facility only', async ({
    facilityDetailPage,
  }) => {
    await tc('TC-LAR-05');
    await facilityDetailPage.open(full.code);
    const [first, second] = full.areaCodes;
    await facilityDetailPage.searchAreas(first!);
    await facilityDetailPage.expectAreaRows([first!]);
    await facilityDetailPage.searchAreas(full.areaNames[1]!);
    await facilityDetailPage.expectAreaRows([second!]);
    // An area code from another facility isn't found here.
    await facilityDetailPage.open(bare.code);
    await facilityDetailPage.searchAreas(first!);
    await facilityDetailPage.expectAreaRows([]);
  });

  test('TC-LAR-06 A facility with no areas shows its empty state', async ({
    facilityDetailPage,
  }) => {
    await tc('TC-LAR-06');
    await facilityDetailPage.open(bare.code);
    await facilityDetailPage.expectNoAreas();
  });

  // ── Areas: create ─────────────────────────────────────────────────

  test('TC-CAR-01 New area is a row on step 2, its code generated and no facility picker', async ({
    facilityFormPage,
  }) => {
    await tc('TC-CAR-01');
    await facilityFormPage.openEdit(full.code);
    await facilityFormPage.goToAreasStep();
    await facilityFormPage.expectNewAreaRow();
  });

  test('TC-CAR-02 Area name is required', async ({ facilityFormPage }) => {
    await tc('TC-CAR-02');
    await facilityFormPage.openEdit(bare.code);
    await facilityFormPage.goToAreasStep();
    expect(await facilityFormPage.addArea({ name: '' })).toBe('blocked');
    await facilityFormPage.expectNewAreaAlerts(['Required']);
    expect(await facilityFormPage.areaCount()).toBe(0);
  });

  test('TC-CAR-03 Create an area end to end', async ({
    page,
    facilityFormPage,
    facilityDetailPage,
  }) => {
    await tc('TC-CAR-03');
    const f = await createFacility(page, { keepOpen: true });
    const name = `QA-AUTO ${f.tag} hall C`;
    const code = await f.form.createArea({ name, layout: '40,60; 40,180' });
    expect(code).toMatch(new RegExp(`^${f.code}-A\\d+$`));
    await facilityFormPage.expectToast('Area created.');
    expect(await facilityFormPage.areaRowCells(code)).toEqual(
      expect.arrayContaining([code, name, 'None', '(40, 60) · (40, 180)', 'Yes']),
    );
    await facilityFormPage.done();
    await facilityDetailPage.expectOn(f.code);
    await facilityDetailPage.expectAreasHeading(1);
    expect((await facilityDetailPage.rollUps()).lines).toBe('0 Across 1 areas');
  });

  test('TC-CAR-06 Layout must be "x,y" points separated by ";"', async ({ facilityFormPage }) => {
    await tc('TC-CAR-06');
    await facilityFormPage.openEdit(bare.code);
    await facilityFormPage.goToAreasStep();
    expect(
      await facilityFormPage.addArea({ name: 'QA-AUTO layout probe', layout: '10,abc; -5' }),
    ).toBe('blocked');
    await facilityFormPage.expectNewAreaAlerts(['Type each point as x,y with ; between points']);
  });

  test('TC-CAR-07 A negative layout point is accepted', async ({ page }) => {
    await tc('TC-CAR-07');
    const f = await createFacility(page, { keepOpen: true });
    const code = await f.form.createArea({
      name: `QA-AUTO ${f.tag} negative`,
      layout: '-20,60; 40,60',
    });
    expect(await f.form.areaRowCells(code)).toContain('(-20, 60) · (40, 60)');
  });

  test('TC-CAR-08 An area name over 96 characters is refused with a clear message', async ({
    facilityFormPage,
  }) => {
    await tc('TC-CAR-08');
    await facilityFormPage.openEdit(bare.code);
    await facilityFormPage.goToAreasStep();
    const result = await facilityFormPage.addArea({ name: 'QA-AUTO '.padEnd(97, 'x') });
    if (result !== 'blocked') expect(result.status).toBeGreaterThanOrEqual(400);
    await facilityFormPage.expectAreaNameTooLong();
    expect(await facilityFormPage.areaCount()).toBe(0);
  });

  // ── Areas: edit ───────────────────────────────────────────────────

  test("TC-EAR-01/07 On edit an area's code is fixed and it can't move to another facility", async ({
    facilityFormPage,
  }) => {
    await tc('TC-EAR-01');
    await tc('TC-EAR-07');
    await facilityFormPage.openEdit(full.code);
    await facilityFormPage.goToAreasStep();
    await facilityFormPage.expectAreaCodeFixed(full.areaCodes[0]!);
  });

  test('TC-EAR-04 / TC-LAR-07 A retired area stays listed as No and leaves the "Across N areas" count', async ({
    page,
    facilityDetailPage,
  }) => {
    await tc('TC-EAR-04');
    await tc('TC-LAR-07');
    const f = await createFacility(page, { areas: [{}, {}], keepOpen: true });
    const result = await f.form.updateArea(f.areaCodes[0]!, { active: false });
    expect(result !== 'blocked' && result.status, 'retire area').toBe(200);
    await f.form.done();
    await facilityDetailPage.expectOn(f.code);
    expect((await facilityDetailPage.areaRowCells()).find((c) => c[0] === f.areaCodes[0])![4]).toBe(
      'No',
    );
    // Both areas stay listed; the tile counts active ones only.
    openQuestion(
      'The catalogue expects the card title to stay "Areas (2)"; dev shows "Areas (1)" (2026-12-30). Not asserted until it is confirmed as a bug or as intended.',
    );
    await facilityDetailPage.expectAreaRows(f.areaCodes);
    expect((await facilityDetailPage.rollUps()).lines).toBe('0 Across 1 areas');
  });

  test('TC-EAR-05 Edited layout points persist and change no capacity figure', async ({
    page,
    facilityDetailPage,
  }) => {
    await tc('TC-EAR-05');
    const f = await createFacility(page, { areas: [{ layout: '40,60; 40,180' }], keepOpen: true });
    const result = await f.form.updateArea(f.areaCodes[0]!, { layout: '40,60; 300,40' });
    expect(result !== 'blocked' && result.status).toBe(200);
    await f.form.done();
    await facilityDetailPage.expectOn(f.code);
    expect((await facilityDetailPage.areaRowCells())[0]![3]).toBe('(40, 60) · (300, 40)');
    expect(await facilityDetailPage.rollUps()).toEqual({
      lines: '0 Across 1 areas',
      heads: '0 Sum of standard headcount',
    });
  });

  test('TC-EAR-06 Saving an area unchanged, or with only a new name, succeeds', async ({
    page,
  }) => {
    await tc('TC-EAR-06');
    const f = await createFacility(page, { areas: [{}], keepOpen: true });
    const code = f.areaCodes[0]!;
    const same = await f.form.updateArea(code, {});
    expect(same !== 'blocked' && same.status, 'unchanged save').toBe(200);
    const renamed = `QA-AUTO ${f.tag} renamed`;
    const rename = await f.form.updateArea(code, { name: renamed });
    expect(rename !== 'blocked' && rename.status, 'name-only save').toBe(200);
    await f.form.expectToast('Area updated.');
    expect(await f.form.areaRowCells(code)).toContain(renamed);
  });

  // ── Cross-screen ──────────────────────────────────────────────────

  test('TC-XFA-04 The work centre area picker labels each area with its facility', async ({
    workCentreFormPage,
  }) => {
    await tc('TC-XFA-04');
    await workCentreFormPage.open();
    // Areas are offered once an owning department is picked; find one whose facilities have areas.
    let options: string[] = [];
    for (const department of (await workCentreFormPage.owningDepartmentOptions()).slice(0, 8)) {
      await workCentreFormPage.setOwningDepartment(department);
      options = await workCentreFormPage.areaOptions();
      if (options.length > 0) break;
    }
    test.skip(options.length === 0, `${ENV}: no department runs in a facility with active areas.`);
    for (const o of options) expect(o, 'area · facility').toMatch(/^\S+ · .+/);
    // Our QA facility runs no department, so its areas are never offered.
    for (const o of options) expect(o.startsWith(`${full.code}-`), o).toBe(false);
  });

  test('TC-XFA-06 A read-only user can view facilities but not change them', async ({
    personas,
  }) => {
    await tc('TC-XFA-06');
    test.skip(!personaCredentials('READONLY'), personaSkipReason('READONLY'));
    await asPersona(personas, 'READONLY', async (p: Page) => {
      const list = new FacilitiesListPage(p);
      await list.open();
      await list.expectLoaded();
      await list.expectNewUnavailable();
      await list.expectNewBlocked();
      const detail = new FacilityDetailPage(p);
      await detail.open(full.code);
      await detail.expectNoWorkingEdit();
    });
  });
});

function purposeFor(tag: string): string {
  return `QA-AUTO ${tag} — Planning regression test data (pw-hybrid-framework). Safe to delete.`;
}
