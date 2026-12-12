import { type Page, expect } from '@playwright/test';
import { BasePage } from '../base.page';
import { MODULES } from '../../config/modules';
import { CreateTechpackLocators } from '../../locators/techpack/create-techpack.locators';
import { TECHPACK_PAGE_URL } from '../../locators/techpack/techpack.locators';

/** The server's real `techpackTypeCode` maxLength, from its own AJV error (TC:9). */
export const TECHPACK_TYPE_CODE_MAX = 20;

/**
 * "New Techpack" — Classic (manual form). Owned by the Techpack QA.
 *
 * Element locators live in CreateTechpackLocators (`this.locators`) — this
 * class only holds flows/actions/assertions built on top of them. Worth
 * knowing:
 *
 * - This form is only reliably reachable via in-app navigation (List page ->
 *   "New Techpack" chevron -> "Classic"), matching CRM's own
 *   `openFromCrmHome()` convention — a hard `goto('/techpacks/new')` was
 *   observed to redirect-loop in ad-hoc testing. openFromTechpacksList()
 *   below always goes through the list first.
 * - **Season is a dependent field: it has no options until Customer is
 *   selected first.** Confirmed by checking Season in isolation (empty)
 *   then again right after picking a Customer (populated, real values).
 *   This is a real cascading-dropdown relationship, not missing seed
 *   data — REQUIRED_COMBOBOX_LABELS below is ordered with Customer before
 *   Season for exactly this reason; don't reorder it, and don't check
 *   Season's options before a Customer has been picked.
 * - **Since the 2026-12-01 dev build, Style, Fabric and Wash are disabled
 *   ("Choose a customer first") until a Customer is picked.** So the order
 *   is Customer → Season → the rest: Season comes straight after Customer
 *   because the Approved-Season retry can re-pick the Customer, which
 *   clears the dependent fields.
 * - **Customer + Season + Style + Fabric + Wash is a real uniqueness key
 *   server-side** — confirmed by hitting the "Techpack already exists"
 *   modal for real: "A techpack with this combination of Customer,
 *   Season, Style, Fabric and Wash has already been created," showing
 *   the existing techpack's code, its latest revision/status, and
 *   "View existing" / "Create new revision" (the latter disabled until
 *   that existing revision is approved). Techpack Type and Product Type
 *   are NOT part of this identity. Because this modal is a pre-save
 *   confirmation (not a hard error), and "first available option" picks
 *   the same value every run, fillAllRequiredWithFirstAvailable() will
 *   reliably collide with whatever a previous run already created —
 *   use fillAllRequiredWithRandomAvailable() instead for any test that
 *   needs the create to actually succeed.
 */
export interface TechpackCreateDetails {
  techpackType?: string | RegExp;
  style?: string | RegExp;
  customer?: string | RegExp;
  sampleRequest?: string | RegExp;
  fabric?: string | RegExp;
  season?: string | RegExp;
  wash?: string | RegExp;
  productType?: string | RegExp;
  description?: string;
}

const REQUIRED_COMBOBOX_LABELS = [
  'Customer*',
  'Season*',
  'Techpack Type*',
  'Style*',
  'Fabric*',
  'Wash*',
  'Product Type*',
] as const;

/** The required pickers whose options are filtered by the picked Customer (dev, 2026-12-01). */
const CUSTOMER_DEPENDENT_LABELS = ['Season*', 'Style*', 'Fabric*', 'Wash*'] as const;

/** How long waitForAutosave() gives the form's pending browser saves. */
const AUTOSAVE_SETTLE_MS = 2_000;

/**
 * An option's last line is its master-data status ("Approved", "Draft",
 * …). A techpack is created Open only when every picked value is
 * Approved; one Draft value leaves it Draft, with "Move to Open — Pending
 * approval: <field>" (seen on dev 2026-10-26).
 */
const optionStatus = (text: string): string =>
  text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .pop() ?? '';

export class CreateTechpackPage extends BasePage {
  readonly locators: CreateTechpackLocators;

  constructor(page: Page) {
    super(page);
    this.locators = new CreateTechpackLocators(page);
  }

