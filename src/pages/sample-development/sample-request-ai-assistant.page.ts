import { type Page, type Locator, expect } from '@playwright/test';
import { BasePage } from '../base.page';
import { MODULES } from '../../config/modules';
import { SampleRequestAiAssistantLocators } from '../../locators/sample-development/sample-request-ai-assistant.locators';

/**
 * Dev's shared master data carries seeded placeholder/test values — skipped
 * when the assistant's options are picked automatically (same list as
 * create-sample-request.page.ts).
 */
const AVOID_PATTERNS = [
  /BROKEN/i,
  /AWAITING APPROVAL/i,
  /\bTEST\b/i,
  /AUTOMATION QA/i,
  /AUTOTEST/i,
  /^Not in the list/i,
];

/** What answerCurrentQuestion() did, for the spec's own assertions. */
export interface AnsweredQuestion {
  question: string;
  kind: 'yesno' | 'chip' | 'dropdown' | 'lookup' | 'date' | 'number' | 'sizes' | 'skip' | 'text';
  answer: string;
}

/**
 * The Sample Request AI assistant (/sample-development/sample-requests/new/ai),
 * reached from the list's "More options" → "AI assistant" menu item.
 *
 * Confirmed live on dev (2026-12-03): the assistant is a guided flow, not a
 * free-form chatbot. Every question is one `ai-ask` bubble with its own
 * control — option chips, a dropdown, a master search picker, a date field
 * with Confirm — and an "Answer in your own words…" box for typed answers.
 * The questions come from the page's own plan (one field per turn in wizard
 * order), so the order and the controls are deterministic even where the
 * wording is not; this page waits on the bubble changing, never on wording.
 *
 * Element locators live in SampleRequestAiAssistantLocators (`this.locators`).
 */
export class SampleRequestAiAssistantPage extends BasePage {
  readonly locators: SampleRequestAiAssistantLocators;

  static readonly PATH = `${MODULES['sample-development'].path}/sample-requests/new/ai`;

  constructor(page: Page) {
    super(page);
    this.locators = new SampleRequestAiAssistantLocators(page);
  }

  /** Opens the assistant by URL and waits for the greeting. */
  async open(): Promise<void> {
    await this.gotoAuthenticated(SampleRequestAiAssistantPage.PATH);
    await this.expectGreeting();
  }

  async expectGreeting(): Promise<void> {
    await expect(this.page).toHaveURL(/\/sample-requests\/new\/ai$/);
    // 90 s: "Loading Sample Development…" alone took over 45 s on dev under
    // two workers (2026-12-03), same as the shell's own 90 s budget.
    await expect(this.locators.heading).toBeVisible({ timeout: 90_000 });
    await expect(this.locators.greeting).toBeVisible();
    await expect(this.locators.helpMeCreateButton).toBeVisible();
    await expect(this.locators.findRecentRequestsButton).toBeVisible();
    await expect(this.locators.whatCanYouDoButton).toBeVisible();
  }

  /** "Help me create a new sample request" → the techpack drop zone. */
  async chooseCreate(): Promise<void> {
    await this.locators.helpMeCreateButton.click();
    await expect(this.locators.dropZone).toBeVisible();
  }

  async expectDropZone(): Promise<void> {
    await expect(this.locators.dropZone).toBeVisible();
    await expect(this.locators.startExtractionButton).toBeVisible();
    await expect(this.locators.startExtractionButton).toBeDisabled();
    await expect(this.locators.noTechpackButton).toBeVisible();
  }

  /** Accept filter of the drop zone's hidden file input. */
  async dropZoneAccept(): Promise<string> {
    return (await this.locators.dropZoneFileInput.getAttribute('accept')) ?? '';
  }

  async attachToDropZone(
    files: string[] | { name: string; mimeType: string; buffer: Buffer }[],
  ): Promise<void> {
    await this.locators.dropZoneFileInput.setInputFiles(files);
  }

  async expectStartExtractionEnabled(): Promise<void> {
    await expect(this.locators.startExtractionButton).toBeEnabled();
  }

  async startExtraction(): Promise<void> {
    await this.locators.startExtractionButton.click();
  }

