import * as allure from 'allure-js-commons';
import { test, expect } from '../../../src/fixtures/sample-development.fixtures';
import { loginAsUser, userCredentials } from '../../../src/fixtures/multi-user';
import {
  GarmentProductsPage,
  MASTER,
  type GarmentMaster,
  type WordMaster,
} from '../../../src/pages/sample-development/garment-products.page';

/**
 * Garment Products — colourways keyed by customer, brand optional, created
 * when a techpack is approved.
 *
 * Story: https://app.clickup.com/t/z941ac1yv6
 * ClickUp test-case set: https://app.clickup.com/t/z941ac4eft (32 TCs)
 * Doc: test-cases/sample-development/garment-colourways-by-customer.md
 * Confirmed live on dev 2026-12-08.
 *
 * Test data: the story's CTC0000160 / CTC0000074 don't exist on dev, so (as
 * in the manual run) saitex CTC0000295 stands for a customer with no active
 * brand, Gap Inc. CTC0000003 for one with exactly one (GAP) and ACME Apparel
 * CTC0000002 for one with two (Testing, QA-TEST-B).
 *
 * Writes: only new QA-AUTO records with a per-run suffix — brand styles,
 * fabrics, washes, style files and colourways, all through the UI. Nothing
 * else is edited or retired, Master Data customers are never changed, and
 * no write API is called. Colourway links on products are not exercised:
 * every product on dev belongs to someone else (see the skipped TCs).
 */
const CUSTOMER = {
  noBrand: { name: 'saitex', code: 'CTC0000295' },
  oneBrand: { name: 'Gap Inc.', code: 'CTC0000003', brand: 'GAP' },
  twoBrands: {
    name: 'ACME Apparel',
    code: 'CTC0000002',
    brands: ['Testing', 'QA-TEST'] as const,
  },
};
/** Draft finished good with no customer (Denum Mini Skirt, DENUMNIM001); only opened, never saved. */
const DRAFT_FG_NO_CUSTOMER = '01a21afc-5cac-7ad4-8a52-b829d59ba632';
/** An existing colourway (CW-2026-00001, Acme Textiles CTC0000306) used as a search target. */
const SEARCH_COLOURWAY = { query: 'HBT-JEAN', code: 'CW-2026-00001', customer: 'CTC0000306' };

const SFX = Date.now().toString(36).toUpperCase().slice(-6);
const code = (tc: number, part: string) => `QA${tc}${part}${SFX}`;
const label = (tc: number, part: string) => `QA-AUTO TC${tc} ${part} ${SFX}`;

const WORDS: { master: WordMaster; part: string }[] = [
  { master: 'brand-styles', part: 'S' },
  { master: 'brand-fabrics', part: 'F' },
  { master: 'brand-washes', part: 'W' },
];
/** Column order is Code/File No, Name, Customer, Brand on every master list. */
const BRAND_CELL = 3;
const CUSTOMER_CELL = 2;
const DUPLICATE_MESSAGE =
  'This record changed since you opened it, or conflicts with another. Reload and try again.';

const TMS: Record<number, string> = {
  1: 'z941ac4egp',
  2: 'z941ac4egq',
  3: 'z941ac4egr',
  4: 'z941ac4egt',
  5: 'z941ac4egu',
  6: 'z941ac4egv',
  7: 'z941ac4egw',
  8: 'z941ac4egx',
  9: 'z941ac4egy',
  10: 'z941ac4egz',
  11: 'z941ac4eh0',
  12: 'z941ac4eh1',
  13: 'z941ac4eh2',
  14: 'z941ac4eh3',
  15: 'z941ac4eh4',
  16: 'z941ac4eh5',
  17: 'z941ac4eh6',
  18: 'z941ac4eh7',
  19: 'z941ac4eh8',
  20: 'z941ac4eh9',
  21: 'z941ac4eha',
  22: 'z941ac4ehb',
  23: 'z941ac4ehc',
  24: 'z941ac4ehd',
  25: 'z941ac4ehe',
  26: 'z941ac4ehf',
  27: 'z941ac4ehg',
  28: 'z941ac4ehh',
  29: 'z941ac4ehj',
  30: 'z941ac4ehk',
  31: 'z941ac4ehm',
  32: 'z941ac4ehn',
};
const tms = (n: number) => allure.tms(`https://app.clickup.com/t/${TMS[n]}`, `TC:${n} (ClickUp)`);