  /**
   * Load the module landing, then open the Classic form. As of the
   * 2026-10-22 design-system release the landing is a "Dashboard" whose only
   * create action, "Create New", goes straight to AI Mode
   * (`/techpacks/new/copilot`); the "New Techpack" split button and its
   * Classic menu item are gone. The Classic form itself still works at
   * `/techpacks/new`, so it is opened by URL.
   */
  async openFromTechpacksList(): Promise<void> {
    await this.gotoAuthenticated(MODULES['techpack'].path);
    // Same "Loading Techpacks…" bundle-load wait as TechpackPage.expectLoaded()
    // — reproduced twice needing more than 60s on dev, not a one-off fluke.
    await expect(this.locators.landingHeading).toBeVisible({ timeout: 90_000 });
    await this.gotoAuthenticated(`${MODULES['techpack'].path}/new`);
    await expect(this.locators.heading).toBeVisible({ timeout: 30_000 });
  }

  private async selectComboboxOption(
    labelText: string,
    optionText: string | RegExp,
  ): Promise<void> {
    await this.locators.fieldTrigger(labelText).click();
    await this.page.getByRole('listbox').last().getByRole('option', { name: optionText }).click();
    await this.expectListboxClosed();
  }

  /**
   * As of the 2026-10-22 design-system release a listbox stays in the DOM for
   * about 0.4 s after a pick while it fades out (`data-state="closed"`, an
   * exit animation), so the next field's `listbox().last()` could resolve to
   * it ("element is not stable", then detached). Wait for it to go before
   * opening the next field.
   */
  private async expectListboxClosed(): Promise<void> {
    await expect(this.locators.listboxes).toHaveCount(0);
  }

  /** Picks whatever the first available option is — dev's seed data is real/messy, so
   * most tests don't care which specific option, only that picking one works. */
  async selectFirstAvailableOption(labelText: string): Promise<string> {
    await this.locators.fieldTrigger(labelText).click();
    const firstOption = this.page.getByRole('listbox').last().getByRole('option').first();
    const text = await firstOption.innerText();
    await firstOption.click();
    await this.expectListboxClosed();
    return text;
  }

  /**
   * Picks a random available option instead of always the first. Use this
   * (not selectFirstAvailableOption) for the Customer/Season/Style/Fabric/
   * Wash fields whenever a test needs a techpack to actually get created —
   * that five-field combination is a real uniqueness key server-side (see
   * this class's doc comment on the "Techpack already exists" modal), so
   * always picking "first available" deterministically collides with
   * whatever a previous run already created.
   */
  async selectRandomAvailableOption(labelText: string): Promise<string> {
    await this.locators.fieldTrigger(labelText).click();
    const listbox = this.page.getByRole('listbox').last();
    const options = listbox.getByRole('option');
    await options.first().waitFor({ state: 'visible', timeout: 20_000 });
    const texts = await options.allInnerTexts();
    // uat's Techpack Type master data holds codes over the server's 20-char
    // limit (some real, some left by TC:9's bug repro) that Create always
    // rejects — never pick those here; TC:9 covers that bug on purpose.
    // Since the 2026-10-22 redesign an option's lines are name, code, name,
    // status ("PW TC9 …\nPWTC9…XXXX\nPW TC9 …\nApproved"), so the code is
    // the second line.
    const codeOf = (text: string) => {
      const lines = text.split('\n').map((l) => l.trim());
      return (lines.length > 1 ? lines[1] : lines[0]) ?? '';
    };
    // Prefer Approved values (see optionStatus()).
    const valid = texts
      .map((text, index) => ({ text, index }))
      .filter(({ text }) =>
        labelText !== 'Techpack Type*' ? true : codeOf(text).length <= TECHPACK_TYPE_CODE_MAX,
      );
    const approved = valid.filter(({ text }) => optionStatus(text) === 'Approved');
    const usable = approved.length > 0 ? approved : valid;
    const pool = usable.length > 0 ? usable : texts.map((text, index) => ({ text, index }));
    const pick = pool[Math.floor(Math.random() * pool.length)]!;
    await options.nth(pick.index).click();
    await this.expectListboxClosed();
    return pick.text;
  }