  /**
   * "I don't have a techpack, ask me instead" → the three-column stage,
   * with the first (buyer) question asked.
   */
  async startWithoutTechpack(): Promise<void> {
    await this.chooseCreate();
    await this.locators.noTechpackButton.click();
    await this.expectStage();
    await expect(this.locators.currentAsk).toBeVisible({ timeout: 30_000 });
  }

  /** The three columns: conversation, current step (style cards), still needed + draft. */
  async expectStage(): Promise<void> {
    await expect(this.locators.conversation).toBeVisible({ timeout: 30_000 });
    await expect(this.locators.currentStep).toBeVisible();
    await expect(this.locators.styleCards).toBeVisible();
    await expect(this.locators.stillNeeded).toBeVisible();
    await expect(this.locators.draftPanel).toBeVisible();
  }

  async currentQuestion(): Promise<string> {
    if (!(await this.locators.currentAskText.count())) return '';
    return (await this.locators.currentAskText.innerText()).trim();
  }

  /**
   * Waits for the assistant to move on from `previous` — the bubble's text
   * changes once the page records the answer and asks the next thing. 45 s:
   * a typed answer goes through the model for matching, which took up to
   * ~12 s per turn on dev (2026-12-03).
   */
  async waitForNextQuestion(previous: string): Promise<void> {
    await expect
      .poll(
        async () =>
          // The last question (owner) leaves no open bubble behind, so "no
          // bubble" also counts as moved on — checked by count, not
          // innerText(), which would auto-wait for a bubble that never comes.
          (await this.locators.currentAskText.count())
            ? (await this.locators.currentAskText.innerText()).trim()
            : '',
        {
          timeout: 45_000,
          message: `assistant never moved on from "${previous}"`,
        },
      )
      .not.toBe(previous);
  }

  /** Types an answer in the composer and sends it. */
  async typeAnswer(text: string): Promise<void> {
    await this.locators.answerBox.fill(text);
    await this.locators.sendButton.click();
  }

  /** Types an answer and waits for the next question. */
  async typeAnswerAndContinue(text: string): Promise<string> {
    const before = await this.currentQuestion();
    await this.typeAnswer(text);
    await this.waitForNextQuestion(before);
    return this.currentQuestion();
  }

  /** Clicks a chip/button inside the current question bubble and waits for the next question. */
  async clickChipAndContinue(name: string | RegExp): Promise<void> {
    const before = await this.currentQuestion();
    await this.locators.askButton(name).click();
    await this.waitForNextQuestion(before);
  }

  /** Option chips (`ai-ask-option-*`) of the current question. */
  askChips(): Locator {
    return this.locators.currentAsk.locator('[data-testid^="ai-ask-option-"]');
  }

  async askChipTexts(): Promise<string[]> {
    return (await this.askChips().allInnerTexts()).map((t) => t.trim());
  }

  /** Kind of control the current question shows. */
  async currentControl(): Promise<AnsweredQuestion['kind']> {
    const ask = this.locators.currentAsk;
    // A master-backed question first renders "Loading the list…" while its
    // options load (confirmed live 2026-12-03); its real control follows.
    await expect(ask).not.toContainText('Loading the list', { timeout: 30_000 });
    if (await ask.getByTestId('ai-ask-date').count()) return 'date';
    if (await ask.getByRole('button', { name: 'Add size', exact: true }).count()) return 'sizes';
    if (await ask.locator('input[type="number"]').count()) return 'number';
    if (
      (await ask.getByRole('button', { name: 'Yes', exact: true }).count()) &&
      (await ask.getByRole('button', { name: 'No', exact: true }).count())
    )
      return 'yesno';
    if (await this.askChips().count()) return 'chip';
    if (await ask.getByRole('combobox').count()) return 'dropdown';
    if (await ask.locator('[data-testid^="lookup-ai-ask-"]').count()) return 'lookup';
    if (await ask.getByRole('button', { name: /^Skip\b/ }).count()) return 'skip';
    return 'text';
  }

