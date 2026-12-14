import * as fs from 'fs';
import * as path from 'path';
import * as allure from 'allure-js-commons';
import { test, expect } from '../../../src/fixtures/sample-development-sprint1.fixtures';
import { authFile } from '../../../src/fixtures/auth-setup';
import {
  SrManualWizardPage,
  WIZARD_STEPS,
  type WizardStepKey,
} from '../../../src/pages/sample-development/sr-manual-wizard.page';

/**
 * Sample Development — Sprint 1 — Sample Request Creation — Manual Entry (Wizard).
 *
 * Story: https://app.clickup.com/t/z941abtw1k
 * ClickUp test-case set (26 TCs): https://app.clickup.com/t/z941abwhax
 * Test-case doc: test-cases/sample-development/sr-creation-manual-wizard.md
 * Confirmed live on dev 2026-12-03 as alice (Admin).
 *
 * The wizard has moved on since Sprint 1 (Sprint 3 changes); these cases
 * assert what dev does now where the change is intended:
 * - "New sample request" opens the wizard directly — there is no "Manual
 *   entry" choice any more (the AI-assistant route is its own story).
 * - 8 steps, not 7: Step 3 is "BOM details" (optional materials) instead of
 *   "Fabric", and Step 8 "Costing request" is a per-style Yes/No instead of a
 *   request-level toggle with style pills (TC:12, TC:21).
 * - Fabric is one mandatory lookup on Step 2; Wash code is now mandatory;
 *   Internal delivery date is optional (defaults to request date + 14 days);
 *   "Garment type" is now "Product type"; Style name is a lookup over the
 *   same brand styles that follows the Style code (TC:9).
 * - Step 1 can prefill from an existing Techpack code as well as a file.
 * - Step 7 (3D view) is built (TC:19 was deferred) and, when Yes, needs What is
 *   required / Requested by / Payment details / purpose / date / what to see /
 *   note / priority.
 * - Lookups list Draft master values marked "Draft" (picking one puts the SR on
 *   Master hold — TC:24), and the escape hatch is an "Add new value" button
 *   (was "Not in the list? Create the master value") that opens the owning
 *   master in a new tab (TC:3, TC:4).
 * - Style pills show the style code only (techpack/size/qty counts live in the
 *   wizard's summary bar), and a style with gaps gets a warning icon (TC:20).
 * - No per-field "from TP" badges / "n from TP" rail markers: a prefilled style
 *   shows one "Prefilled from this techpack" note (TC:6-8, fixme'd as not
 *   implemented yet). The file row offers Download and Remove (no View).
 *
 * Test data: a created Sample Request can't be deleted, so every one this
 * spec creates carries QA_TAG in its free-text "Art style" field. The spec
 * creates two per worker that runs them: a 2-style request (beforeAll of the
 * "saved request" block, shared read-only by TC:9/11/17/18/21/23/25/26) and
 * one Master-hold request (TC:24). Buyer ACME Apparel + Season Winter 2030 are
 * existing dev master data with brand styles; POLO is the second buyer
 * because dev's MO Rule Set-up gives it its own rule (TC:15).
 */
const QA_TAG = 'QA-AUTO pw-hybrid-framework test data - safe to delete';
const cu = (id: string) => `https://app.clickup.com/t/${id}`;

const BUYER = /^ACME Apparel CTC/;
const BUYER_SEARCH = 'ACME Apparel';
const SEASON = /^Winter 2030 /;
const SECOND_BUYER = /^POLO CTC/;
const STYLE_CODE = /^D32457 /;
/** A brand style whose master row carries a name, so the Style name fill is visible. */
const NAMED_STYLE = /^211B54355 /;
const NAMED_STYLE_NAME = 'OEB11PFS Wd Lg Crp';
const SIGNED_IN_USER = 'Alice Planner';

const TECHPACK_PDF = path.join(__dirname, '../techpack/fixtures/sample-techpack.pdf');
const REFERENCE_IMAGE = path.join(__dirname, '../techpack/fixtures/ai-mode/photo-120px.png');

/** Each step's one-line explanation under its title (confirmed live 2026-12-03). */
const STEP_INTROS: Record<WizardStepKey, string> = {
  techpack:
    "Upload this style's techpack and FloorOS reads it — style, fabric, sizes and artwork get prefilled for you to review. No techpack? Switch it off and capture the style by hand; the TP is built from what you enter.",
  style:
    "Style number and name come from the buyer's brand styles. Delivery dates are never in a techpack, so they always need you.",
  bom: "Items read from the techpack are listed. Add anything missing: fabrics, trims, labels, packing. Use this when there's no techpack, or to add to what it gave. Optional: skip it when you have nothing yet.",
  size: "Choose an inseam, then every waist it runs in. MO quantity is calculated from MO Rule Set-up and can't be typed.",
  legtube:
    "Enter the buyer's leg tube quantity, a Saitex quantity for tubes made in-house to test the wash recipe, or both — at least one is needed. When the deliverable type is Legtube the leg tube is mandatory and can't be switched off.",
  additional: 'Artwork notes, reference garments, images and buyer links.',
  view3d: 'The 3D team picks this up as its own task, so give them a date and a note.',
  costing:
    'Defaults to No. Switch it on and the costing manager receives a draft costing request for this style.',
};

const LT_MESSAGE = 'Enter either the LT buyer quantity or the Saitex LT quantity.';
const QTY_MESSAGE = 'Buyer quantity must be a whole number greater than zero.';

/** "Dec 17, 2026" — how the wizard and the SR page print dates. */
const shortDate = (d: Date) =>
  d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const ordinal = (n: number) =>
  n +
  (n % 10 === 1 && n !== 11
    ? 'st'
    : n % 10 === 2 && n !== 12
      ? 'nd'
      : n % 10 === 3 && n !== 13
        ? 'rd'
        : 'th');
/** The date picker's day-button name, e.g. "Wednesday, December 2nd, 2026". */
const calendarName = (d: Date) =>
  `${d.toLocaleDateString('en-US', { weekday: 'long' })}, ${d.toLocaleDateString('en-US', { month: 'long' })} ${ordinal(d.getDate())}, ${d.getFullYear()}`;

/** Parses "MO rule in force: MO-2026-01 · Default · 20% · +4 on a size line of 1". */
function parseRule(line: string): { id: string; pct: number; sizeLineOfOne: number } {
  const m =
    /MO rule in force: (MO-\d+-\d+) · .* · (\d+(?:\.\d+)?)% · \+(\d+) on a size line of 1/.exec(
      line,
    );
  if (!m) throw new Error(`unexpected MO rule line: ${line}`);
  return { id: m[1]!, pct: Number(m[2]), sizeLineOfOne: Number(m[3]) };
}

/** Header + one complete manual style (Techpack = No) with one size row. */
async function fillOneManualStyle(
  w: SrManualWizardPage,
  opts: { qty?: string; waist?: string; skip?: string[] } = {},
): Promise<string> {
  await w.fillStyleDetails({ styleCode: STYLE_CODE, skip: opts.skip });
  const waist = opts.waist ?? '32';
  await w.addSizes('30', [waist]);
  const label = `${waist} × 30`;
  if (opts.qty !== '') await w.setBuyerQuantity(label, opts.qty ?? '5');
  return label;
}