  /**
   * True if a field's combobox currently has no options to pick. count()
   * doesn't auto-wait — give the listbox a real window to populate (its
   * options can load asynchronously) before concluding it's empty.
   *
   * Careful with Season specifically: it has no options until Customer
   * is selected first (a real cascading-dropdown relationship, confirmed
   * against the app — see this class's doc comment). Calling this on
   * Season before a Customer is picked will always report "no options,"
   * which is not the same thing as the reference data being missing.
   */
  async comboboxHasNoOptions(labelText: string): Promise<boolean> {
    await this.locators.fieldTrigger(labelText).click();
    const listbox = this.page.getByRole('listbox').last();
    const gotAnOption = await listbox
      .getByRole('option')
      .first()
      .waitFor({ state: 'visible', timeout: 20_000 })
      .then(() => true)
      .catch(() => false);
    await this.page.keyboard.press('Escape');
    await this.expectListboxClosed();
    return !gotAnOption;
  }

  /** True if a field's combobox offers at least one Approved option (same Season caveat as above). */
  async comboboxHasApprovedOption(labelText: string): Promise<boolean> {
    await this.locators.fieldTrigger(labelText).click();
    const options = this.locators.openPickerOptions;
    // An empty picker says "No seasons match." at once: don't wait 20 s per Customer retry.
    await options
      .first()
      .or(this.locators.openPickerEmptyText)
      .waitFor({ state: 'visible', timeout: 20_000 })
      .catch(() => {});
    const texts = await options.allInnerTexts();
    await this.page.keyboard.press('Escape');
    await this.expectListboxClosed();
    return texts.some((text) => optionStatus(text) === 'Approved');
  }

  async fillDetails(details: TechpackCreateDetails): Promise<void> {
    // Customer first: Season, Style, Fabric and Wash depend on it (see the file comment).
    if (details.customer !== undefined)
      await this.selectComboboxOption('Customer*', details.customer);
    if (details.season !== undefined) await this.selectComboboxOption('Season*', details.season);
    if (details.techpackType !== undefined)
      await this.selectComboboxOption('Techpack Type*', details.techpackType);
    if (details.style !== undefined) await this.selectComboboxOption('Style*', details.style);
    if (details.sampleRequest !== undefined)
      await this.selectComboboxOption('Sample Request', details.sampleRequest);
    if (details.fabric !== undefined) await this.selectComboboxOption('Fabric*', details.fabric);
    if (details.wash !== undefined) await this.selectComboboxOption('Wash*', details.wash);
    if (details.productType !== undefined)
      await this.selectComboboxOption('Product Type*', details.productType);
    if (details.description !== undefined)
      await this.locators.descriptionTextarea.fill(details.description);
  }

  /** Fills all 7 required combobox fields, each with whatever its first available option is. */
  async fillAllRequiredWithFirstAvailable(): Promise<void> {
    for (const label of REQUIRED_COMBOBOX_LABELS) {
      await this.selectFirstAvailableOption(label);
    }
  }

  /**
   * Fills all 7 required combobox fields, each with a random available
   * option — use this instead of fillAllRequiredWithFirstAvailable() for
   * any test that needs the create to actually succeed (see
   * selectRandomAvailableOption()'s doc comment on why "first available"
   * reliably collides on repeat runs). Order matters: Customer must be
   * picked before Season, Style, Fabric and Wash, which all depend on it —
   * REQUIRED_COMBOBOX_LABELS is already ordered for this.
   *
   * The Customer is picked with selectUsableCustomer(), so the fields
   * filled after it always have an Approved option to pick.
   */
  async fillAllRequiredWithRandomAvailable(
    skipLabels: readonly string[] = [],
  ): Promise<Record<string, string>> {
    const picked: Record<string, string> = {};
    for (const label of REQUIRED_COMBOBOX_LABELS) {
      if (skipLabels.includes(label)) continue;
      picked[label] =
        label === 'Customer*'
          ? await this.selectUsableCustomer(
              CUSTOMER_DEPENDENT_LABELS.filter((l) => !skipLabels.includes(l)),
            )
          : await this.selectRandomAvailableOption(label);
    }
    return picked;
  }