  /**
   * Opens `trigger` and picks the first real option of the list it opens.
   * The short settle-wait mirrors create-sample-request.page.ts pick(): the
   * popover's list re-renders right after opening, and a click on the first
   * render can land on a detached node. Seen live (2026-12-03): the list
   * occasionally closed between reading it and clicking, so the whole
   * open-and-pick is retried, with short per-attempt timeouts.
   */
  private async openAndPickFirstRealOption(trigger: Locator): Promise<string> {
    let picked = '';
    await expect(async () => {
      if (!(await this.locators.option().first().isVisible())) {
        await trigger.click({ timeout: 10_000 });
      }
      const options = this.locators.option();
      await options.first().waitFor({ state: 'visible', timeout: 10_000 });
      await this.page.waitForTimeout(500);
      const texts = (await options.allInnerTexts()).map((t) => t.trim());
      const i = Math.max(
        0,
        texts.findIndex((t) => t && !AVOID_PATTERNS.some((p) => p.test(t))),
      );
      await options.nth(i).click({ timeout: 5_000 });
      picked = texts[i]?.split('\n')[0] ?? '';
    }).toPass({ timeout: 60_000 });
    return picked;
  }

  /** A future date (yyyy-mm-dd), `days` from today. */
  static futureDate(days = 30): string {
    const d = new Date(Date.now() + days * 86_400_000);
    return d.toISOString().slice(0, 10);
  }

  /**
   * Answers whatever the current question is with its own control, the
   * least-committal way: "No" when it is a Yes/No question, otherwise the
   * first real option; a date 30 days out; a quantity of 10. Returns what
   * was asked and answered, and waits for the next question.
   */
  async answerCurrentQuestion(
    prefer: { yesNo?: 'Yes' | 'No'; date?: string; number?: string; sizes?: string } = {},
  ): Promise<AnsweredQuestion> {
    const ask = this.locators.currentAsk;
    // Control first: it waits out "Loading the list…", and a question the
    // page answers itself (a proposal) can be replaced meanwhile, so the
    // question text is read after it.
    const kind = await this.currentControl();
    const question = await this.currentQuestion();
    let answer = '';
    switch (kind) {
      case 'date': {
        answer = prefer.date ?? SampleRequestAiAssistantPage.futureDate();
        await ask.getByTestId('ai-ask-date').fill(answer);
        await ask.getByTestId('ai-ask-confirm').click();
        break;
      }
      case 'number': {
        answer = prefer.number ?? '10';
        await ask.locator('input[type="number"]').first().fill(answer);
        await ask.getByTestId('ai-ask-confirm').click();
        break;
      }
      case 'yesno': {
        answer = prefer.yesNo ?? 'No';
        await ask.getByRole('button', { name: answer, exact: true }).click();
        break;
      }
      case 'chip': {
        const texts = await this.askChipTexts();
        const i = Math.max(
          0,
          texts.findIndex((t) => !AVOID_PATTERNS.some((p) => p.test(t))),
        );
        answer = texts[i] ?? '';
        await this.askChips().nth(i).click();
        break;
      }
      case 'dropdown': {
        answer = await this.openAndPickFirstRealOption(ask.getByRole('combobox').first());
        break;
      }
      case 'lookup': {
        answer = await this.openAndPickFirstRealOption(
          ask.locator('[data-testid^="lookup-ai-ask-"]').getByRole('button').first(),
        );
        break;
      }
      case 'sizes': {
        // The size question takes typed rows ("30/32 5, 31/32 8" — waist/inseam
        // pieces, per its own hint); typed is steadier than the waist chips,
        // whose set depends on the inseam picked.
        answer = prefer.sizes ?? '30/30 5';
        await this.typeAnswer(answer);
        break;
      }
      case 'skip': {
        const skip = ask.getByRole('button', { name: /^Skip\b/ }).first();
        answer = (await skip.innerText()).trim();
        await skip.click();
        break;
      }
      default:
        throw new Error(`answerCurrentQuestion(): no known control for "${question}"`);
    }
    await this.waitForNextQuestion(question);
    return { question, kind, answer };
  }

  /** True once the assistant has no open question left (Draft ready / hand-off). */
  async hasOpenQuestion(): Promise<boolean> {
    return (await this.locators.currentAsk.count()) > 0;
  }

