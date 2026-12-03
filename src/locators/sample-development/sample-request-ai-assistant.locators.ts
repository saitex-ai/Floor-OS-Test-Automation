import { type Locator, type Page } from '@playwright/test';

/**
 * Raw element locators for the Sample Request AI assistant
 * (/sample-development/sample-requests/new/ai) — no actions or
 * assertions here, see
 * src/pages/sample-development/sample-request-ai-assistant.page.ts.
 *
 * Confirmed live on dev (2026-12-03). The assistant is a page-driven,
 * guided flow (agentic redesign, ClickUp z941abyek0), not a free-text
 * chatbot: a greeting with three ways in, then a techpack drop zone, then a
 * three-column stage — Conversation | "Current step" (style cards + the
 * step being asked) | "Still needed" checklist with the "Draft so far"
 * panel. Most of the page carries stable `data-testid`s (`ai-*`,
 * `live-draft-*`), which are preferred here over the questions' wording,
 * since that wording is what the assistant may rephrase.
 */
export class SampleRequestAiAssistantLocators {
  readonly heading: Locator;
  readonly useManualFormButton: Locator;
  readonly progress: Locator;

  // Greeting — three ways in.
  readonly greeting: Locator;
  readonly helpMeCreateButton: Locator;
  readonly findRecentRequestsButton: Locator;
  readonly whatCanYouDoButton: Locator;

  // Techpack drop zone (after "Help me create a new sample request").
  readonly dropZone: Locator;
  readonly dropZoneFileInput: Locator;
  readonly startExtractionButton: Locator;
  readonly noTechpackButton: Locator;

  // Three-column stage.
  readonly conversation: Locator;
  readonly thread: Locator;
  readonly currentAsk: Locator;
  readonly currentAskText: Locator;
  readonly userMessages: Locator;
  readonly reasoningToggle: Locator;
  readonly reasoning: Locator;
  readonly answerBox: Locator;
  readonly sendButton: Locator;
  readonly attachTechpacksButton: Locator;

  readonly currentStep: Locator;
  readonly styleCards: Locator;

  readonly stillNeeded: Locator;
  readonly stillNeededRows: Locator;
  readonly stillNeededOwner: Locator;

  // End of the conversation: "That is everything I need…" with "Save &
  // trigger" / "Review in the wizard" in the chat, and "Draft ready" with
  // "Save & trigger" / "Open draft" in the side column (confirmed live
  // 2026-12-03).
  readonly draftReadyHeading: Locator;
  readonly reviewInWizardButton: Locator;
  readonly openDraftButton: Locator;
  readonly chatSaveButton: Locator;