  /**
   * Picks a random Customer whose `dependents` pickers (Season, Style,
   * Fabric, Wash: all filtered by Customer) each offer an Approved option,
   * re-picking up to 20 times. Not every Customer does: on 2026-12-01 only 36
   * of dev's first 100 had an Approved Season (15 of 25 on 2026-11-11), and
   * some have no styles at all ("This customer has no brand styles yet").
   * A Draft value would leave the techpack Draft (Classic TC:7, 2026-11-10).
   */
  async selectUsableCustomer(
    dependents: readonly string[] = CUSTOMER_DEPENDENT_LABELS,
  ): Promise<string> {
    for (let attempt = 0; attempt < 20; attempt++) {
      const customer = await this.selectRandomAvailableOption('Customer*');
      let usable = true;
      for (const label of dependents) {
        if (!(await this.comboboxHasApprovedOption(label))) {
          usable = false;
          break;
        }
      }
      if (usable) return customer;
    }
    throw new Error(
      `Could not find a Customer with Approved ${dependents.join(', ')} options after 20 attempts`,
    );
  }

  async uploadTechpackFile(file: {
    name: string;
    mimeType: string;
    buffer: Buffer;
  }): Promise<void> {
    await this.locators.techpackFileInput.setInputFiles(file);
  }

  async uploadOtherAttachment(file: {
    name: string;
    mimeType: string;
    buffer: Buffer;
  }): Promise<void> {
    await this.locators.otherAttachmentsInput.setInputFiles(file);
  }

  async create(): Promise<void> {
    await this.locators.createButton.click();
  }