  /**
   * Answers every remaining question with answerCurrentQuestion() until none
   * is left ("Draft ready"). `overrides` answers a question whose text matches
   * with a typed answer instead. Returns every question asked, in order.
   */
  async answerAllRemaining(
    overrides: { match: RegExp; typed: string }[] = [],
    maxTurns = 30,
  ): Promise<AnsweredQuestion[]> {
    const asked: AnsweredQuestion[] = [];
    for (let i = 0; i < maxTurns && (await this.hasOpenQuestion()); i++) {
      const q = await this.currentQuestion();
      const o = overrides.find((x) => x.match.test(q));
      if (o) {
        await this.typeAnswer(o.typed);
        await this.waitForNextQuestion(q);
        asked.push({ question: q, kind: 'text', answer: o.typed });
      } else {
        asked.push(await this.answerCurrentQuestion());
      }
    }
    await this.expectDraftReady();
    return asked;
  }

  /** Every question is answered: the checklist reads "Draft ready". */
  async expectDraftReady(): Promise<void> {
    await expect(this.locators.draftReadyHeading).toBeVisible({ timeout: 30_000 });
    await expect(this.locators.reviewInWizardButton).toBeVisible();
  }

  /** Text of the "Draft so far" header block (Buyer / Season / Assignee). */
  async draftHeaderText(): Promise<string> {
    return (await this.locators.draftHeader.innerText()).replace(/\s+/g, ' ');
  }

  async expectDraftHeaderContains(text: string | RegExp): Promise<void> {
    await expect(this.locators.draftHeader).toContainText(text);
  }

  async expectDraftStyleStepContains(
    style: number,
    step: number,
    text: string | RegExp,
  ): Promise<void> {
    await expect(this.locators.draftStyleStep(style, step)).toContainText(text);
  }

  /** Expands "Reasoning · n steps" and returns n and the listed entries. */
  async openReasoning(): Promise<{ count: number; entries: string[] }> {
    const label = (await this.locators.reasoningToggle.innerText()).trim();
    const count = Number(/(\d+)\s+steps?/.exec(label)?.[1] ?? NaN);
    await this.locators.reasoningToggle.click();
    const items = this.locators.reasoning.getByRole('listitem');
    await expect(items.first()).toBeVisible();
    const entries = (await items.allInnerTexts()).map((t) => t.trim()).filter(Boolean);
    return { count, entries };
  }

  async clickStillNeededStep(style: number, step: number): Promise<void> {
    await this.locators.stillNeededStep(style, step).click();
  }

  /** "Use the manual form" — the hand-off to the creation wizard. */
  async handOffToManualForm(): Promise<void> {
    await this.locators.useManualFormButton.click();
  }

  /** Leaves the assistant via the "Sample Requests" back link. */
  async closeToList(): Promise<void> {
    await this.page.getByRole('link', { name: 'Sample Requests' }).first().click();
    await expect(this.page).toHaveURL(/\/sample-development(\/sample-requests)?$/);
  }

  // ---------------------------------------------------------------- entry

  /** Opens the list's "More options" menu — the route picker. */
  async openRoutePicker(): Promise<void> {
    await this.gotoAuthenticated(MODULES['sample-development'].path);
    await this.locators.moreOptionsButton.click({ timeout: 90_000 });
    await expect(this.locators.routeOption('Manual entry')).toBeVisible();
    await expect(this.locators.routeOption('AI assistant')).toBeVisible();
  }

  async chooseRoute(name: 'Manual entry' | 'AI assistant'): Promise<void> {
    await this.locators.routeOption(name).click();
  }

  // ----------------------------------------------------- techpack review

  /**
   * Waits for the techpack read to finish: every file gets its own confirm
   * button. 3 min — reading a 5 MB PDF took ~30-60 s on dev (2026-12-03),
   * longer with two files. Fails with the page's own message when the
   * reader is down ("The techpack reader is unavailable right now", seen
   * once on dev with two files).
   */
  async waitForExtraction(files: number): Promise<void> {
    await expect(async () => {
      const text = await this.locators.conversation.innerText();
      if (/techpack reader is unavailable/i.test(text)) {
        throw new Error('dev: "The techpack reader is unavailable right now."');
      }
      expect(await this.locators.acceptTechpackButtons.count()).toBe(files);
      // "Attach it anyway" only shows the outcome once reading is done.
      expect(await this.locators.conversation.getByText('Reading it…').count()).toBe(0);
    }).toPass({ timeout: 180_000, intervals: [2_000] });
  }