test.describe('Garment Products — colourways keyed by customer', () => {
  test.describe.configure({ timeout: 600_000 });

  test.fixme('TC:1 Verify existing brand styles, fabrics, washes, style files and colourways keep their brand and gain their customer after migration', async () => {
    // Open bug z941ac4cxa. Also needs database access to compare rows before/after migration A.
    await tms(1);
  });

  test.fixme('TC:2 Verify migration B refuses to run while a row has no customer, and rolls back on a code collision', async () => {
    // Open bug z941ac4cxz. Runs migration B against a database: dev team only.
    await tms(2);
  });

  test('TC:3 Verify a brand style, fabric, wash or style file saves with Customer only and Brand left blank', async ({
    garmentProductsPage: gp,
  }) => {
    await tms(3);
    const c = CUSTOMER.noBrand;

    for (const w of WORDS) {
      await test.step(`Create a ${MASTER[w.master].heading} word for ${c.code} with Brand empty`, async () => {
        await gp.createWord(w.master, c.code, code(3, w.part), label(3, w.part));
        const row = await gp.findRow(code(3, w.part));
        await expect(row.getByRole('cell').nth(CUSTOMER_CELL)).toContainText(c.code);
        await expect(row.getByRole('cell').nth(BRAND_CELL)).toHaveText('');
      });
    }

    await test.step(`Create a style file for ${c.code} with Brand empty`, async () => {
      await gp.createStyleFile(c.code, label(3, 'SF'));
      const row = await gp.findStyleFileRow(label(3, 'SF'));
      await expect(row.getByRole('cell').nth(CUSTOMER_CELL)).toContainText(c.code);
      await expect(row.getByRole('cell').nth(BRAND_CELL)).toHaveText('');
    });

    for (const master of ['brand-styles', 'style-files'] as GarmentMaster[]) {
      await test.step(`${MASTER[master].newButton} with Customer empty is blocked`, async () => {
        await gp.openList(master);
        await gp.openNewDialog(master);
        if (master === 'style-files') {
          await gp.locators.dialogTextbox('Name').fill(label(3, 'never saved'));
          await gp.locators.dialogButton('Create').click();
        } else {
          await gp.submitWord(null, code(3, 'X'), label(3, 'never saved'));
        }
        await expect(gp.locators.dialogAlert).toHaveText('Required: Customer');
        await gp.cancelDialog();
      });
    }

    await test.step(`The same style code in lower case for ${c.code} is refused as a duplicate`, async () => {
      await gp.openList('brand-styles');
      await gp.openNewDialog('brand-styles');
      await gp.submitWord(c.code, code(3, 'S').toLowerCase(), label(3, 'duplicate'));
      // The message is generic (observation bug z941ac4ckm), but the record is refused.
      await expect(gp.locators.dialogAlert).toHaveText(DUPLICATE_MESSAGE, { timeout: 60_000 });
      await gp.cancelDialog();
    });

    await test.step(`The same style code for ${CUSTOMER.twoBrands.code} saves`, async () => {
      await gp.openNewDialog('brand-styles');
      await gp.submitWord(
        CUSTOMER.twoBrands.code,
        code(3, 'S'),
        label(3, 'same code other customer'),
      );
      await expect(gp.locators.dialog).toBeHidden({ timeout: 60_000 });
      await gp.locators.searchBox.fill(code(3, 'S'));
      await expect(gp.locators.row(code(3, 'S'))).toHaveCount(2, { timeout: 60_000 });
    });
  });

  test('TC:4 Verify a brand that is not an active brand of the customer is refused', async ({
    garmentProductsPage: gp,
  }) => {
    await tms(4);
    await allure.description(
      'The UI only offers the chosen customer\'s active brands (/api/customers/{code}/brands?active=true), so another customer\'s brand cannot be sent from the screens. The server message "brand <id> is not an active brand of customer …" needs a direct API call, which this suite does not make.',
    );

    await test.step(`New brand style for ${CUSTOMER.noBrand.code}: the GAP brand is not offered`, async () => {
      await gp.openList('brand-styles');
      await gp.openNewDialog('brand-styles');
      await gp.pickCustomer(CUSTOMER.noBrand.code);
      const options = await gp.searchPicker(
        gp.locators.dialogPicker('Brand'),
        CUSTOMER.oneBrand.brand,
      );
      expect(options.filter((o) => o.includes(CUSTOMER.oneBrand.brand))).toEqual([]);
      await gp.closePicker();
      await gp.cancelDialog();
    });

    await test.step(`New colourway for ${CUSTOMER.twoBrands.code}: the GAP brand is not offered`, async () => {
      await gp.openList('colourways');
      await gp.openNewDialog('colourways');
      await gp.pickCustomer(CUSTOMER.twoBrands.code);
      const options = await gp.searchPicker(
        gp.locators.dialogPicker('Brand'),
        CUSTOMER.oneBrand.brand,
      );
      expect(options.filter((o) => o.includes(CUSTOMER.oneBrand.brand))).toEqual([]);
      await gp.closePicker();
      await gp.cancelDialog();
    });
  });

  test('TC:5 Verify a new colourway gets the brand only when the customer has exactly one active brand', async ({
    garmentProductsPage: gp,
  }) => {
    await tms(5);
    const cases = [
      { c: CUSTOMER.oneBrand, tag: 'G', brand: CUSTOMER.oneBrand.brand },
      { c: CUSTOMER.noBrand, tag: 'N', brand: 'Search brands...' },
      { c: CUSTOMER.twoBrands, tag: 'A', brand: 'Search brands...' },
    ];
    for (const { c, tag, brand } of cases) {
      await test.step(`New colourway for ${c.name} (${c.code}) with Brand empty → Brand "${brand}"`, async () => {
        for (const w of WORDS)
          await gp.createWord(w.master, c.code, code(5, tag + w.part), label(5, tag + w.part));
        await gp.createColourway(c.code, {
          style: code(5, tag + 'S'),
          fabric: code(5, tag + 'F'),
          wash: code(5, tag + 'W'),
        });
        await expect(gp.locators.detailBrand).toHaveText(brand);
      });
    }
  });

  test('TC:6 Verify the brand of a colourway, word or style file can be changed or cleared without affecting linked records', async ({
    garmentProductsPage: gp,
    page,
  }) => {
    await tms(6);
    const c = CUSTOMER.twoBrands;
    // Changing from one brand straight to another isn't automated yet: once a
    // brand is set, the picker search doesn't offer the other brand.
    const [b1] = c.brands;
    const words = { style: code(6, 'S'), fabric: code(6, 'F'), wash: code(6, 'W') };

    await test.step(`Create a ${c.code} colourway (QA-AUTO words)`, async () => {
      for (const w of WORDS)
        await gp.createWord(w.master, c.code, code(6, w.part), label(6, w.part));
      await gp.createColourway(c.code, words);
    });

    await test.step(`Colourway: set Brand ${b1}, then clear it, saving each time`, async () => {
      await gp.setDetailBrand(b1, gp.locators.saveCustomerAndBrand);
      await gp.clearDetailBrand(gp.locators.saveCustomerAndBrand);
    });

    await test.step('After a reload the colourway has no brand and the same style, fabric and wash', async () => {
      await page.reload();
      await expect(
        gp.locators.heading(`${words.style} x ${words.fabric} x ${words.wash}`),
      ).toBeVisible({
        timeout: 60_000,
      });
      await expect(gp.locators.detailBrand).toHaveText('Search brands...');
    });

    await test.step(`Brand style ${words.style}: set and clear its brand`, async () => {
      await gp.openList('brand-styles');
      await gp.openRow(words.style);
      await gp.setDetailBrand(b1, gp.locators.saveDetails);
      await gp.clearDetailBrand(gp.locators.saveDetails);
    });

    await test.step('Style file: set and clear its brand', async () => {
      await gp.createStyleFile(c.code, label(6, 'SF'));
      await (await gp.findStyleFileRow(label(6, 'SF'))).click();
      await expect(gp.locators.detailBrand).toBeVisible({ timeout: 60_000 });
      await gp.setDetailBrand(b1, gp.locators.saveDetails);
      await gp.clearDetailBrand(gp.locators.saveDetails);
      await page.reload();
      await expect(gp.locators.detailBrand).toHaveText('Search brands...', { timeout: 60_000 });
    });
  });

  test('TC:7 Verify lists show a Customer column and the dialogs and Colourway tab show the new wording', async ({
    garmentProductsPage: gp,
  }) => {
    await tms(7);
    for (const master of [
      'colourways',
      'brand-styles',
      'brand-fabrics',
      'brand-washes',
      'style-files',
    ] as GarmentMaster[]) {
      await test.step(`${MASTER[master].heading} list has Customer and Brand columns`, async () => {
        await gp.openList(master);
        await expect(gp.locators.columnHeader('Customer')).toBeVisible({ timeout: 60_000 });
        await expect(gp.locators.columnHeader('Brand')).toBeVisible();
      });
    }

    await test.step('New colourway: new wording, Customer required, Brand optional', async () => {
      await gp.openList('colourways');
      await gp.openNewDialog('colourways');
      await expect(
        gp.locators.dialogText(
          "The customer's style, fabric and wash name one colourway, so each combination is created once.",
        ),
      ).toBeVisible();
      await expect(
        gp.locators.dialogText("Optional. A label only: the codes are the customer's."),
      ).toBeVisible();
      for (const picker of ['Brand', 'Brand style', 'Brand fabric', 'Brand wash']) {
        await expect(gp.locators.dialogPicker(picker)).toHaveText('Choose a customer first');
      }
      await expect(gp.locators.dialogButton('Create')).toBeDisabled();
      await gp.cancelDialog();
    });

    await test.step('Finished good → Colourway tab shows the new subtitle', async () => {
      await gp.openProductColourwayTab(DRAFT_FG_NO_CUSTOMER);
      await expect(gp.locators.colourwayTabSubtitle).toBeVisible();
    });
  });

  test('TC:8 Verify words created by hand in Garment Products still go through approval', async ({
    browser,
  }) => {
    await tms(8);
    // alice (the default login) is a catalogue approver, so her adds are
    // Approved at once by design (z941ac0x2t step 2). The merchandiser only
    // holds pg.style.propose, so a hand-made word must wait for approval.
    const creds = userCredentials('SAMPLE_DEVELOPMENT', 'MERCH');
    test.skip(!creds, 'needs SAMPLE_DEVELOPMENT_MERCH_* login');
    const session = await loginAsUser(browser, creds!.username, creds!.password);
    try {
      const gp = new GarmentProductsPage(session.page);
      for (const w of WORDS) {
        await test.step(`A merchandiser's hand-made ${MASTER[w.master].heading} word is not Approved on creation`, async () => {
          await gp.createWord(w.master, CUSTOMER.oneBrand.code, code(8, w.part), label(8, w.part));
          const row = await gp.findRow(code(8, w.part));
          await expect(row).not.toContainText('Approved');
        });
      }
    } finally {
      await session.close();
    }
  });

  test.skip("TC:9 Verify the Colourway tab lists every colourway of the product's customer, whatever its brand", async () => {
    // Needs a finished good with a customer that this suite owns; every such product on dev belongs to someone else.
    await tms(9);
  });

  test.skip('TC:10 Verify a product with a customer but no brand can take a colourway', async () => {
    // Needs a finished good with a customer and no brand that this suite owns, and saves a colourway link on it.
    await tms(10);
  });

  test('TC:11 Verify a product with no customer shows every colourway with its customer, the hint, and server-side search', async ({
    garmentProductsPage: gp,
    page,
  }) => {
    await tms(11);
    await test.step('Open the Draft finished good with no customer → Colourway tab: the hint shows', async () => {
      await gp.openProductColourwayTab(DRAFT_FG_NO_CUSTOMER);
      await expect(gp.locators.colourwayPickerHint).toBeVisible();
    });

    await test.step('Open the picker: every row shows its customer', async () => {
      await gp.locators.colourwayPicker.click();
      await expect(gp.locators.options.first()).toBeVisible({ timeout: 60_000 });
      const rows = await gp.locators.options.allInnerTexts();
      expect(rows.length).toBeGreaterThan(0);
      // The customer line is "[<brand> · ]<name> (<code>)", or just the code while names load.
      for (const r of rows) expect(r).toMatch(/\bC[A-Z0-9]{3,}\)?$/);
    });

    await test.step(`Search "${SEARCH_COLOURWAY.query}": the server's colourway list route is called`, async () => {
      const search = page.waitForRequest(
        (r) =>
          r.url().includes('/api/product-garment/colourways?') &&
          r.url().includes(`search=${SEARCH_COLOURWAY.query}`),
        { timeout: 60_000 },
      );
      await page.keyboard.type(SEARCH_COLOURWAY.query, { delay: 40 });
      await search;
      const hit = gp.locators.option(new RegExp(SEARCH_COLOURWAY.code));
      await expect(hit).toBeVisible({ timeout: 60_000 });
      await expect(hit).toContainText(`(${SEARCH_COLOURWAY.customer})`);
      await gp.closePicker();
    });
  });

  test.skip("TC:12 Verify picking a colourway on a Draft or Pending approval product with no customer sets the product's customer", async () => {
    // Saves a colourway link and a customer on a product; needs QA-owned Draft and Pending approval finished goods.
    await tms(12);
  });

  test.fixme('TC:13 Verify an Approved or Active product with no customer takes a colourway only of an Approved customer', async () => {
    // Open bug z941ac4cy6. Also needs a customer's Master Data status changed, which this suite never does.
    await tms(13);
  });

  test.fixme('TC:14 Verify an Active product whose customer is no longer Approved cannot pick a new colourway, but Clear still saves', async () => {
    // Open bug z941ac4cyu. Also needs a customer's Master Data status changed, which this suite never does.
    await tms(14);
  });

  test.fixme('TC:15 Verify the Colourway tab saves nothing when Master Data is unavailable, and Clear still works', async () => {
    // Open bug z941ac4czd. Also needs Master Data taken down on dev.
    await tms(15);
  });

  test.skip('TC:16 Verify the product keeps its new customer when the customer save succeeds but the link save fails', async () => {
    // Retires a colourway and saves a product's customer and link; needs a QA-owned Draft finished good.
    await tms(16);
  });

  test.fixme("TC:17 Verify the amber line shows when the colourway's brand differs from the product's, and the save goes through", async () => {
    // Open bug z941ac4d06. Also saves colourway links on products other testers own.
    await tms(17);
  });

  test.fixme("TC:18 Verify the red note shows when the product's customer is changed after a colourway is linked", async () => {
    // Open bug z941ac44c9: changing the customer on Overview clears the colourway, so the red note never shows.
    await tms(18);
  });

  test.fixme("TC:19 Verify the link API refuses a product with no customer, another customer's colourway, or a customer that is not Approved", async () => {
    // Open bug z941ac4d1q. Direct link API calls: this suite makes no write API calls.
    await tms(19);
  });

  test.skip('TC:20 Verify only a finished good takes a colourway and a retired colourway is refused (unchanged rules)', async () => {
    // Needs a retired colourway and a QA-owned finished good to save a link on.
    await tms(20);
  });

  test.fixme('TC:21 Verify approving a techpack revision creates its colourway, words and style file', async () => {
    // Open bug z941ac4d62: approving a techpack revision creates no colourway on dev.
    await tms(21);
  });

  test.fixme('TC:22 Verify a later revision with the same triple creates nothing new, and a changed triple creates a new colourway', async () => {
    // Open bug z941ac4dym (and depends on TC:21, z941ac4d62).
    await tms(22);
  });

  test.fixme('TC:23 Verify a techpack with a placeholder or missing style, fabric or wash creates nothing and is logged', async () => {
    // Open bug z941ac4dyr. Also needs server logs.
    await tms(23);
  });

  test.fixme('TC:24 Verify the approval succeeds when Master Data is down and the colourway appears once it is back', async () => {
    // Open bug z941ac4dyw. Also needs Master Data taken down on dev.
    await tms(24);
  });

  test.fixme('TC:25 Verify the same event delivered twice creates one colourway', async () => {
    // Open bug z941ac4dyx. Re-delivers an event on the bus: dev team only.
    await tms(25);
  });

  test.fixme('TC:26 Verify the event reuses an existing word ignoring case and never renames it, and a Rejected word is logged, not retried', async () => {
    // Open bug z941ac4e0a. Depends on the techpack event (TC:21) and server logs.
    await tms(26);
  });

  test.fixme('TC:27 Verify two techpacks approved at the same time with the same new code both get their colourways', async () => {
    // Open bug z941ac4e0c. Depends on the techpack event (TC:21).
    await tms(27);
  });

  test.fixme('TC:28 Verify EVENT_CONSUMERS_ENABLED turns every event consumer on or off, and product approval outcomes still work', async () => {
    // Open bug z941ac4e12. Toggles a server environment variable: dev team only.
    await tms(28);
  });

  test.skip('TC:29 Verify backfill pass 1 creates Approved words from every techpack revision and no colourways', async () => {
    // Runs the backfill job against the database: dev team only.
    await tms(29);
  });

  test.skip('TC:30 Verify backfill pass 2 creates colourways only from Approved revisions', async () => {
    // Runs the backfill job against the database: dev team only.
    await tms(30);
  });

  test.skip('TC:31 Verify buyer PO receive finds a word with no brand and never creates it twice', async () => {
    // Buyer PO receive runs in the order service; needs PO events and database checks.
    await tms(31);
  });

  test.skip('TC:32 Verify release prerequisites: legacy brands loaded, event schema registered, env var renamed, order service released with migration B', async () => {
    // Release checklist (database, schema registry, environment): dev team only.
    await tms(32);
  });
});