  /**
   * Clicks Create and resolves what actually happened: 'created' (the
   * form is gone — the record was made and the app navigated to it) or
   * 'duplicate' (the "Techpack already exists" modal, which overlays the
   * still-mounted form rather than replacing it). If neither happens
   * within the window, this re-picks a fresh random identity and retries
   * — dev's shared reference data includes at least one invalid entry
   * (a Techpack Type code over the server's 20-character limit, seen as
   * a raw JSON schema-validation toast) that a client-side combobox
   * doesn't pre-validate against. That's a data-quality problem with
   * dev's shared data, not something a test should work around by
   * hand-picking "safe" options — retrying with different random values
   * sidesteps it without masking a real duplicate-detection failure.
   */
  async createExpectingResult(maxAttempts = 5): Promise<'created' | 'duplicate'> {
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      await this.create();
      const outcome = await Promise.race([
        this.locators.createButton
          .waitFor({ state: 'hidden', timeout: 15_000 })
          .then((): 'created' => 'created')
          .catch(() => null),
        this.locators.duplicateExistsModal
          .waitFor({ state: 'visible', timeout: 15_000 })
          .then((): 'duplicate' => 'duplicate')
          .catch(() => null),
      ]);
      if (outcome) return outcome;
      if (attempt < maxAttempts - 1) {
        await this.fillAllRequiredWithRandomAvailable();
      }
    }
    throw new Error(
      `createExpectingResult: neither success nor duplicate after ${maxAttempts} attempts`,
    );
  }

  /**
   * Opens a required combobox and types a search string into its own
   * `[cmdk-input]` box — used to drive it to a "no match" state so its
   * "Add new value" affordance appears. Doesn't assert the no-match text
   * itself; callers that care can check `page.getByText('No <label>s
   * match.')` right after.
   */
  /**
   * Searches a combobox for an existing value whose name starts with `code`
   * and picks it. Returns false (picking nothing) if no such option exists.
   */
  async selectExistingValue(labelText: string, code: string): Promise<boolean> {
    await this.searchComboboxForNewValue(labelText, code);
    // Since the 2026-10-22 redesign an option is named "<name> <code> <name>
    // <status>" (e.g. "PRODUCTION TECH PACK BULK PRODUCTION TECH PACK
    // Approved"), so the code is matched as a whole word, not at the start.
    const escaped = code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const option = this.locators.comboboxOption(new RegExp(`(^|\\s)${escaped}(\\s|$)`)).first();
    const exists = await option
      .waitFor({ state: 'visible', timeout: 10_000 })
      .then(() => true)
      .catch(() => false);
    if (exists) await option.click();
    return exists;
  }

  /**
   * Picks an option the picker doesn't list until searched for. The Customer
   * picker only lists its first 100 customers (uat, 2026-12-07), so a
   * specific customer such as the QA-AUTO buyer has to be searched for.
   */
  async selectBySearch(labelText: string, searchText: string, optionText: RegExp): Promise<void> {
    await this.searchComboboxForNewValue(labelText, searchText);
    await this.page.getByRole('listbox').last().getByRole('option', { name: optionText }).click();
    await this.expectListboxClosed();
  }

  async searchComboboxForNewValue(labelText: string, searchText: string): Promise<void> {
    await this.locators.fieldTrigger(labelText).click();
    const listbox = this.page.getByRole('listbox').last();
    await listbox.waitFor({ state: 'visible', timeout: 20_000 });
    // The picker's own search box is the only cmdk input; since the
    // 2026-10-26 deploy the form has more text inputs, so a generic
    // "last text input" lands on an Operations field instead.
    const searchBox = this.page.locator('[cmdk-input]').last();
    await searchBox.fill(searchText);
  }

  /**
   * Drives the Techpack Type combobox's "Add new value" dialog end to
   * end (click the affordance, fill Code/Name, click Add) and classifies
   * what actually happened:
   *
   * - `'blocked'` — the CORRECT/desired behavior per TC:9: the dialog
   *   itself rejects the over-length code (stays open with a validation
   *   error, or otherwise never saves it) before it can ever reach master
   *   data.
   * - `'accepted'` — the CONFIRMED BUG (2026-09-29, ClickUp z941abxb20):
   *   the dialog has no client-side length check at all, closes, and
   *   auto-selects the new (invalid) value into the field — a value that
   *   is now permanently unusable, since the server's own 20-character
   *   limit will reject it at Create with a raw, unformatted JSON error
   *   (see `createOnceExpectingResult()`).
   *
   * Doesn't retry — this is a one-shot classification of the dialog's
   * real current behavior, deliberately not the data-quality-workaround
   * retry loop `createExpectingResult()` uses elsewhere in this file.
   */
  async addNewTechpackTypeValueExpectingResult(
    code: string,
    name: string,
  ): Promise<'blocked' | 'accepted'> {
    await this.locators.addNewValueButton.click();
    await this.locators.addTechpackTypeDialog.waitFor({ state: 'visible', timeout: 10_000 });
    await this.locators.addTechpackTypeCodeInput.fill(code);
    await this.locators.addTechpackTypeNameInput.fill(name);
    await this.locators.addTechpackTypeAddButton.click();
    const accepted = await this.locators.addTechpackTypeDialog
      .waitFor({ state: 'hidden', timeout: 8_000 })
      .then(() => true)
      .catch(() => false);
    return accepted ? 'accepted' : 'blocked';
  }

  /**
   * Fills the "Add techpack type" dialog with an over-length code and
   * reports whether the dialog itself would stop it — WITHOUT clicking Add,
   * so nothing is saved to master data (an earlier version of TC:9 clicked
   * Add every run and left a permanently-invalid Techpack Type behind each
   * time, which other tests' random picks then hit). Closes the dialog after.
   */
  async probeAddNewValueDialog(code: string, name: string): Promise<'blocked' | 'would-accept'> {
    await this.locators.addNewValueButton.click();
    await this.locators.addTechpackTypeDialog.waitFor({ state: 'visible', timeout: 10_000 });
    await this.locators.addTechpackTypeCodeInput.fill(code);
    await this.locators.addTechpackTypeNameInput.fill(name);
    const keptLength = (await this.locators.addTechpackTypeCodeInput.inputValue()).length;
    const addEnabled = await this.locators.addTechpackTypeAddButton.isEnabled();
    const invalid =
      (await this.locators.addTechpackTypeCodeInput.getAttribute('aria-invalid')) === 'true';
    await this.page.keyboard.press('Escape');
    await this.locators.addTechpackTypeDialog
      .waitFor({ state: 'hidden', timeout: 5_000 })
      .catch(() => {});
    return keptLength <= TECHPACK_TYPE_CODE_MAX || !addEnabled || invalid
      ? 'blocked'
      : 'would-accept';
  }

  /**
   * A one-shot (no-retry) variant of `createExpectingResult()` — clicks
   * Create exactly once and classifies the result, including the raw
   * AJV/JSON-Schema toast this file's own bug (TC:9, ClickUp z941abxb20)
   * produces. Doesn't retry on that toast the way `createExpectingResult()`
   * does, because TC:9 deliberately manufactures that exact condition and
   * needs to observe it directly, not have it silently retried away with a
   * fresh (valid) identity.
   */
  async createOnceExpectingResult(): Promise<'created' | 'raw-json-error' | 'other'> {
    await this.create();
    const outcome = await Promise.race([
      this.locators.createButton
        .waitFor({ state: 'hidden', timeout: 15_000 })
        .then((): 'created' => 'created')
        .catch(() => null),
      this.locators.rawJsonErrorToast
        .waitFor({ state: 'visible', timeout: 15_000 })
        .then((): 'raw-json-error' => 'raw-json-error')
        .catch(() => null),
    ]);
    return outcome ?? 'other';
  }

  /**
   * Clicks Create exactly once and returns the `POST /api/techpacks`
   * response: 201 with the new techpack on a create, 409
   * `techpack_duplicate` when the identity already exists. The wait starts
   * with the click, so it can't miss the response or be left dangling.
   */
  async createAndReadResponse(): Promise<{ status: number; body: Record<string, unknown> }> {
    const [response] = await Promise.all([
      this.page.waitForResponse(
        (r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/techpacks',
        { timeout: 45_000 },
      ),
      this.create(),
    ]);
    return {
      status: response.status(),
      body: (await response.json().catch(() => ({}))) as Record<string, unknown>,
    };
  }

  /** What a picker's trigger shows: the picked value, or its "Search …" placeholder. */
  async fieldValue(labelText: string): Promise<string> {
    return (await this.locators.fieldTrigger(labelText).innerText()).replace(/\s+/g, ' ').trim();
  }

  /** Closes an open picker with Escape and waits for its listbox to go. */
  async closePicker(): Promise<void> {
    await this.page.keyboard.press('Escape');
    await this.expectListboxClosed();
  }

  /**
   * Opens a picker and returns its options' texts (each "name\ncode\nname\nstatus"
   * since the 2026-10-22 redesign), then closes it. Empty if it has none.
   */
  async pickerOptionTexts(labelText: string): Promise<string[]> {
    await this.locators.fieldTrigger(labelText).click();
    const options = this.locators.openPickerOptions;
    await options
      .first()
      .waitFor({ state: 'visible', timeout: 20_000 })
      .catch(() => {});
    const texts = await options.allInnerTexts();
    await this.closePicker();
    return texts;
  }

  /**
   * Opens a picker and reports whether its footer offers "Add new value".
   * Every picker offers "Browse all in table" (asserted here). Closes it after.
   */
  async pickerOffersAddNewValue(labelText: string): Promise<boolean> {
    await this.locators.fieldTrigger(labelText).click();
    await expect(this.locators.browseAllButton).toBeVisible({ timeout: 20_000 });
    const offered = await this.locators.addNewValueButton.isVisible();
    await this.closePicker();
    return offered;
  }

  /**
   * Opens a picker, presses Arrow Down `presses` times, then Enter. Returns
   * the options as they were listed, so the caller can tell which one the
   * keyboard should have picked (the first option starts highlighted).
   */
  async pickWithKeyboard(labelText: string, presses: number): Promise<string[]> {
    await this.locators.fieldTrigger(labelText).click();
    const options = this.locators.openPickerOptions;
    await options.first().waitFor({ state: 'visible', timeout: 20_000 });
    const texts = await options.allInnerTexts();
    for (let i = 0; i < presses; i++) await this.page.keyboard.press('ArrowDown');
    await this.page.keyboard.press('Enter');
    await this.expectListboxClosed();
    return texts;
  }

  /**
   * Opens a picker's "Browse all in table", searches the table for the first
   * row's value in `columnName`, waits until every row left matches, and
   * clicks the first one. Returns the searched value.
   */
  async pickFromBrowseAll(labelText: string, columnName: string | RegExp): Promise<string> {
    await this.locators.fieldTrigger(labelText).click();
    await this.locators.browseAllButton.click();
    const dialog = this.locators.browseAllDialog;
    await expect(dialog).toBeVisible({ timeout: 20_000 });
    const dataRows = this.locators.browseAllDataRows;
    await expect(dataRows.first()).toBeVisible({ timeout: 20_000 });
    const headers = (await dialog.getByRole('columnheader').allInnerTexts()).map((h) => h.trim());
    const column = headers.findIndex((h) =>
      typeof columnName === 'string' ? h === columnName : columnName.test(h),
    );
    if (column < 0)
      throw new Error(`No ${String(columnName)} column in ${JSON.stringify(headers)}`);
    const value = (await dataRows.first().getByRole('cell').nth(column).innerText()).trim();
    await this.locators.browseAllSearchInput.fill(value);
    await expect
      .poll(async () => {
        const texts = await dataRows.allInnerTexts();
        return texts.length > 0 && texts.every((t) => t.includes(value));
      })
      .toBe(true);
    await dataRows.first().click();
    await expect(dialog).toBeHidden();
    return value;
  }

  /**
   * Opens a picker's "Add new value" dialog (titled e.g. "Add style"), types
   * `code` into "Code *", reads back how much of it the box kept, and
   * cancels — nothing is saved to master data.
   */
  async addNewValueCodeKeptLength(
    labelText: string,
    dialogTitle: string,
    code: string,
  ): Promise<number> {
    await this.locators.fieldTrigger(labelText).click();
    await this.locators.addNewValueButton.click();
    const dialog = this.locators.addValueDialog(dialogTitle);
    await expect(dialog).toBeVisible({ timeout: 10_000 });
    const codeBox = dialog.getByRole('textbox', { name: 'Code *' });
    await codeBox.fill(code);
    const kept = (await codeBox.inputValue()).length;
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await this.closePicker();
    return kept;
  }

  /**
   * In "Add techpack type", checks "Add" is disabled with nothing, Code
   * only or Name only, and enabled with both; then cancels, so nothing is
   * saved.
   */
  async expectAddTechpackTypeNeedsCodeAndName(code: string, name: string): Promise<void> {
    await this.locators.fieldTrigger('Techpack Type*').click();
    await this.locators.addNewValueButton.click();
    await expect(this.locators.addTechpackTypeDialog).toBeVisible({ timeout: 10_000 });
    const add = this.locators.addTechpackTypeAddButton;
    await expect(add).toBeDisabled();
    await this.locators.addTechpackTypeCodeInput.fill(code);
    await expect(add).toBeDisabled();
    await this.locators.addTechpackTypeCodeInput.fill('');
    await this.locators.addTechpackTypeNameInput.fill(name);
    await expect(add).toBeDisabled();
    await this.locators.addTechpackTypeCodeInput.fill(code);
    await expect(add).toBeEnabled();
    await this.locators.addTechpackTypeCancelButton.click();
    await expect(this.locators.addTechpackTypeDialog).toBeHidden();
    await this.closePicker();
  }

  async removeAttachedFile(fileName: string): Promise<void> {
    await this.locators.removeFileButton(fileName).click();
  }

  /** Sets an Operations row's Active checkbox, Description and Value. */
  async setOperation(
    service: string,
    values: { active?: boolean; description?: string; value?: string },
  ): Promise<void> {
    const row = this.locators.operationRow(service);
    if (values.active !== undefined)
      await row.getByRole('checkbox', { name: 'Active' }).setChecked(values.active);
    if (values.description !== undefined)
      await row.getByRole('textbox', { name: 'Description' }).fill(values.description);
    if (values.value !== undefined)
      await row.getByRole('textbox', { name: 'Value' }).fill(values.value);
  }

  /** Types into an Operations row's Value key by key, as a user would, and returns what the box kept. */
  async typeOperationValue(service: string, text: string): Promise<string> {
    const box = this.locators.operationRow(service).getByRole('textbox', { name: 'Value' });
    await box.fill('');
    await box.pressSequentially(text);
    await box.blur();
    return box.inputValue();
  }

  /**
   * The form autosaves to the browser a moment after each change. When a
   * test fills all 7 fields in a few seconds and creates straight away, a
   * save still pending from the filling can land after the create has
   * cleared the form, so the form reopens part-filled (seen on uat
   * 2026-10-30; at a person's pace, or with this pause, it reopens empty).
   * Call before create() in a test that checks what the form keeps.
   */
  async waitForAutosave(): Promise<void> {
    await this.page.waitForTimeout(AUTOSAVE_SETTLE_MS);
  }

  /** Clicks Cancel and, if the form has unsaved input, confirms "Discard & leave". */
  async cancel(): Promise<void> {
    await this.locators.cancelButton.click();
    const promptShown = await this.locators.discardChangesModal.isVisible().catch(() => false);
    if (promptShown) await this.locators.discardAndLeaveButton.click();
  }

  /**
   * Reads the footer status. Once every requirement is met, the footer
   * stops saying "N of 7 fields filled" and switches to "Ready to
   * create" instead — reported here as filled === total in that case,
   * rather than throwing on a status string that has changed shape.
   */
  async fieldsFilledCount(): Promise<{ filled: number; total: number }> {
    if (await this.locators.readyToCreateText.isVisible().catch(() => false)) {
      return { filled: 7, total: 7 };
    }
    const text = await this.locators.fieldsFilledText.innerText();
    const match = text.match(/(\d+) of (\d+) fields filled/);
    if (!match) throw new Error(`Could not parse fields-filled count out of "${text}"`);
    return { filled: Number(match[1]), total: Number(match[2]) };
  }

  async expectFormSectionsVisible(): Promise<void> {
    await expect(this.locators.identificationSection).toBeVisible();
    await expect(this.locators.productionSection).toBeVisible();
    await expect(this.locators.lifecycleSection).toBeVisible();
    await expect(this.locators.operationsSection).toBeVisible();
    await expect(this.locators.documentsSection).toBeVisible();
  }

  async expectCreateDisabled(): Promise<void> {
    await expect(this.locators.createButton).toBeDisabled();
  }

  async expectCreateEnabled(): Promise<void> {
    await expect(this.locators.createButton).toBeEnabled();
  }

  async expectDuplicateModalVisible(): Promise<void> {
    await expect(this.locators.duplicateExistsModal).toBeVisible();
  }

  /** Reads the existing techpack's code shown in the "Techpack already exists" modal. */
  async duplicateModalExistingCode(): Promise<string> {
    return this.locators.duplicateExistsModal.getByText(/^TP\d+-\d+$/).innerText();
  }

  /**
   * Confirms a successful create(): the app navigates straight to the new
   * techpack's own detail/canvas view (confirmed:
   * `/techpacks/canvas/{id}` on dev — same route-shape difference from
   * local as techpack-list.spec.ts's TC:10 handles), showing its real
   * Techpack Code, and it loads without the "Could not load
   * techpack"/stuck-"Opening canvas…" issues legacy seed records show.
   */
  async expectCreatedSuccessfully(): Promise<void> {
    // A new techpack opens at /techpacks/view/{id} (dev) or
    // /techpacks/canvas/{id} (uat, 2026-11-05). TECHPACK_PAGE_URL can't match
    // /techpacks/new itself: the old pattern did, so this check passed before
    // the app navigated and a slow dev create failed the 15 s "not /new" check
    // after it (canvas TC:13, PR #62 review, 2026-11-10).
    await expect(this.page).toHaveURL(TECHPACK_PAGE_URL, { timeout: 60_000 });
    await expect(this.page.getByText(/^TP\d+-\d+$/).first()).toBeVisible({ timeout: 30_000 });
  }

  /** The new techpack's id, from the TECHPACK_PAGE_URL a create lands on. */
  currentTechpackId(): string {
    const id = this.page.url().match(TECHPACK_PAGE_URL)?.[1];
    if (!id) throw new Error(`Not on a techpack view page: ${this.page.url()}`);
    return id;
  }

  /** Reads the real Techpack Code off the detail/canvas view right after a successful create(). */
  async currentTechpackCode(): Promise<string> {
    return this.page
      .getByText(/^TP\d+-\d+$/)
      .first()
      .innerText();
  }
}