  /** Picks the "Did you mean" candidate `index` and waits for it to be placed. */
  async pickDidYouMean(index = 0): Promise<string> {
    const candidate = this.locators.didYouMeanCandidates.nth(index);
    const name = (await candidate.innerText()).trim();
    await candidate.click();
    await expect(this.locators.conversation.getByText(`Placed as ${name}`).first()).toBeVisible();
    return name;
  }

  /** "Skip them" on file `index`: the unmatched values are not used. */
  async skipUnmatchedMasters(index = 0): Promise<void> {
    await this.locators.skipMastersButtons.nth(index).click();
    await expect(
      this.locators.conversation.getByText(/skipped: nothing will be filled/).first(),
    ).toBeVisible();
  }

  /** Confirms every attached file ("Attach it anyway" / "Use these values"). */
  async confirmAllTechpacks(): Promise<void> {
    await expect(async () => {
      const n = await this.locators.acceptTechpackButtons.count();
      if (n > 0) await this.locators.acceptTechpackButtons.first().click({ timeout: 5_000 });
      expect(await this.locators.acceptTechpackButtons.count()).toBe(0);
    }).toPass({ timeout: 60_000, intervals: [1_000] });
  }

  /** Unmatched-value rows listed under "Named in the file but not in the masters". */
  async unmatchedValueRows(): Promise<string[]> {
    return (
      await this.page
        .locator(
          '[data-testid^="ai-techpack-"][data-testid$="Code"], [data-testid^="ai-techpack-"][data-testid$="ValueId"]',
        )
        .allInnerTexts()
    ).map((t) => t.replace(/\s+/g, ' ').trim());
  }

  // ------------------------------------------------------- conversation

  /**
   * Sends `text` and waits until the assistant has replied (the thread
   * grows past the sent message). Used for messages that aren't answers to
   * the current question, e.g. trying to set an MO quantity.
   */
  async sendAndWaitForReply(text: string): Promise<void> {
    const before = (await this.locators.thread.innerText()).length;
    await this.typeAnswer(text);
    await expect
      .poll(async () => (await this.locators.thread.innerText()).length, {
        timeout: 45_000,
        message: `no reply to "${text}"`,
      })
      .toBeGreaterThan(before + text.length + 5);
  }