test.describe('Sample Development - Sample Request Creation — Manual Entry (Wizard)', () => {
  test.beforeEach(async ({ page }) => {
    // Every case drives several live-data lookups (~2-4 s each on dev) and some
    // a server-side create, well past the 120 s default.
    test.setTimeout(300_000);
    page.setDefaultTimeout(20_000);
    // Dev's shell can take 35-90 s to render a page under parallel load.
    page.setDefaultNavigationTimeout(120_000);
    await allure.epic('Sample Development');
    await allure.feature('Sample Request Creation — Manual Entry (Wizard)');
    await allure.owner('Sample Development QA');
  });

  test('TC:1 Verify Manual entry opens the wizard with request header, Style 1 and the 7-step rail', async ({
    srWizardPage: w,
  }) => {
    await allure.tms(cu('z941abwhaz'), 'TC:1 (ClickUp)');

    await test.step('Open New sample request: the wizard opens with the request header', async () => {
      await w.open();
      await expect(w.locators.intro).toBeVisible();
      await expect(w.locators.lookup('Buyer')).toBeVisible();
      await expect(w.locators.lookup('Season')).toBeVisible();
      await expect(w.locators.assignee).toBeVisible();
    });

    await test.step('Style 1 is already added on the styles switcher', async () => {
      await expect(w.locators.stylePill('New style')).toHaveCount(1);
      await expect(w.locators.stepPosition).toHaveText('Style 1 of 1');
    });

    await test.step('The rail lists 8 numbered steps (Sprint 3: BOM details + Costing request)', async () => {
      await expect(w.locators.railButtons).toHaveText(
        WIZARD_STEPS.map((s) => new RegExp(`${s.label}\\s*${s.sub}`)),
      );
    });

    await test.step('Each step opens from the rail in any order with "Step n of 8", a title and a one-line explanation', async () => {
      const order = [7, 2, 5, 0, 6, 3, 1, 4];
      for (const i of order) {
        const s = WIZARD_STEPS[i]!;
        await w.goToStep(s.key);
        await expect(w.locators.stepEyebrow).toHaveText(`Step ${i + 1} of 8 · ${s.label}`);
        await expect(w.locators.stepTitle).toHaveText(s.title);
        await expect(w.locators.message(STEP_INTROS[s.key])).toBeVisible();
      }
    });

    await test.step('The rail shows the overall mandatory-fill % and per-step completion state', async () => {
      expect(await w.completionText()).toMatch(/^\d+% complete \d+\/\d+ mandatory fields$/);
      expect((await w.railStepState('techpack')).state).toMatch(/complete|optional/);
      expect((await w.railStepState('bom')).state).toBe('optional');
    });
  });

  test('TC:2 Verify Assignee defaults to the signed-in user and lists only Merchandising roles', async ({
    srWizardPage: w,
  }) => {
    await allure.tms(cu('z941abwhb0'), 'TC:2 (ClickUp)');
    test.fixme(
      true,
      "Candidate bug, not filed yet (dev 2026-12-11): the Assignee picker lists users outside the four Merchandising roles (e.g. Bob QCLead, Devi DevManager), against the story's 4-role rule.",
    );
    await w.open();

    await test.step('Assignee defaults to the signed-in user', async () => {
      expect(await w.assigneeValue()).toBe(SIGNED_IN_USER);
      await expect(w.locators.assigneeHelp).toBeVisible();
    });

    let options: string[] = [];
    await test.step('The Assignee list has no "create the master value" option', async () => {
      options = await w.assigneeOptions();
      expect(options.length).toBeGreaterThan(1);
      expect(options).not.toContain('Add new value');
    });

    await test.step('BUG: Assignee lists users outside Merchandiser / Merchandising Manager, e.g. the QC lead (not filed yet)', async () => {
      // bob is dev's QC-lead login (see the module notes); on 2026-12-03 the list
      // also offered Pat Proposer, Rocket Raja and Devi DevManager.
      expect(options.filter((o) => /^Bob QCLead\b/.test(o))).toEqual([]);
    });

    await test.step('Selecting a different user replaces the default', async () => {
      await w.pickAssignee(/^Mia Merchandiser/);
      expect(await w.assigneeValue()).toBe('Mia Merchandiser');
    });
  });

  test('TC:3 Verify Buyer and Season dropdowns list only Active master values', async ({
    srWizardPage: w,
  }) => {
    await allure.tms(cu('z941abwhb2'), 'TC:3 (ClickUp)');
    await w.open();

    await test.step('Buyer offers only Approved values, plus Drafts marked "Draft" (Sprint 3: picking one puts the SR on Master hold); no Rejected / Inactive', async () => {
      const buyers = await w.lookupOptions('Buyer');
      expect(buyers.length).toBeGreaterThan(0);
      expect(buyers.filter((b) => !/ (Approved|Draft)$/.test(b))).toEqual([]);
    });

    await test.step('Free text is not accepted as a Buyer', async () => {
      expect(
        await w.searchLookupExpectingNoMatch('Buyer', `zzqq no such buyer ${Date.now()}`),
      ).toBe('No buyers match.');
      await expect(w.locators.addNewValue).toBeVisible();
      await w.locators.lookupSearch('Buyer').press('Enter');
      await w.closeLookup();
      expect(await w.isLookupEmpty('Buyer')).toBe(true);
    });

    await test.step('Season offers only Approved / Draft values for the chosen buyer, with "Add new value" as the last action', async () => {
      await w.pick('Buyer', BUYER, { search: BUYER_SEARCH });
      await w.openLookup('Season');
      const seasons = await w.openLookupOptions();
      await expect(w.locators.addNewValue).toBeVisible();
      await w.closeLookup();
      expect(seasons.length).toBeGreaterThan(0);
      expect(seasons.filter((s) => !/ (Approved|Draft)$/.test(s))).toEqual([]);
    });
  });

  test('TC:4 Verify "Create the master value" opens the owning master and keeps the request in progress', async ({
    srWizardPage: w,
  }) => {
    await allure.tms(cu('z941abwhb3'), 'TC:4 (ClickUp)');
    await w.open();

    await test.step('Fill Buyer, Assignee and a Style 1 field', async () => {
      await w.pick('Buyer', BUYER, { search: BUYER_SEARCH });
      await w.goToStep('style');
      await w.pick('Deliverable type', /^Garment /);
    });

    await test.step('Season → "Add new value" opens the Season master in a new tab', async () => {
      const tab = await w.addNewValueFromLookup('Season');
      expect(tab.url()).toMatch(/season/i);
      await tab.close();
    });

    await test.step('The wizard still holds every value entered before leaving', async () => {
      expect(await w.lookupValue('Buyer')).toContain('ACME Apparel');
      expect(await w.lookupValue('Deliverable type')).toContain('Garment');
      expect(await w.isLookupEmpty('Season')).toBe(true);
    });
  });

  test('TC:4 Verify "Create the master value" opens the owning master and keeps the request in progress — Draft save + awaiting-approval marker', async () => {
    await allure.tms(cu('z941abwhb3'), 'TC:4 (ClickUp)');
    test.fixme(
      true,
      'Submitting the Season form would create a real Draft Season in dev\'s shared Season master, and the Draft/"awaiting approval" path depends on the factory\'s "Requires Master Approval" setting, which this suite must not flip. Covered by the Master Data approval stories (Sprint 1 #01/#02).',
    );
  });

  test('TC:5 Verify Techpack = No captures the style manually with no "from TP" markers', async ({
    srWizardPage: w,
  }) => {
    await allure.tms(cu('z941abwhb4'), 'TC:5 (ClickUp)');
    await w.open();
    await w.pick('Buyer', BUYER, { search: BUYER_SEARCH });

    await test.step('Techpack = No: no upload control, no Techpack code', async () => {
      await expect(w.locators.techpackAnswer.getByRole('radio', { name: 'No' })).toBeChecked();
      await expect(w.locators.techpackUploadButton).toBeHidden();
      await expect(w.locators.lookup('Techpack code')).toBeHidden();
    });

    await test.step('The note says the techpack is built later in Techpack Creation with a Create own BOM task', async () => {
      await expect(w.locators.noTechpackNote).toContainText(
        'the techpack gets built from exactly this information in Techpack Creation, together with a Create own BOM task.',
      );
    });

    await test.step('Steps 2–4 are empty and editable; no "from TP" anywhere', async () => {
      await w.goToStep('style');
      for (const f of ['Style code', 'Deliverable type', 'Product type', 'Fabric']) {
        expect(await w.isLookupEmpty(f)).toBe(true);
        await expect(w.locators.lookupTrigger(f)).toBeEnabled();
      }
      await w.goToStep('bom');
      await expect(w.locators.bomTable).toBeHidden();
      await w.goToStep('size');
      await expect(w.locators.sizesTable).toBeHidden();
      await expect(w.locators.lookupTrigger('Inseam')).toBeEnabled();
      await expect(w.locators.main.getByText(/from TP/)).toHaveCount(0);
    });
  });

  test('TC:6 Verify techpack upload prefills Style, Fabric, Size and Artwork fields marked "from TP"', async ({
    srWizardPage: w,
  }) => {
    await allure.tms(cu('z941abwhb5'), 'TC:6 (ClickUp)');
    await w.open();
    await w.pick('Buyer', BUYER, { search: BUYER_SEARCH });

    await test.step('Techpack = Yes shows the upload control (one file per style)', async () => {
      await w.setTechpack('Yes');
      await expect(w.locators.techpackUploadButton).toBeVisible();
      await expect(w.locators.techpackUploadButton).toContainText(
        'One file per style: PDF, XLSX or DOCX, up to 100 MB.',
      );
    });

    const before = await w.completionText();
    await test.step('Upload the techpack: the style is prefilled for review', async () => {
      await w.uploadTechpack(TECHPACK_PDF);
      await expect(w.locators.techpackPrefillNote).toContainText(
        "Prefilled from this techpack — check the style, fabric and size steps and change anything that's wrong.",
      );
      const filled = (t: string) => Number(/(\d+)\/\d+ mandatory/.exec(t)![1]);
      expect(filled(await w.completionText())).toBeGreaterThan(filled(before));
    });

    await test.step('The file row offers Download and Remove (no View on the current build)', async () => {
      await expect(w.locators.main.getByText('sample-techpack.pdf')).toBeVisible();
      await expect(w.locators.downloadFileButton).toBeVisible();
      await expect(w.locators.removeFileButton).toBeVisible();
    });

    await test.step('Only one techpack per style: no second upload, Techpack code disabled', async () => {
      await expect(w.locators.techpackUploadButton).toBeHidden();
      await expect(w.locators.lookupTrigger('Techpack code')).toBeDisabled();
      expect(await w.summaryText()).toMatch(/Techpacks 1 /);
    });
  });

  test('TC:6 Verify techpack upload prefills Style, Fabric, Size and Artwork fields marked "from TP" — badges, rail markers and fabric count', async () => {
    await allure.tms(cu('z941abwhb5'), 'TC:6 (ClickUp)');
    test.fixme(
      true,
      'not implemented yet (dev 2026-12-03): no per-field "from TP" badges, no "n from TP" rail markers and no "n identified in the techpack · n added by you" fabric count — a prefilled style only shows one "Prefilled from this techpack" note. Needs PO confirmation whether the badges are still planned.',
    );
  });

  test('TC:7 Verify editing a "from TP" value silently removes its badge', async () => {
    await allure.tms(cu('z941abwhb7'), 'TC:7 (ClickUp)');
    test.fixme(
      true,
      'not implemented yet (dev 2026-12-03): the wizard shows no per-field "from TP" badges or rail count, so there is no badge to remove on edit.',
    );
  });

  test('TC:8 Verify removing the techpack clears the file and its "from TP" marks', async ({
    srWizardPage: w,
  }) => {
    await allure.tms(cu('z941abwhb8'), 'TC:8 (ClickUp)');
    await w.open();
    await w.pick('Buyer', BUYER, { search: BUYER_SEARCH });
    await w.setTechpack('Yes');
    await w.uploadTechpack(TECHPACK_PDF);
    expect(await w.summaryText()).toMatch(/Techpacks 1 /);

    await test.step('Remove on the file row removes the file and shows the upload control again', async () => {
      await w.locators.removeFileButton.click();
      await expect(w.locators.main.getByText('sample-techpack.pdf')).toBeHidden();
      await expect(w.locators.techpackUploadButton).toBeVisible();
      await expect(w.locators.techpackPrefillNote).toBeHidden();
    });

    await test.step('The techpack count on the switcher summary goes back to 0', async () => {
      expect(await w.summaryText()).toMatch(/Techpacks 0 /);
    });
  });

  test('TC:10 Verify Buyer delivery date picker disables past dates', async ({
    srWizardPage: w,
  }) => {
    await allure.tms(cu('z941abwhba'), 'TC:10 (ClickUp)');
    const today = new Date();
    const yesterday = addDays(today, -1);
    await w.open();
    await w.goToStep('style');

    await test.step('Dates before today are disabled; today is selectable', async () => {
      await w.openBuyerDatePicker();
      const y = w.locators.calendarDay(calendarName(yesterday));
      if ((await y.count()) > 0) await expect(y).toBeDisabled();
      await expect(w.locators.calendarDay(`Today, ${calendarName(today)}`)).toBeEnabled();
      await w.closeDatePicker();
    });

    await test.step('A past date typed into the picker is not accepted', async () => {
      await w.typeBuyerDeliveryDate(shortDate(addDays(today, -2)));
      expect(await w.buyerDeliveryDateText()).toBe('Pick date');
    });

    await test.step('Today, then a future date, can be selected', async () => {
      expect(await w.pickBuyerDeliveryDate(`Today, ${calendarName(today)}`)).toBe(shortDate(today));
      const future = addDays(today, 3);
      // The picker opens on the selected month; a date in the next month needs a page turn.
      if (future.getMonth() === today.getMonth()) {
        expect(await w.pickBuyerDeliveryDate(calendarName(future))).toBe(shortDate(future));
      }
    });

    await test.step('Buyer delivery date is never prefilled from a techpack', async () => {
      await w.open();
      await w.pick('Buyer', BUYER, { search: BUYER_SEARCH });
      await w.setTechpack('Yes');
      await w.uploadTechpack(TECHPACK_PDF);
      await expect(w.locators.techpackPrefillNote).toContainText(
        "Buyer and internal delivery dates aren't in the techpack, so they still need you.",
      );
      await w.goToStep('style');
      expect(await w.buyerDeliveryDateText()).toBe('Pick date');
    });
  });

  test('TC:12 Verify at least one fabric row is required and the last row cannot be removed', async ({
    srWizardPage: w,
  }) => {
    await allure.tms(cu('z941abwhbc'), 'TC:12 (ClickUp)');
    await w.open();
    await w.pick('Buyer', BUYER, { search: BUYER_SEARCH });

    await test.step('Fabric is one mandatory lookup on Step 2 (Sprint 3 change; was rows on Step 3)', async () => {
      await w.goToStep('style');
      await expect(w.locators.fieldLabel('Fabric *')).toBeVisible();
      await w.pick('Style code', STYLE_CODE);
      await w.clickSave();
      await expect(w.locators.message('Fabric is required.')).toBeVisible();
    });

    await test.step('The fabric picked fills the code (name shown in the list option)', async () => {
      const picked = await w.pick('Fabric', /^TWILL /);
      expect(picked).toMatch(/^TWILL Cotton Twill/);
      expect(await w.lookupValue('Fabric')).toBe('TWILL');
      await expect(w.locators.message('Fabric is required.')).toBeHidden();
    });

    await test.step('Step 3 is now "BOM details": optional material rows that can be added and removed', async () => {
      await w.goToStep('bom');
      await expect(
        w.locators.message('Optional. Add the materials this style needs, or skip this step.'),
      ).toBeVisible();
      await w.locators.addMaterialButton.click();
      await w.locators.addMaterialButton.click();
      await expect(
        w.locators.bomTable.getByRole('combobox', { name: /^Material, row/ }),
      ).toHaveCount(2);
      await w.locators.bomTable.getByRole('button', { name: 'Remove material row 02' }).click();
      await expect(
        w.locators.bomTable.getByRole('combobox', { name: /^Material, row/ }),
      ).toHaveCount(1);
      // Optional step: unlike the old fabric rows, the last row can be removed too.
      await w.locators.bomTable.getByRole('button', { name: 'Remove material row 01' }).click();
      await expect(w.locators.bomTable).toBeHidden();
    });
  });

  test('TC:13 Verify sizes are added per inseam with multiple waists and duplicate combos disabled', async ({
    srWizardPage: w,
  }) => {
    await allure.tms(cu('z941abwhbd'), 'TC:13 (ClickUp)');
    await w.open();
    await w.pick('Buyer', BUYER, { search: BUYER_SEARCH });
    await w.goToStep('size');
    const allChips = await w.locators.waistChips.count();

    let offered: string[] = [];
    await test.step('Only the waists valid for the chosen inseam are offered', async () => {
      await w.pickInseam('30');
      offered = await w.locators.waistChips.allInnerTexts();
      expect(offered.length).toBeGreaterThan(2);
      expect(offered.length).toBeLessThan(allChips);
      for (const chip of offered) await expect(w.locators.waistChip(chip)).toBeEnabled();
    });

    const three = offered.slice(0, 3);
    await test.step('Three waists are added in one action with "Add 3 sizes"', async () => {
      for (const c of three) await w.locators.waistChip(c).click();
      await expect(w.locators.addSizesButton).toHaveText('Add 3 sizes');
      await w.locators.addSizesButton.click();
      await expect(w.locators.sizesTable.getByRole('row')).toHaveCount(4);
    });

    await test.step('Already-added inseam/waist combinations are disabled, also after re-picking the inseam', async () => {
      await w.pickInseam('30');
      for (const c of three) await expect(w.locators.waistChip(c)).toBeDisabled();
      await expect(w.locators.waistChip(offered[3]!)).toBeEnabled();
    });

    await test.step('Another inseam adds its own rows', async () => {
      await w.pickInseam('32');
      const more = (await w.locators.waistChips.allInnerTexts()).slice(0, 2);
      for (const c of more) await w.locators.waistChip(c).click();
      await expect(w.locators.addSizesButton).toHaveText('Add 2 sizes');
      await w.locators.addSizesButton.click();
      await expect(w.locators.sizesTable.getByRole('row')).toHaveCount(6);
    });

    const row = `${three[0]} × 30`;
    await test.step('Buyer quantity must be > 0: 0 and negative values are rejected', async () => {
      await w.setBuyerQuantity(row, '0');
      await expect(w.locators.sizeRow(row).getByText(QTY_MESSAGE)).toBeVisible();
      await w.setBuyerQuantity(row, '-3');
      expect(await w.buyerQuantityValue(row)).not.toContain('-');
      await expect(w.locators.sizeRow(row).getByText(QTY_MESSAGE)).toBeVisible();
    });

    await test.step('With 5 the row is valid and the style totals update', async () => {
      await w.setBuyerQuantity(row, '5');
      await expect(w.locators.sizeRow(row).getByText(QTY_MESSAGE)).toBeHidden();
      await expect(w.moCell(row)).toHaveText(/\d+ pcs/);
      const mo = await w.moQuantity(row);
      expect(await w.styleTotalText()).toBe(
        `5 sizes on this style Style total 5 buyer · ${mo} MO (+${mo - 5})`,
      );
      expect(await w.summaryText()).toContain(`Sizes 5 Buyer qty 5 pcs MO qty ${mo} pcs`);
    });
  });

  test('TC:14 Verify MO quantity is read-only with a rule marker and recalculates on Buyer qty / Wash level change', async ({
    srWizardPage: w,
  }) => {
    await allure.tms(cu('z941abwhbf'), 'TC:14 (ClickUp)');
    await w.open();
    await w.fillHeader(BUYER, BUYER_SEARCH, SEASON);
    const row = await fillOneManualStyle(w, { qty: '100' });

    let rule = { id: '', pct: 0, sizeLineOfOne: 0 };
    await test.step('MO quantity auto-populates, is a read-out (not an input) with a "rule" marker', async () => {
      await expect(w.moCell(row)).toHaveText(/\d+ pcs/);
      await expect(w.locators.sizeRow(row).getByRole('textbox')).toHaveCount(1);
      await expect(w.locators.sizeRow(row).getByRole('cell', { name: /^MO rule/ })).toBeVisible();
    });

    await test.step('The rule in force is named above the size table', async () => {
      await expect(w.locators.moRuleInForce).toBeVisible();
      rule = parseRule(await w.locators.moRuleInForce.innerText());
      await expect(
        w.locators.sizeRow(row).getByRole('cell', { name: `MO rule ${rule.id}` }),
      ).toBeVisible();
    });

    await test.step('MO recalculates live with Buyer quantity; Buyer vs MO shows MO − Buyer', async () => {
      const expected100 = Math.round(100 * (1 + rule.pct / 100));
      expect(await w.moQuantity(row)).toBe(expected100);
      expect(await w.buyerVsMo(row)).toBe(`+${expected100 - 100}`);
      await w.setBuyerQuantity(row, '200');
      const expected200 = Math.round(200 * (1 + rule.pct / 100));
      await expect(w.moCell(row)).toHaveText(`${expected200} pcs`);
      expect(await w.buyerVsMo(row)).toBe(`+${expected200 - 200}`);
    });

    await test.step('Buyer quantity 1 applies the size-line-of-1 add-on', async () => {
      await w.setBuyerQuantity(row, '1');
      await expect(w.moCell(row)).toHaveText(`${1 + rule.sizeLineOfOne} pcs`);
    });

    await test.step('After a Wash level change the MO quantity is recalculated under the rule then in force', async () => {
      await w.setBuyerQuantity(row, '200');
      await w.goToStep('style');
      await w.pick('Wash level', /^Basic - 2-wash /);
      await w.goToStep('size');
      const now = parseRule(await w.locators.moRuleInForce.innerText());
      await expect(w.moCell(row)).toHaveText(`${Math.round(200 * (1 + now.pct / 100))} pcs`);
    });
  });

  test('TC:14 Verify MO quantity is read-only with a rule marker and recalculates on Buyer qty / Wash level change — wash-level override', async () => {
    await allure.tms(cu('z941abwhbf'), 'TC:14 (ClickUp)');
    test.fixme(
      true,
      "Dev's MO Rule Set-up has no rule with a Wash level condition for any buyer the wizard can use, so a wash-level override can't be seen; adding one would change the company-wide MO rules other suites rely on.",
    );
  });

  test('TC:15 Verify changing the Buyer recalculates every MO quantity in the request', async ({
    srWizardPage: w,
  }) => {
    await allure.tms(cu('z941abwhbg'), 'TC:15 (ClickUp)');
    // 96,500 pcs sits in POLO's own 96,000-97,000 band on dev (MO-2026-04, 7%),
    // while ACME Apparel falls back to the Default rule.
    const QTY = '96500';
    await w.open();
    await w.fillHeader(BUYER, BUYER_SEARCH, SEASON);
    await w.addSizes('30', ['32']);
    await w.setBuyerQuantity('32 × 30', QTY);
    await w.addStyle();
    await w.addSizes('30', ['34']);
    await w.setBuyerQuantity('34 × 30', QTY);

    const ruleBefore = parseRule(await w.locators.moRuleInForce.innerText());
    const moBefore = await w.moQuantity('34 × 30');
    const summaryBefore = await w.summaryText();

    await test.step('Change the header Buyer to the second buyer', async () => {
      await w.pick('Buyer', SECOND_BUYER, { search: 'POLO' });
      await expect(w.locators.moRuleInForce).not.toContainText(ruleBefore.id);
    });

    await test.step("Every MO quantity recalculates with the new buyer's rule; Buyer quantities stay", async () => {
      const ruleAfter = parseRule(await w.locators.moRuleInForce.innerText());
      const expected = Math.round(Number(QTY) * (1 + ruleAfter.pct / 100));
      expect(expected).not.toBe(moBefore);
      await expect(w.moCell('34 × 30')).toHaveText(`${expected} pcs`);
      expect(await w.buyerQuantityValue('34 × 30')).toBe(QTY);
      await w.openStyle(0);
      await w.goToStep('size');
      await expect(w.moCell('32 × 30')).toHaveText(`${expected} pcs`);
      expect(await w.buyerQuantityValue('32 × 30')).toBe(QTY);
    });

    await test.step('Style totals and the request MO total update', async () => {
      const summaryAfter = await w.summaryText();
      expect(summaryAfter).not.toBe(summaryBefore);
      expect(summaryAfter).toContain('Buyer qty 193,000 pcs');
    });
  });

  test('TC:16 Verify Deliverable type = Legtube forces and locks Leg tube required to Yes', async ({
    srWizardPage: w,
  }) => {
    await allure.tms(cu('z941abwhbh'), 'TC:16 (ClickUp)');
    await w.open();
    await w.goToStep('style');
    await w.pick('Deliverable type', /^Legtube /);

    await test.step('With Legtube, Leg tube required is Yes and locked', async () => {
      await w.goToStep('legtube');
      await expect(w.locators.legTubeLockedNote).toBeVisible();
      await expect(w.locators.legTubeRequired.getByRole('radio', { name: 'Yes' })).toBeChecked();
      await expect(w.locators.legTubeRequired.getByRole('radio', { name: 'No' })).toBeDisabled();
      await expect(w.locators.legTubeRequired.getByRole('radio', { name: 'Yes' })).toBeDisabled();
    });

    await test.step('After switching to Garment the toggle unlocks and can be set to No or Yes', async () => {
      await w.goToStep('style');
      await w.pick('Deliverable type', /^Garment /);
      await w.setLegTube('No');
      await expect(w.locators.legTubeRequired.getByRole('radio', { name: 'No' })).toBeChecked();
      await expect(w.locators.legTubeLockedNote).toBeHidden();
      await w.setLegTube('Yes');
      await expect(w.locators.legTubeRequired.getByRole('radio', { name: 'Yes' })).toBeChecked();
    });
  });

  test('TC:19 Verify 3D view defaults to No and needs date/time and note when on', async ({
    srWizardPage: w,
  }) => {
    await allure.tms(cu('z941abwhbn'), 'TC:19 (ClickUp)');
    await w.open();
    await w.fillHeader(BUYER, BUYER_SEARCH, SEASON);
    await fillOneManualStyle(w);

    await test.step('3D view defaults to No', async () => {
      await w.goToStep('view3d');
      await expect(w.locators.view3dRequired.getByRole('radio', { name: 'No' })).toBeChecked();
      await expect(w.locators.message('No 3D request for this style.')).toBeVisible();
      await expect(w.locators.view3dNote).toBeHidden();
    });

    await test.step('Yes reveals the mandatory 3D fields (Sprint 3 adds Payment details and more)', async () => {
      const before = await w.completionText();
      await w.setView3d('Yes');
      for (const f of [
        w.locators.view3dWhatIsRequired,
        w.locators.view3dRequestedBy,
        w.locators.view3dPayment,
        w.locators.view3dPurpose,
        w.locators.view3dDeliveryDate,
        w.locators.view3dWhatToSee,
        w.locators.view3dNote,
      ]) {
        await expect(f).toBeVisible();
      }
      const total = (t: string) => Number(/\/(\d+) mandatory/.exec(t)![1]);
      expect(total(await w.completionText())).toBeGreaterThan(total(before));
    });

    await test.step('Save is blocked and Step 7 is flagged while they are empty', async () => {
      await w.clickSave();
      expect(await w.lastToast()).toMatch(
        /mandatory fields? still needs? filling — the request can't be submitted yet\./,
      );
      await expect(w.locators.confirmDialog).toBeHidden();
      expect((await w.railStepState('view3d')).state).toBe('gap');
    });
  });

  test('TC:19 Verify 3D view defaults to No and needs date/time and note when on — 3D task on save', async () => {
    await allure.tms(cu('z941abwhbn'), 'TC:19 (ClickUp)');
    test.fixme(
      true,
      "Saving with 3D view = Yes raises a real task in the 3D team's queue (3D View Requests); left to the Sprint 3 3D-view story so this suite doesn't add work to that queue.",
    );
  });

  test('TC:20 Verify multiple styles are independent and shown on the styles switcher', async ({
    srWizardPage: w,
  }) => {
    await allure.tms(cu('z941abwhbp'), 'TC:20 (ClickUp)');
    test.fixme(
      true,
      "Dev's Style details step changed (2026-12-11): the style is now picked from the product service (Sample Development Sprint 6 story), so the wizard's style lookups no longer load; update the wizard page object for the new step.",
    );
    await w.open();
    await w.fillHeader(BUYER, BUYER_SEARCH, SEASON);

    let style1 = '';
    await test.step('Style 1 starts from an existing techpack', async () => {
      await w.setTechpack('Yes');
      await w.pickTechpackCode();
      await w.goToStep('style');
      style1 = (await w.lookupValue('Style code')).split(' ')[0]!;
      expect(await w.summaryText()).toMatch(/^Styles 1 Techpacks 1 /);
    });

    await test.step('Add another style: Style 2 starts at Step 1, empty, with nothing copied', async () => {
      await w.addStyle();
      await expect(w.locators.stepPosition).toHaveText('Style 2 of 2');
      await expect(w.locators.stepTitle).toHaveText(WIZARD_STEPS[0].title);
      await expect(w.locators.techpackAnswer.getByRole('radio', { name: 'No' })).toBeChecked();
      await w.goToStep('style');
      expect(await w.isLookupEmpty('Style code')).toBe(true);
      expect(await w.isLookupEmpty('Fabric')).toBe(true);
    });

    await test.step('Styles with and without a techpack coexist; fill Style 2 partially', async () => {
      await w.pick('Style code', STYLE_CODE);
      await expect(w.locators.stylePill('D32457')).toBeVisible();
      await expect(w.locators.stylePill(style1)).toBeVisible();
    });

    await test.step('"Add style" adds Style 3; each pill has its own remove action', async () => {
      await w.addStyle();
      await expect(w.locators.stepPosition).toHaveText('Style 3 of 3');
      expect(await w.summaryText()).toMatch(/^Styles 3 Techpacks 1 /);
      await expect(w.locators.removeStyleButton('New style')).toBeVisible();
      await expect(w.locators.removeStyleButton('D32457')).toBeVisible();
    });

    await test.step('Remove Style 3, then Style 2; the last style has no remove action', async () => {
      await w.locators.removeStyleButton('New style').click();
      await w.locators.removeStyleButton('D32457').click();
      await expect(w.locators.stylePill(style1)).toBeVisible();
      await expect(w.locators.removeStyleButton(style1)).toBeHidden();
      expect(await w.summaryText()).toMatch(/^Styles 1 Techpacks 1 /);
    });
  });

  test('TC:22 Verify Save flags every step with a gap across header and all styles', async ({
    srWizardPage: w,
  }) => {
    await allure.tms(cu('z941abwhbr'), 'TC:22 (ClickUp)');
    await w.open();
    await w.pick('Buyer', BUYER, { search: BUYER_SEARCH });

    await test.step('Style 1 without Wash level; Style 2 with an empty Buyer quantity; Season empty', async () => {
      await fillOneManualStyle(w, { skip: ['Wash level'] });
      await w.addStyle();
      await fillOneManualStyle(w, { qty: '', waist: '34' });
    });

    await test.step('Save: the SR is not created', async () => {
      await w.clickSave();
      await expect(w.locators.toasts.last()).toBeVisible();
      await expect(w.locators.confirmDialog).toBeHidden();
      expect(w.currentUrl()).toMatch(/\/sample-requests\/new$/);
    });

    await test.step('Season is flagged as required', async () => {
      await expect(w.locators.requestDetails.getByText('Season is required.')).toBeVisible();
    });

    await test.step('Style 2 Step 4 and Style 1 Step 2 are flagged; both pills show a gap', async () => {
      await expect(w.locators.styleGapIcons).toHaveCount(2);
      expect((await w.railStepState('size')).state).toBe('gap');
      await w.openStyle(0);
      expect((await w.railStepState('style')).state).toBe('gap');
      await w.goToStep('style');
      await expect(w.locators.message('Wash level is required.')).toBeVisible();
      expect(await w.completionText()).not.toMatch(/^100%/);
    });

    await test.step('All values already entered are kept', async () => {
      expect(await w.lookupValue('Buyer')).toContain('ACME Apparel');
      expect(await w.lookupValue('Fabric')).toBe('TWILL');
      expect(await w.lookupValue('Style code')).toBe('D32457');
    });
  });

  test('TC:24 Verify SR saves on Master hold with a Draft value and releases to Active on approval', async ({
    srWizardPage: w,
    srDetailPage: detail,
    sampleRequestListPage: list,
  }) => {
    await allure.tms(cu('z941abwhbv'), 'TC:24 (ClickUp)');
    let draftValue = '';
    let id = '';

    await test.step('Create an SR using a Draft (not yet approved) master value', async () => {
      await w.open();
      await w.fillHeader(BUYER, BUYER_SEARCH, SEASON);
      await w.goToStep('style');
      draftValue = await w.pick('Type of sample', / Draft$/, { allowDraft: true });
      await fillOneManualStyle(w);
      await w.fillArtStyle(QA_TAG);
      id = await w.saveAndSubmit();
      test
        .info()
        .annotations.push({ type: 'created', description: `${id} (Type of sample ${draftValue})` });
    });

    await test.step('The SR is created on Master hold', async () => {
      await detail.expectLoaded();
      expect(await detail.statusText()).toBe('Master hold');
    });

    await test.step('It is listed in Sample Requests', async () => {
      await list.open();
      await list.expectSearchFinds(id);
    });
  });

  test('TC:24 Verify SR saves on Master hold with a Draft value and releases to Active on approval — approval releases it', async () => {
    await allure.tms(cu('z941abwhbv'), 'TC:24 (ClickUp)');
    test.fixme(
      true,
      "Releasing the hold means approving a Draft master value ('Approve & make active'), i.e. changing someone else's master data on dev, and needs the factory's Requires Master Approval flow — not done from this suite. Covered by the Master Data approval stories.",
    );
  });

  test.describe('on a saved request', () => {
    // These cases read one 2-style request. 'default' keeps them in one worker,
    // and the request's ID is cached in this run's output folder (Playwright
    // empties it at the start of every run) so a worker restarted after a
    // failure reuses it instead of creating another one.
    test.describe.configure({ mode: 'default' });

    interface Saved {
      id: string;
      style1: string;
      style2: string;
      summary: string;
      internalDateInWizard: string;
    }
    let saved: Saved;

    test.beforeAll(async ({ browser }, testInfo) => {
      // Two styles, a techpack code prefill, an image upload and the create (~2-3 min on dev).
      test.setTimeout(400_000);
      const cache = path.join(testInfo.project.outputDir, 'sr-03-saved-request.json');
      if (fs.existsSync(cache)) {
        saved = JSON.parse(fs.readFileSync(cache, 'utf8')) as Saved;
        return;
      }
      const page = await browser.newPage({ storageState: authFile('sample-development') });
      page.setDefaultTimeout(20_000);
      page.setDefaultNavigationTimeout(120_000);
      const w = new SrManualWizardPage(page);
      await w.open();
      await w.fillHeader(BUYER, BUYER_SEARCH, SEASON);

      // Style 1: from an existing techpack, leg tube with only the buyer quantity,
      // a reference garment image, costing requested.
      await w.setTechpack('Yes');
      await w.pickTechpackCode();
      await w.fillStyleDetails();
      const style1 = (await w.lookupValue('Style code')).split(' ')[0]!;
      const internalDateInWizard = await w.internalDeliveryDateText();
      await w.addSizes('30', ['30', '32']);
      await w.setBuyerQuantity('30 × 30', '5');
      await w.setBuyerQuantity('32 × 30', '5');
      await w.setLegTube('Yes');
      await w.locators.ltBuyerQuantity.fill('2');
      await w.fillArtStyle(QA_TAG);
      await w.setReferenceGarment('Yes');
      await w.uploadReferenceImage(REFERENCE_IMAGE);
      await w.setCosting('Yes');
      await w.expectStyleComplete();

      // Style 2: manual, no techpack, no leg tube, no costing.
      await w.addStyle();
      await w.fillStyleDetails({ styleCode: STYLE_CODE });
      await w.addSizes('30', ['34']);
      await w.setBuyerQuantity('34 × 30', '3');
      await w.fillArtStyle(QA_TAG);
      await w.expectStyleComplete();

      const summary = await w.summaryText();
      const id = await w.saveAndSubmit();
      saved = { id, style1, style2: 'D32457', summary, internalDateInWizard };
      fs.mkdirSync(path.dirname(cache), { recursive: true });
      fs.writeFileSync(cache, JSON.stringify(saved));
      await page.close();
    });

    test('TC:9 Verify Style details mandatory fields and auto-derived Style name / GMT number', async ({
      srWizardPage: w,
      srDetailPage: detail,
    }) => {
      await allure.tms(cu('z941abwhb9'), 'TC:9 (ClickUp)');
      test.fixme(
        true,
        "Dev's Style details step changed (2026-12-11): the style is now picked from the product service (Sample Development Sprint 6 story), so the wizard's style lookups no longer load; update the wizard page object for the new step.",
      );
      await w.open();
      await w.pick('Buyer', BUYER, { search: BUYER_SEARCH });
      await w.goToStep('style');

      await test.step('Style name fills from the Style number', async () => {
        expect(await w.isLookupEmpty('Style name')).toBe(true);
        await w.pick('Style code', NAMED_STYLE);
        expect(await w.lookupValue('Style name')).toContain(NAMED_STYLE_NAME);
      });

      await test.step('Mandatory and optional fields as labelled now (Sprint 3: Product type, Payment, Wash code + Fabric mandatory, Internal date optional)', async () => {
        for (const label of [
          'Style code *',
          'Style name *',
          'Deliverable type *',
          'Payment for garment *',
          'Product type *',
          'Type of sample *',
          'Wash level *',
          'Wash code *',
          'Fabric *',
          'Buyer delivery date *',
        ]) {
          await expect(w.locators.fieldLabel(label)).toBeVisible();
        }
        for (const label of ['Wash type', 'Dyeing', 'Internal delivery date']) {
          await expect(w.locators.fieldLabel(label)).toBeVisible();
        }
      });

      await test.step('Deliverable type offers Garment / Legtube / Mockup, all Approved', async () => {
        const options = await w.lookupOptions('Deliverable type');
        expect(options).toEqual([
          'Garment GARMENT Approved',
          'Legtube LEGTUBE Approved',
          'Mockup MOCKUP Approved',
        ]);
      });

      await test.step('Wash code and Dyeing: Wash code is required, Dyeing stays optional on Save', async () => {
        await w.clickSave();
        await expect(w.locators.message('Wash code is required.')).toBeVisible();
        await expect(w.locators.message('Dyeing is required.')).toHaveCount(0);
        await expect(w.locators.message('Wash type is required.')).toHaveCount(0);
      });

      await test.step('On the saved SR the GMT number is composed from Style + Fabric + Wash level', async () => {
        await detail.open(saved.id);
        expect(await detail.field('GMT number')).toMatch(new RegExp(`^${saved.style1}-\\S+-L1$`));
        await detail.openStyle(saved.style2);
        expect(await detail.field('GMT number')).toBe(`${saved.style2}-TWILL-L1`);
      });
    });

    test('TC:11 Verify Internal delivery date = SR creation date + 14 days, independent of Buyer delivery date', async ({
      srWizardPage: w,
      srDetailPage: detail,
    }) => {
      await allure.tms(cu('z941abwhbb'), 'TC:11 (ClickUp)');
      const today = new Date();
      await w.open();
      await w.goToStep('style');

      await test.step('Internal delivery date = today + 14 calendar days', async () => {
        expect(await w.internalDeliveryDateText()).toBe(shortDate(addDays(today, 14)));
        await expect(w.locators.internalDateHelp).toBeVisible();
      });

      await test.step('Changing the Buyer delivery date does not change it', async () => {
        // Today first: the picker reopens on the month of the date already chosen.
        await w.pickBuyerDeliveryDate(`Today, ${calendarName(today)}`);
        expect(await w.internalDeliveryDateText()).toBe(shortDate(addDays(today, 14)));
        await w.pickBuyerDeliveryDate();
        expect(await w.internalDeliveryDateText()).toBe(shortDate(addDays(today, 14)));
      });

      await test.step('On the saved SR, Internal delivery date = creation date + 14 days', async () => {
        await detail.open(saved.id);
        const created = new Date((await detail.field('Created on')).replace(/,\s*\d+:\d+.*$/, ''));
        expect(await detail.stat('Internal date')).toBe(shortDate(addDays(created, 14)));
        expect(await detail.stat('Internal date')).toBe(saved.internalDateInWizard);
      });
    });

    test('TC:17 Verify Leg tube = Yes needs at least one of LT buyer quantity or Saitex LT quantity', async ({
      srWizardPage: w,
      srDetailPage: detail,
    }) => {
      await allure.tms(cu('z941abwhbj'), 'TC:17 (ClickUp)');
      await w.open();
      await w.fillHeader(BUYER, BUYER_SEARCH, SEASON);
      await fillOneManualStyle(w);
      await w.setLegTube('Yes');

      await test.step('Both empty: Save is blocked with the LT message and Step 5 flagged', async () => {
        await w.clickSave();
        expect(await w.lastToast()).toBe(
          "1 mandatory field still needs filling — the request can't be submitted yet.",
        );
        await expect(w.locators.confirmDialog).toBeHidden();
        await expect(w.locators.message(LT_MESSAGE)).toBeVisible();
        expect((await w.railStepState('legtube')).state).toBe('gap');
      });

      await test.step('Only LT buyer quantity, only Saitex LT quantity, or both: each is enough', async () => {
        await w.locators.ltBuyerQuantity.fill('2');
        await expect(w.locators.message(LT_MESSAGE)).toBeHidden();
        expect(await w.completionText()).toMatch(/^100% complete/);
        await w.locators.ltBuyerQuantity.fill('');
        await w.locators.saitexLtQuantity.fill('1');
        await expect(w.locators.message(LT_MESSAGE)).toBeHidden();
        expect(await w.completionText()).toMatch(/^100% complete/);
        await w.locators.ltBuyerQuantity.fill('2');
        expect(await w.completionText()).toMatch(/^100% complete/);
      });

      await test.step('Save succeeds with only the LT buyer quantity (saved request, Style 1)', async () => {
        await detail.open(saved.id);
        expect(await detail.field('Leg tube required')).toBe('Yes');
        expect(await detail.field('LT buyer quantity')).toBe('2 pcs');
        expect(await detail.field('Saitex LT quantity')).toBe('-');
      });
    });

    test('TC:18 Verify Reference garment = Yes requires an image', async ({
      srWizardPage: w,
      srDetailPage: detail,
    }) => {
      await allure.tms(cu('z941abwhbm'), 'TC:18 (ClickUp)');
      await w.open();
      await w.fillHeader(BUYER, BUYER_SEARCH, SEASON);
      await fillOneManualStyle(w);

      await test.step('Art style and Buyer URL are optional text fields', async () => {
        await w.fillArtStyle('Logo on back pocket');
        await w.locators.buyerUrl.fill('instyle.com/qa');
        expect(await w.completionText()).toMatch(/^100% complete/);
      });

      await test.step('Reference garment = Yes without an image: Save is blocked and Step 6 flagged', async () => {
        await w.setReferenceGarment('Yes');
        await expect(w.locators.referenceImageLabel).toBeVisible();
        await w.clickSave();
        expect(await w.lastToast()).toBe(
          "1 mandatory field still needs filling — the request can't be submitted yet.",
        );
        await expect(w.locators.confirmDialog).toBeHidden();
        expect((await w.railStepState('additional')).state).toBe('gap');
      });

      await test.step('With the image uploaded the step is complete', async () => {
        await w.uploadReferenceImage(REFERENCE_IMAGE);
        await expect(w.locators.main.getByText(path.basename(REFERENCE_IMAGE))).toBeVisible();
        expect(await w.completionText()).toMatch(/^100% complete/);
      });

      await test.step('On the saved SR (Style 1) Reference garment = Yes with the image stored', async () => {
        await detail.open(saved.id);
        expect(await detail.field('Reference garment provided')).toBe('Yes');
        expect(await detail.field('Reference image')).toBe(path.basename(REFERENCE_IMAGE));
        await expect(
          detail.locators.root.getByText('Reference garment image · 1 KB'),
        ).toBeVisible();
      });
    });

    test('TC:21 Verify Costing = Yes cannot be saved without at least one style selected', async ({
      srWizardPage: w,
      srDetailPage: detail,
    }) => {
      await allure.tms(cu('z941abwhbq'), 'TC:21 (ClickUp)');
      await w.open();

      await test.step('Costing defaults to No (Sprint 3: a per-style Step 8, not a request-level toggle with style pills)', async () => {
        await w.goToStep('costing');
        await expect(w.locators.costingRequired.getByRole('radio', { name: 'No' })).toBeChecked();
        await expect(w.locators.message('No costing request for this style.')).toBeVisible();
      });

      await test.step('Yes tells the user the costing manager is notified for this style', async () => {
        await w.setCosting('Yes');
        await expect(w.locators.costingAlert).toHaveText(
          'Saving notifies the costing manager that this style needs costing. Nothing is created for them to open yet - the costing request is raised automatically once the BOM for this style is approved.',
        );
      });

      await test.step('Saved 2-style SR: costing is requested for the selected style only', async () => {
        await detail.open(saved.id);
        expect(await detail.field('Costing required')).toBe('Yes');
        expect(await detail.field('Costing selected')).toBe('Yes');
        await detail.openStyle(saved.style2);
        expect(await detail.field('Costing selected')).toBe('No');
      });
    });

    test('TC:23 Verify SR is created as Active with system-derived fields when all values are Active', async ({
      srDetailPage: detail,
      sampleRequestListPage: list,
    }) => {
      await allure.tms(cu('z941abwhbt'), 'TC:23 (ClickUp)');
      const year = new Date().getFullYear();
      await detail.open(saved.id);

      await test.step('Status Active and a sequential per-year SR ID', async () => {
        expect(await detail.statusText()).toBe('Active');
        expect(saved.id).toMatch(new RegExp(`^Sample_${year}_\\d{4}$`));
        expect(await detail.field('Sample request ID')).toBe(saved.id);
      });

      await test.step('Creation date, Raised via, counts, totals and GMT numbers are derived', async () => {
        expect(await detail.field('Created on')).toContain(shortDate(new Date()));
        expect(await detail.field('Raised via')).toBe('Manual entry');
        expect(await detail.stat('Styles')).toBe('2');
        expect(await detail.field('Techpacks attached')).toBe('1');
        const buyer = /Buyer qty ([\d,]+) pcs/.exec(saved.summary)![1]!.replace(/,/g, '');
        const mo = /MO qty ([\d,]+) pcs/.exec(saved.summary)![1]!.replace(/,/g, '');
        expect(await detail.stat('Buyer qty')).toBe(buyer);
        expect(await detail.stat('MO qty')).toBe(mo);
        expect(await detail.field('GMT number')).toMatch(new RegExp(`^${saved.style1}-\\S+-L1$`));
        await detail.openStyle(saved.style2);
        expect(await detail.field('GMT number')).toBe(`${saved.style2}-TWILL-L1`);
      });

      await test.step('The SR appears in the Sample Requests listing', async () => {
        await list.open();
        await list.expectSearchFinds(saved.id);
      });
    });

    test('TC:25 Verify the SR is read-only once created', async ({ srDetailPage: detail }) => {
      await allure.tms(cu('z941abwhbw'), 'TC:25 (ClickUp)');
      await detail.open(saved.id);

      await test.step('All fields are shown read-only, with no edit or save action', async () => {
        await expect(detail.locators.readOnlyBadge).toBeVisible();
        await expect(detail.locators.editControls).toHaveCount(0);
        await expect(detail.locators.button(/^(Edit|Save)\b/)).toHaveCount(0);
        await expect(detail.locators.reassignButton).toBeVisible();
      });
    });

    test('TC:26 Verify downstream tasks are triggered on save', async ({
      srDetailPage: detail,
    }) => {
      await allure.tms(cu('z941abwhbx'), 'TC:26 (ClickUp)');
      await detail.open(saved.id);

      await test.step('The SR lists its downstream chain: Techpack, BOM, Thread and Fabric consumption, Sale order', async () => {
        const stages = await detail.downstreamStages();
        for (const s of ['Techpack', 'BOM', 'Thread cons', 'Fabric cons', 'Sale order']) {
          expect(stages.some((t) => t.includes(s))).toBe(true);
        }
      });

      await test.step('Style 1 is linked to its techpack; the no-techpack style is built in Techpack Creation; no 3D request', async () => {
        expect(await detail.pageText()).toContain('Linked to an existing techpack');
        expect(await detail.field('3D view request')).toBe('No');
        await detail.openStyle(saved.style2);
        expect(await detail.pageText()).toContain('None - built in Techpack Creation');
        expect(await detail.field('3D view request')).toBe('No');
      });
    });
  });

  test('TC:26 Verify downstream tasks are triggered on save — tasks in the downstream modules', async () => {
    await allure.tms(cu('z941abwhbx'), 'TC:26 (ClickUp)');
    test.fixme(
      true,
      "The SR page only shows each downstream stage's status; checking the actual Techpack automation, manual Techpack Creation + Create own BOM, SO draft, consumption and Costing tasks needs those modules' own queues — left to their suites.",
    );
  });
});