  readonly draftPanel: Locator;
  readonly draftHeader: Locator;
  readonly draftStyles: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'New sample request', level: 1 });
    this.useManualFormButton = page.getByTestId('ai-handoff');
    this.progress = page.getByTestId('ai-progress');

    this.greeting = page.getByText(/Can I help you create a sample request\?/);
    this.helpMeCreateButton = page.getByRole('button', {
      name: 'Help me create a new sample request',
    });
    this.findRecentRequestsButton = page.getByRole('button', { name: 'Find my recent requests' });
    this.whatCanYouDoButton = page.getByRole('button', { name: 'What can you help me with?' });

    this.dropZone = page.getByRole('button', { name: /Drop techpacks here, or browse files/ });
    this.dropZoneFileInput = page.getByTestId('ai-techpack-drop-input');
    this.startExtractionButton = page.getByRole('button', { name: 'Start extraction' });
    this.noTechpackButton = page.getByRole('button', {
      name: "I don't have a techpack, ask me instead",
    });

    this.conversation = page.getByRole('region', { name: 'Conversation' });
    this.thread = page.getByTestId('ai-thread');
    this.currentAsk = page.getByTestId('ai-ask').last();
    this.currentAskText = page.getByTestId('ai-ask-text').last();
    this.userMessages = page.getByTestId('ai-user-message');
    this.reasoningToggle = page.getByTestId('ai-reasoning-toggle').last();
    this.reasoning = page.getByTestId('ai-reasoning').last();
    this.answerBox = this.conversation.getByRole('textbox', { name: 'Answer in your own words…' });
    this.sendButton = this.conversation.getByRole('button', { name: 'Send', exact: true });
    this.attachTechpacksButton = page.getByTestId('ai-techpack-attach');

    this.currentStep = page.getByRole('region', { name: 'Current step' });
    this.styleCards = page.getByTestId('ai-style-cards');

    this.stillNeeded = page.getByTestId('ai-still-needed');
    this.stillNeededRows = this.stillNeeded.getByRole('listitem');
    this.stillNeededOwner = page.getByTestId('ai-still-needed-ownership');

    this.draftReadyHeading = page.getByRole('heading', { name: 'Draft ready' }).first();
    this.reviewInWizardButton = this.conversation.getByRole('button', {
      name: 'Review in the wizard',
    });
    this.openDraftButton = page.getByRole('button', { name: 'Open draft', exact: true });
    this.chatSaveButton = this.conversation.getByRole('button', { name: 'Save & trigger' });

    this.draftPanel = page.getByTestId('live-draft-panel');
    this.draftHeader = page.getByTestId('live-draft-header');
    this.draftStyles = page.getByTestId('live-draft-styles');
  }

  // ---- Entry: the list's "More options" menu is the route picker. ----

  get moreOptionsButton(): Locator {
    return this.page.getByRole('button', { name: 'More options' });
  }

  routeOption(name: 'Manual entry' | 'AI assistant'): Locator {
    return this.page.getByRole('menuitem', { name: new RegExp(`^${name}`) });
  }

  /** "2 files, 2 styles" under the attached files. */
  get dropZoneSummary(): Locator {
    return this.page.getByText(/^\d+ files?, \d+ styles?$/);
  }

  // ---- Techpack review stage (confirmed live 2026-12-03). ----

  /** "Read <file>. Here's what I extracted - confirm it looks right…" */
  get techpackBatchSummary(): Locator {
    return this.page.getByTestId('ai-techpack-batch-summary').last();
  }

  /** One block per attached file ("<file> for Style n …"). */
  get techpackReads(): Locator {
    return this.page.locator('[data-testid^="ai-techpack-read-"]');
  }

  /** "Did you mean" candidates on unmatched master values. */
  get didYouMeanCandidates(): Locator {
    return this.page.locator('[data-testid^="ai-techpack-candidate-"]');
  }

  /** Per-file "Create them" (create every unmatched value in its master). */
  get createMastersButtons(): Locator {
    return this.page.locator('[data-testid^="ai-masters-create-"]');
  }

  /** Per-file "Skip them". */
  get skipMastersButtons(): Locator {
    return this.page.locator('[data-testid^="ai-masters-skip-"]');
  }

  /** Per-file confirm: "Attach it anyway" / "Use these values". */
  get acceptTechpackButtons(): Locator {
    return this.page.locator('[data-testid^="ai-techpack-accept-"]');
  }

  get discardTechpackButtons(): Locator {
    return this.page.locator('[data-testid^="ai-techpack-decline-"]');
  }

  /** Stage-side note shown until the techpacks are confirmed. */
  get confirmTechpacksFirstNote(): Locator {
    return this.page.getByTestId('ai-stage-techpacks');
  }

  get stillNeededHeader(): Locator {
    return this.page.getByTestId('ai-still-needed-header');
  }

  /** "Continue where I was" — shown after jumping to a step from Still needed. */
  get resumeButton(): Locator {
    return this.page.getByTestId('ai-ask-resume');
  }

  get doneHereContinueButton(): Locator {
    return this.currentStep.getByRole('button', { name: 'Done here, continue' });
  }

  /** The Buyer dropdown inside the buyer question bubble. */
  get askBuyerCombobox(): Locator {
    return this.currentAsk.getByRole('combobox', { name: 'Buyer' });
  }

  // ---- Wizard (hand-off target) and list, read-only checks. ----

  get wizardHeading(): Locator {
    return this.page.getByRole('heading', { name: 'Create sample request', level: 1 });
  }

  get wizardCompletion(): Locator {
    return this.page.getByText(/\d+% complete/);
  }

  get wizardRequestDetails(): Locator {
    return this.page.getByRole('region', { name: 'Request details' });
  }

  get wizardCancelButton(): Locator {
    return this.page.getByRole('button', { name: 'Cancel', exact: true });
  }

  /** A Sample Request's detail page body (after saving). */
  get detailMain(): Locator {
    return this.page.locator('main').first();
  }

  get listSearch(): Locator {
    return this.page.getByRole('textbox', { name: 'Search' });
  }

  get listAllTab(): Locator {
    return this.page.getByRole('tab', { name: /^All \d+/ });
  }

  /** A style card in the middle column, 0-based. */
  styleCard(index: number): Locator {
    return this.page.getByTestId(`ai-style-card-${index}`);
  }

  /** One value on a style card, e.g. styleCardValue(0, 'sample'). */
  styleCardValue(index: number, key: string): Locator {
    return this.page.getByTestId(`ai-style-card-${index}-${key}-value`);
  }

  /** A style in the "Draft so far" panel, 0-based. */
  draftStyle(index: number): Locator {
    return this.page.getByTestId(`live-draft-style-${index}`);
  }

  /** A wizard step's section of a style in the draft panel (step 1-8). */
  draftStyleStep(index: number, step: number): Locator {
    return this.page.getByTestId(`live-draft-style-${index}-step-${step}`);
  }

  /** "Still needed" row for a style's wizard step (step 2-8). */
  stillNeededStep(styleIndex: number, step: number): Locator {
    return this.page.getByTestId(`ai-still-needed-style[${styleIndex}].step${step}`);
  }

  /** A button inside the question currently being asked (chips, "New Buyer", …). */
  askButton(name: string | RegExp): Locator {
    return this.currentAsk.getByRole('button', { name, exact: typeof name === 'string' });
  }

  /** Whichever option list is open (combobox popover or search picker). */
  option(name?: string | RegExp): Locator {
    return name ? this.page.getByRole('option', { name }) : this.page.getByRole('option');
  }
}