  /** Opens the current question's dropdown and returns every option's text. */
  async openAskDropdownOptions(): Promise<string[]> {
    await expect(this.locators.currentAsk.getByRole('combobox').first()).toBeVisible({
      timeout: 30_000,
    });
    await this.locators.currentAsk.getByRole('combobox').first().click();
    await expect(this.locators.option().first()).toBeVisible();
    // Let the list finish rendering (same settle-wait as the pickers).
    await this.page.waitForTimeout(500);
    return (await this.locators.option().allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
  }

  /** Picks a named option from the current question's dropdown and waits for the next question. */
  async pickAskOption(name: string): Promise<void> {
    const q = await this.currentQuestion();
    await this.locators.currentAsk.getByRole('combobox').first().click();
    await this.locators.option(name).first().click();
    await this.waitForNextQuestion(q);
  }

  async closeDropdown(): Promise<void> {
    await this.page.keyboard.press('Escape');
    await expect(this.locators.option()).toHaveCount(0);
  }

  /** The style card's whole text, e.g. "Buyer / MO qty 5 / 6". */
  async styleCardText(index = 0): Promise<string> {
    return (await this.locators.styleCard(index).innerText()).replace(/\s+/g, ' ');
  }

  // ------------------------------------------------- hand-off and saving

  /** "Review in the wizard" — opens the creation wizard pre-populated. */
  async reviewInWizard(): Promise<void> {
    await this.locators.reviewInWizardButton.click();
    await expect(this.page).toHaveURL(/\/sample-requests\/new$/, { timeout: 30_000 });
    await expect(this.locators.wizardHeading).toBeVisible({ timeout: 30_000 });
  }

  async expectWizardPrefilled(buyer: string | RegExp, completion: RegExp): Promise<void> {
    await expect(this.locators.wizardRequestDetails).toContainText(buyer);
    await expect(this.locators.wizardCompletion).toContainText(completion);
  }

  /**
   * Saves straight from the chat ("Save & trigger"). The manual wizard asks
   * "Submit this sample request?" first; answered here if it shows.
   */
  async saveFromChat(): Promise<string> {
    await this.locators.chatSaveButton.click();
    const confirm = this.page.getByRole('button', { name: 'Yes, submit', exact: true });
    await confirm.click({ timeout: 10_000 }).catch(() => {});
    await expect(this.page).toHaveURL(/\/sample-development\/sample-requests\/Sample_\d{4}_\d+$/, {
      timeout: 60_000,
    });
    return this.page.url().split('/').pop()!;
  }

  /** On a Sample Request's detail page: the "Raised via" value. */
  async expectRaisedVia(value: string): Promise<void> {
    await expect(this.page.getByText('Raised via').first()).toBeVisible({ timeout: 90_000 });
    await expect(this.page.locator('main').first()).toContainText(value);
  }

  /** Footer of the wizard reads "Styles <n> Techpacks …". */
  async expectWizardStyleCount(n: number): Promise<void> {
    await expect(this.page.locator('main').first()).toContainText(
      new RegExp(`Styles\\s*${n}\\s*Techpacks`),
    );
  }

  /** Wizard "Cancel": leaves without saving (answers a discard prompt if one shows). */
  async cancelWizard(): Promise<void> {
    await this.locators.wizardCancelButton.click();
    const discard = this.page
      .getByRole('dialog')
      .getByRole('button', { name: /discard|leave|yes/i })
      .first();
    await discard.click({ timeout: 5_000 }).catch(() => {});
    await expect(this.page).not.toHaveURL(/\/sample-requests\/new$/, { timeout: 30_000 });
  }

  async openManualEntry(): Promise<void> {
    await this.gotoAuthenticated(`${MODULES['sample-development'].path}/sample-requests/new`);
    await expect(this.locators.wizardHeading).toBeVisible({ timeout: 90_000 });
  }

  /**
   * The Request details block (Buyer / Season lookups) — the same component,
   * by its testids, on the assistant's middle column and the manual wizard.
   */
  async expectSharedRequestHeader(): Promise<void> {
    const header = this.page.getByTestId('request-header').first();
    await expect(header).toBeVisible({ timeout: 30_000 });
    await expect(header.getByTestId('lookup-customerCode')).toBeVisible();
    await expect(header.getByTestId('lookup-seasonCode')).toBeVisible();
  }

  async expectCurrentStepShows(heading: string | RegExp): Promise<void> {
    await expect(
      this.locators.currentStep.getByRole('heading', { name: heading }).first(),
    ).toBeVisible({
      timeout: 15_000,
    });
  }

  /** A style card value carries a source mark, e.g. "previous request". */
  async expectStyleCardMarked(index: number, mark: string | RegExp): Promise<void> {
    await expect(this.locators.styleCard(index)).toContainText(mark, { timeout: 30_000 });
  }

  /** Answers the "Which style number?" lookup with a given style code. */
  async answerStyleNumber(style: string): Promise<void> {
    await this.currentControl();
    const q = await this.currentQuestion();
    expect(q).toMatch(/style number/i);
    await this.locators.currentAsk
      .locator('[data-testid^="lookup-ai-ask-"]')
      .getByRole('button')
      .first()
      .click();
    await this.locators
      .option(new RegExp(`^${style}\\b`))
      .first()
      .click();
    await this.waitForNextQuestion(q);
  }

  /** "Done here, continue" after opening a step from Still needed / a style card. */
  async leaveStep(): Promise<void> {
    const q = await this.currentQuestion();
    await this.locators.doneHereContinueButton.click();
    await this.waitForNextQuestion(q);
  }

  // ------------------------------------------------------------- listing

  /**
   * Opens the list, searches `term` and returns the "All N" count. Re-read
   * until two reads agree, since the search applies after a debounce.
   */
  async countRequestsMatching(term: string): Promise<number> {
    await this.gotoAuthenticated(MODULES['sample-development'].path);
    await expect(this.locators.listAllTab).toBeVisible({ timeout: 90_000 });
    await this.locators.listSearch.fill(term);
    let last = -1;
    let count = -2;
    await expect(async () => {
      last = count;
      count = Number(/All (\d+)/.exec(await this.locators.listAllTab.innerText())?.[1] ?? -1);
      expect(count).toBe(last);
    }).toPass({ timeout: 30_000, intervals: [2_000] });
    return count;
  }
}
