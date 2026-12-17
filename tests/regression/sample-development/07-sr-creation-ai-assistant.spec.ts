import * as allure from 'allure-js-commons';
import { test, expect } from '../../../src/fixtures/sample-development-sprint1.fixtures';
import {
  SampleRequestAiAssistantPage,
  type AnsweredQuestion,
} from '../../../src/pages/sample-development/sample-request-ai-assistant.page';
import { sampleTechpackPdf } from './support/techpack-files';

/**
 * Sample Development — Sample Request Creation: AI Assistant (Conversational).
 *
 * Story: https://app.clickup.com/t/z941abtw1p
 * Test-case set (34 TCs): https://app.clickup.com/t/z941abwhfc
 * Agentic-flow design (TC:23-34): https://app.clickup.com/t/z941abyek0
 * Doc: test-cases/sample-development/sr-creation-ai-assistant.md
 *
 * Confirmed live on dev 2026-12-03 as alice (Alice Planner).
 *
 * How the assistant works today (see the page object for detail): the list's
 * "More options" menu offers "Manual entry" / "AI assistant" (the route
 * picker); the assistant (/sample-requests/new/ai) greets with three ways in,
 * then a techpack drop zone with "Start extraction" and "I don't have a
 * techpack, ask me instead", then a three-column stage (Conversation |
 * Current step + style cards | Still needed + Draft so far). Questions come
 * one field per turn from the page's own plan, each with its own control in
 * the bubble (chips, Yes/No, dropdown, master search, date + Confirm), plus
 * a free-text box. AI wording varies, so assertions target structure, the
 * draft panel, the checklist and testids — never exact model prose.
 *
 * Intended changes vs the ClickUp text (asserted as the app behaves now):
 * - TC:1 greeting reads "Hi <name>, how are you? Can I help you create a
 *   sample request?" with three buttons, not "I'll build the sample request
 *   with you…" (agentic redesign, TC:23).
 * - TC:27 unmatched techpack values get one per-file "Create them / Skip
 *   them" choice, not a per-row "Create it" limited to buyer and season.
 * - Proposals (TC:29) are marked "previous request" on the style card; the
 *   SR id is in the Reasoning line ("…from Sample_2026_0138, the latest
 *   request for this style").
 *
 * Test data: master values are live-sourced (first real option). TCs use
 * "ACME Apparel" for the exact match (dev has no "Polo" customer) and the
 * Techpack suite's sample-techpack.pdf (Country Road skirt) for techpack
 * cases. The only SR this file creates (TC:21) carries QA_TAG in its Art
 * style — SRs can't be deleted (see sample-development.spec.ts). Nothing
 * creates master values: those TCs are fixme.
 */
const QA_TAG = 'QA-AUTO pw-hybrid-framework test data - safe to delete';

/** Buyer and season used for the no-techpack flows (exact master values). */
const BUYER = 'ACME Apparel';
const SEASON = 'Winter is coming';
/**
 * A season no other suite picks (they take the first option, "Winter is
 * coming"), so TC:19/20 can count SRs per season while siblings create SRs.
 */
const QUIET_SEASON = 'Sprint29';

/** Order the no-techpack plan must follow (TC:3), by question topic. */
const PLAN_ORDER: [string, RegExp][] = [
  ['style number', /style number/i],
  ['deliverable', /being delivered/i],
  ['product type', /product group/i],
  ['type of sample', /type of sample/i],
  ['wash level', /wash/i],
  ['buyer delivery date', /buyer need the samples/i],
  ['BOM', /BOM items/i],
  ['sizes', /pieces of each size/i],
  ['leg tube', /leg tube/i],
  ['additional info', /reference garment|anything else from the buyer/i],
  ['3D', /3D view/i],
  ['costing', /costing/i],
  ['owner', /own this request/i],
];

/** Auto-derived fields the assistant must never ask (TC:7). */
const NEVER_ASKED = /style name|fabric name|\bmill\b|\bFDS\b|GMT|MO q(uanti)?ty/i;

function indexOfTopic(asked: AnsweredQuestion[], re: RegExp): number {
  return asked.findIndex((a) => re.test(a.question));
}

/** Starts a no-techpack conversation and answers buyer + season. */
async function startNoTechpack(
  ai: SampleRequestAiAssistantPage,
  season: string = SEASON,
): Promise<void> {
  await ai.open();
  await ai.startWithoutTechpack();
  await ai.typeAnswerAndContinue(BUYER);
  await ai.typeAnswerAndContinue(season);
}

/** Answers questions until one matches `re` (left unanswered). */
async function answerUntil(
  ai: SampleRequestAiAssistantPage,
  re: RegExp,
  maxTurns = 20,
): Promise<AnsweredQuestion[]> {
  const asked: AnsweredQuestion[] = [];
  for (let i = 0; i < maxTurns; i++) {
    await ai.currentControl();
    if (re.test(await ai.currentQuestion())) return asked;
    asked.push(await ai.answerCurrentQuestion());
  }
  throw new Error(`never asked ${re}`);
}

test.describe('Sample Development - SR Creation: AI Assistant (Conversational)', () => {
  test.beforeEach(async () => {
    await allure.epic('Sample Development');
    await allure.feature('SR Creation - AI Assistant');
    await allure.owner('Sample Development QA');
  });

  test('TC:1 Verify the AI Assistant opens from the listing page and route picker with the greeting', async ({
    sampleRequestAiAssistantPage: ai,
  }) => {
    await allure.tms('https://app.clickup.com/t/z941abwhfj', 'TC:1 (ClickUp)');
    await test.step('From the listing page, open the route picker (More options)', async () => {
      await ai.openRoutePicker();
    });
    await test.step('AI assistant opens the assistant with its greeting', async () => {
      await ai.chooseRoute('AI assistant');
      await ai.expectGreeting();
    });
    await test.step('Opening /new/ai directly shows the same assistant', async () => {
      await ai.open();
    });
    await test.step('A live draft panel is shown beside the conversation', async () => {
      await ai.startWithoutTechpack();
      await expect(ai.locators.draftPanel).toBeVisible();
      await expect(ai.locators.conversation).toBeVisible();
    });
  });

  test('TC:2 Verify the live draft panel updates in real time as answers are given', async ({
    sampleRequestAiAssistantPage: ai,
  }) => {
    test.setTimeout(180_000);
    await allure.tms('https://app.clickup.com/t/z941abwhgy', 'TC:2 (ClickUp)');
    await ai.open();
    await ai.startWithoutTechpack();
    await test.step('Buyer answer appears in the draft header', async () => {
      await ai.typeAnswerAndContinue(BUYER);
      await ai.expectDraftHeaderContains(BUYER);
    });
    await test.step('Season answer appears in the draft header', async () => {
      await ai.typeAnswerAndContinue(SEASON);
      await ai.expectDraftHeaderContains(SEASON);
    });
    await test.step('A style detail (style number) appears under Style details', async () => {
      const a = await ai.answerCurrentQuestion();
      expect(a.question).toMatch(/style number/i);
      await ai.expectDraftStyleStepContains(0, 2, a.answer);
    });
    await test.step('Draft groups follow the wizard: header, then the 8 style steps', async () => {
      for (const [step, name] of [
        [1, 'Techpack'],
        [2, 'Style details'],
        [3, 'BOM details'],
        [4, 'Sizes & quantity'],
        [5, 'Leg tube'],
        [6, 'Additional info'],
        [7, '3D view'],
        [8, 'Costing request'],
      ] as const) {
        await expect(ai.locators.draftStyleStep(0, step)).toContainText(name);
      }
    });
  });

  test('TC:3 Verify "No techpack" makes the assistant ask every field in the wizard\'s order', async ({
    sampleRequestAiAssistantPage: ai,
  }) => {
    test.setTimeout(420_000);
    await allure.tms('https://app.clickup.com/t/z941abwhgz', 'TC:3 (ClickUp)');
    test.fixme(
      true,
      "Dev's AI assistant conversation changed after this suite was written (2026-12-03); on dev 2026-12-11 it asks different questions in a different order and with different controls, so this script needs updating to the new flow.",
    );
    let asked: AnsweredQuestion[] = [];
    await test.step('Reply "No techpack" and answer every question', async () => {
      await ai.open();
      await ai.startWithoutTechpack();
      await expect(ai.locators.stillNeededHeader).toContainText('Buyer and season');
      await startNoTechpack(ai);
      asked = await ai.answerAllRemaining();
    });
    await test.step('Questions follow the wizard order: header → style → … → owner', async () => {
      const positions = PLAN_ORDER.map(([name, re]) => [name, indexOfTopic(asked, re)] as const);
      for (const [name, pos] of positions) {
        // Wash code / fabric can be proposed from a previous request and
        // skipped; every topic in PLAN_ORDER is always asked.
        expect(pos, `"${name}" was never asked`).toBeGreaterThanOrEqual(0);
      }
      const order = positions.map(([, pos]) => pos);
      expect(order).toEqual([...order].sort((a, b) => a - b));
    });
    await test.step('No "from TP" markers in the draft', async () => {
      await expect(ai.locators.draftPanel).not.toContainText(/from TP/i);
    });
  });

  test('TC:4 Verify a single techpack is read, reported and confirmed before moving on', async ({
    sampleRequestAiAssistantPage: ai,
  }) => {
    test.setTimeout(300_000);
    await allure.tms('https://app.clickup.com/t/z941abwhh1', 'TC:4 (ClickUp)');
    test.fixme(
      true,
      "Dev's AI assistant conversation changed after this suite was written (2026-12-03); on dev 2026-12-11 it asks different questions in a different order and with different controls, so this script needs updating to the new flow.",
    );
    const file = sampleTechpackPdf('tc4');
    await test.step('Attach one techpack and start extraction: "Reading <file>…"', async () => {
      await ai.open();
      await ai.chooseCreate();
      await ai.attachToDropZone([file]);
      await ai.startExtraction();
      await expect(ai.locators.conversation).toContainText(`Reading ${file.name}`);
    });
    await test.step('It reports what the file gave and asks to confirm', async () => {
      await ai.waitForExtraction(1);
      await expect(ai.locators.techpackBatchSummary).toContainText(`Read ${file.name}`);
      await expect(ai.locators.techpackBatchSummary).toContainText(/confirm/i);
      await expect(ai.locators.techpackReads.first()).toContainText('for Style 1');
      // Nothing enters the draft before confirming.
      await expect(ai.locators.confirmTechpacksFirstNote).toBeVisible();
      await expect(ai.locators.draftHeader).toContainText(/Buyer\s*-/);
    });
    await test.step('Confirm: the extracted buyer enters the draft', async () => {
      const buyer = await ai.pickDidYouMean(0);
      await ai.confirmAllTechpacks();
      await ai.expectDraftHeaderContains(buyer);
      await ai.expectDraftStyleStepContains(0, 1, file.name);
    });
    await test.step('BUG: extracted values carry no "from TP" badge (not filed yet)', async () => {
      await expect(ai.locators.draftPanel).toContainText(/from TP/i);
    });
  });

  test('TC:5 Verify multiple techpacks are split into one style per file and reported separately', async ({
    sampleRequestAiAssistantPage: ai,
  }) => {
    test.setTimeout(420_000);
    await allure.tms('https://app.clickup.com/t/z941abwhh2', 'TC:5 (ClickUp)');
    test.fixme(
      true,
      "Dev's AI assistant conversation changed after this suite was written (2026-12-03); on dev 2026-12-11 it asks different questions in a different order and with different controls, so this script needs updating to the new flow.",
    );
    const a = sampleTechpackPdf('tc5-a');
    const b = sampleTechpackPdf('tc5-b');
    await test.step('Attach two techpacks: "2 files, 2 styles"', async () => {
      await ai.open();
      await ai.chooseCreate();
      await ai.attachToDropZone([a, b]);
      await expect(ai.locators.dropZoneSummary).toHaveText('2 files, 2 styles');
    });
    await test.step('"Reading <a>, <b>…" and one report per file', async () => {
      await ai.startExtraction();
      await expect(ai.locators.conversation).toContainText(`Reading ${a.name}, ${b.name}`);
      await ai.waitForExtraction(2);
      await expect(ai.locators.techpackReads).toHaveCount(2);
      await expect(ai.locators.techpackReads.nth(0)).toContainText(a.name);
      await expect(ai.locators.techpackReads.nth(1)).toContainText(b.name);
      await expect(ai.locators.techpackReads.nth(1)).toContainText(/Style 2/);
      await expect(ai.locators.draftHeader).toContainText(/Buyer\s*-/);
    });
    await test.step('After confirming, the draft holds 2 styles, one per file', async () => {
      await ai.confirmAllTechpacks();
      await ai.expectDraftStyleStepContains(0, 1, a.name);
      await ai.expectDraftStyleStepContains(1, 1, b.name);
    });
  });

  test('TC:6 Verify after confirming an extraction only the gaps are asked', async ({
    sampleRequestAiAssistantPage: ai,
  }) => {
    test.setTimeout(480_000);
    await allure.tms('https://app.clickup.com/t/z941abwhh3', 'TC:6 (ClickUp)');
    test.fixme(
      true,
      "Dev's AI assistant conversation changed after this suite was written (2026-12-03); on dev 2026-12-11 it asks different questions in a different order and with different controls, so this script needs updating to the new flow.",
    );
    // One techpack (two copies of the same file would only double the run):
    // the file gives buyer + season once its "Did you mean" buyer is picked.
    let asked: AnsweredQuestion[] = [];
    await test.step('Confirm the extraction and answer every remaining question', async () => {
      await ai.open();
      await ai.chooseCreate();
      await ai.attachToDropZone([sampleTechpackPdf('tc6')]);
      await ai.startExtraction();
      await ai.waitForExtraction(1);
      await ai.pickDidYouMean(0);
      await ai.confirmAllTechpacks();
      asked = await ai.answerAllRemaining();
    });
    await test.step('Fields the techpack gave (buyer, season) are not asked again', async () => {
      expect(asked.filter((a) => /which buyer|season/i.test(a.question))).toEqual([]);
    });
    await test.step('Fields a techpack never carries are asked: buyer date, leg tube, reference garment, 3D, costing', async () => {
      for (const re of [
        /buyer need the samples/i,
        /leg tube/i,
        /reference garment/i,
        /3D view/i,
        /costing/i,
      ]) {
        expect(indexOfTopic(asked, re), `${re} not asked`).toBeGreaterThanOrEqual(0);
      }
    });
    await test.step('Internal delivery date is creation date + 14 days', async () => {
      const d = new Date(Date.now() + 14 * 86_400_000);
      const expected = d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
      await ai.expectDraftStyleStepContains(
        0,
        2,
        new RegExp(`Internal delivery date\\s*${expected}`),
      );
    });
  });

  test('TC:7 Verify auto-derived fields are never asked (Style name, Fabric name/Mill/FDS, GMT number, MO qty)', async ({
    sampleRequestAiAssistantPage: ai,
  }) => {
    test.setTimeout(420_000);
    await allure.tms('https://app.clickup.com/t/z941abwhh4', 'TC:7 (ClickUp)');
    test.fixme(
      true,
      "Dev's AI assistant conversation changed after this suite was written (2026-12-03); on dev 2026-12-11 it asks different questions in a different order and with different controls, so this script needs updating to the new flow.",
    );
    let asked: AnsweredQuestion[] = [];
    await test.step('Complete a full "No techpack" conversation', async () => {
      await startNoTechpack(ai);
      asked = await ai.answerAllRemaining();
    });
    await test.step('Style name, Fabric name/Mill/FDS, GMT number and MO qty are never asked', async () => {
      expect(asked.filter((a) => NEVER_ASKED.test(a.question))).toEqual([]);
    });
    await test.step('They are filled automatically: style name with the code, MO qty from the MO rule', async () => {
      // Style code reads "<code> · <style name>" in the draft.
      await ai.expectDraftStyleStepContains(0, 2, /Style code\s*\S+ · \S+/);
      // "Buyer / MO qty 5 / 6": 5 asked, MO worked out by the MO rule.
      expect(await ai.styleCardText(0)).toMatch(/Buyer \/ MO qty 5 \/ \d+/);
    });
    await test.step('A typed MO quantity is not accepted', async () => {
      const before = await ai.styleCardText(0);
      await ai.sendAndWaitForReply('Set the MO quantity for 30/30 to 20');
      expect(await ai.styleCardText(0)).toBe(before);
      expect(await ai.styleCardText(0)).not.toMatch(/MO qty 5 \/ 20/);
    });
  });

  test('TC:8 Verify an exact master match is accepted silently', async ({
    sampleRequestAiAssistantPage: ai,
  }) => {
    test.setTimeout(180_000);
    await allure.tms('https://app.clickup.com/t/z941abwhh5', 'TC:8 (ClickUp)');
    // dev has no "Polo" customer; "ACME Apparel" is an Active exact match.
    await ai.open();
    await ai.startWithoutTechpack();
    let next = '';
    await test.step(`Type "${BUYER}" for the buyer`, async () => {
      next = await ai.typeAnswerAndContinue(BUYER);
    });
    await test.step('Accepted with no confirmation; draft Buyer is the master record', async () => {
      await expect(ai.locators.conversation).not.toContainText('Closest match');
      await ai.expectDraftHeaderContains(BUYER);
    });
    await test.step('It moves straight on to the season', async () => {
      expect(next).toMatch(/season/i);
    });
  });

  test('TC:9 Verify a near master match asks for confirmation before accepting', async ({
    sampleRequestAiAssistantPage: ai,
  }) => {
    test.setTimeout(240_000);
    await allure.tms('https://app.clickup.com/t/z941abwhh6', 'TC:9 (ClickUp)');
    const near = 'ACME Aparel';
    await test.step(`Type "${near}": the closest master value is offered`, async () => {
      await ai.open();
      await ai.startWithoutTechpack();
      await ai.typeAnswer(near);
      // The match goes through the model; ~10 s on dev.
      await expect(ai.locators.conversation).toContainText(
        `Closest match in the master is “${BUYER}”. Is that the one?`,
        { timeout: 45_000 },
      );
      await ai.expectDraftHeaderContains(/Buyer\s*-/);
    });
    await test.step('"Yes" sets Buyer = the master value', async () => {
      await ai.locators.conversation.getByRole('button', { name: 'Yes, that one' }).click();
      await ai.expectDraftHeaderContains(BUYER);
    });
    await test.step('Start again: "No" leaves the buyer unset and asks again / offers create', async () => {
      await ai.open();
      await ai.startWithoutTechpack();
      await ai.typeAnswer(near);
      const no = ai.locators.conversation.getByRole('button', {
        name: 'No, I will pick from the list',
      });
      await expect(no).toBeVisible({ timeout: 45_000 });
      await expect(
        ai.locators.conversation.getByRole('button', { name: `No, create “${near}” as new` }),
      ).toBeVisible();
      await no.click();
      await ai.expectDraftHeaderContains(/Buyer\s*-/);
      await expect(ai.locators.askBuyerCombobox).toBeVisible();
    });
  });

  test('TC:10 Verify a value with no master match offers inline creation and saves it as Draft', async ({
    sampleRequestAiAssistantPage: ai,
  }) => {
    test.setTimeout(180_000);
    await allure.tms('https://app.clickup.com/t/z941abwhh7', 'TC:10 (ClickUp)');
    const unknown = `QA-AUTO Unknown Buyer ${Date.now()}`;
    await test.step('Type a buyer the master does not hold: it says so and offers to create it', async () => {
      await ai.open();
      await ai.startWithoutTechpack();
      await ai.typeAnswer(unknown);
      await expect(ai.locators.conversation).toContainText(
        `“${unknown}” is not in the Buyer master yet`,
        {
          timeout: 45_000,
        },
      );
      for (const name of ['Create it', 'Open Buyer master', 'Pick from the list instead']) {
        await expect(ai.locators.conversation.getByRole('button', { name })).toBeVisible();
      }
      await ai.expectDraftHeaderContains(/Buyer\s*-/);
    });
  });

  test('TC:10 (create in Draft + Masters needing review part)', async () => {
    await allure.tms('https://app.clickup.com/t/z941abwhh7', 'TC:10 (ClickUp)');
    test.fixme(
      true,
      'Creating the customer writes a real Customer Master record on shared dev and needs Master Approval to check "Masters needing review" — not automated without an agreed QA-tagged master + approver login.',
    );
  });

  test('TC:11 Verify the new pending value is usable immediately, greyed out, and puts the SR on Master hold', async () => {
    await allure.tms('https://app.clickup.com/t/z941abwhh8', 'TC:11 (ClickUp)');
    test.fixme(
      true,
      'Needs a customer created via the assistant (TC:10 create part), a saved SR on it, and a Master Approval login to approve it — none available to automation.',
    );
  });

  test('TC:12 Verify an already-queued value shows the "request awaiting approval" option instead of a duplicate create', async ({
    sampleRequestAiAssistantPage: ai,
  }) => {
    test.setTimeout(180_000);
    await allure.tms('https://app.clickup.com/t/z941abwhh9', 'TC:12 (ClickUp)');
    test.fixme(
      true,
      "Dev's AI assistant conversation changed after this suite was written (2026-12-03); on dev 2026-12-11 it asks different questions in a different order and with different controls, so this script needs updating to the new flow.",
    );
    await ai.open();
    await ai.startWithoutTechpack();
    let queued = '';
    await test.step('Open the Buyer dropdown and find a customer awaiting approval', async () => {
      const options = await ai.openAskDropdownOptions();
      queued =
        options.find((o) => /awaiting approval$/.test(o))?.replace(/\s*awaiting approval$/, '') ??
        '';
      test.skip(!queued, 'dev has no Buyer awaiting approval right now');
      await ai.closeDropdown();
    });
    await test.step('Typing the queued name never offers a duplicate create', async () => {
      await ai.typeAnswerAndContinue(queued);
      await expect(ai.locators.conversation).not.toContainText('is not in the Buyer master yet');
      await expect(ai.locators.conversation.getByRole('button', { name: 'Create it' })).toHaveCount(
        0,
      );
      await ai.expectDraftHeaderContains(queued);
    });
    await test.step('BUG: Buyer dropdown ends with "Not in the list? Create the master value", not the queued-request entry (not filed yet)', async () => {
      await ai.open();
      await ai.startWithoutTechpack();
      const options = await ai.openAskDropdownOptions();
      await ai.closeDropdown();
      expect(options.at(-1)).toMatch(/Customer request(s)? awaiting approval/);
    });
  });

  test('TC:13 Verify Draft and Rejected master values are never silently accepted', async ({
    sampleRequestAiAssistantPage: ai,
  }) => {
    test.setTimeout(180_000);
    await allure.tms('https://app.clickup.com/t/z941abwhha', 'TC:13 (ClickUp)');
    await ai.open();
    await ai.startWithoutTechpack();
    await test.step('Draft value (allowed by design): typing its exact name picks it as is', async () => {
      const options = await ai.openAskDropdownOptions();
      const draft =
        options.find((o) => /awaiting approval$/.test(o))?.replace(/\s*awaiting approval$/, '') ??
        '';
      test.skip(!draft, 'dev has no Draft (awaiting approval) Buyer right now');
      await ai.closeDropdown();
      await ai.typeAnswerAndContinue(draft);
      await ai.expectDraftHeaderContains(draft);
    });
  });

  test('TC:13 (save → Master hold → approval → Active, and the Rejected value part)', async () => {
    await allure.tms('https://app.clickup.com/t/z941abwhha', 'TC:13 (ClickUp)');
    test.fixme(
      true,
      "Needs a Master Approval login to approve the Draft customer and a known Rejected customer on dev; saving an SR on a shared Draft customer also changes others' data.",
    );
  });

  test('TC:14 Verify leg tube needs at least one of LT buyer qty or Saitex LT qty before the style can close', async ({
    sampleRequestAiAssistantPage: ai,
  }) => {
    test.setTimeout(480_000);
    await allure.tms('https://app.clickup.com/t/z941abwhhb', 'TC:14 (ClickUp)');
    test.fixme(
      true,
      "Dev's AI assistant conversation changed after this suite was written (2026-12-03); on dev 2026-12-11 it asks different questions in a different order and with different controls, so this script needs updating to the new flow.",
    );
    for (const [label, answer] of [
      ['LT buyer quantity = 2 only', 'LT buyer quantity 2'],
      ['Saitex LT quantity = 1 only', 'Saitex LT quantity 1'],
    ] as const) {
      await test.step(`Leg tube = Yes, refuse both quantities, then give ${label}`, async () => {
        await startNoTechpack(ai);
        await answerUntil(ai, /leg tube/i);
        await ai.answerCurrentQuestion({ yesNo: 'Yes' });
        // With neither quantity the assistant stays on the leg tube.
        await ai.sendAndWaitForReply('skip both quantities');
        await expect(ai.locators.stillNeededStep(0, 5)).toBeVisible();
        expect(await ai.currentQuestion()).toMatch(/leg tube|LT|quantit/i);
        // Either quantity on its own is enough.
        await ai.typeAnswerAndContinue(answer);
        expect(await ai.currentQuestion()).not.toMatch(/leg tube|LT /i);
        await expect(ai.locators.draftStyleStep(0, 5)).toContainText(/Yes/);
      });
    }
  });

  test('TC:15 Verify reference garment needs an image and 3D needs date/time and note', async ({
    sampleRequestAiAssistantPage: ai,
  }) => {
    test.setTimeout(420_000);
    await allure.tms('https://app.clickup.com/t/z941abwhhc', 'TC:15 (ClickUp)');
    await test.step('Reference garment and 3D are always asked (no techpack here)', async () => {
      await startNoTechpack(ai);
      await answerUntil(ai, /reference garment/i);
    });
    await test.step('Reference garment = Yes without an image: it does not move on', async () => {
      await ai.answerCurrentQuestion({ yesNo: 'Yes' }).catch(() => undefined);
      await ai.sendAndWaitForReply('no image');
      await expect(ai.locators.stillNeededStep(0, 6)).toBeVisible();
      expect(await ai.currentQuestion()).not.toMatch(/3D view|costing|own this request/i);
    });
  });

  test('TC:15 (attach the image, and the 3D date/time + note part)', async () => {
    await allure.tms('https://app.clickup.com/t/z941abwhhc', 'TC:15 (ClickUp)');
    test.fixme(
      true,
      'Image upload for the reference garment was not explored on dev yet; 3D is deferred per demo feedback (the TC says to skip it until it ships).',
    );
  });

  test('TC:16 Verify costing is asked at the end and needs at least one style when Yes', async ({
    sampleRequestAiAssistantPage: ai,
  }) => {
    test.setTimeout(420_000);
    await allure.tms('https://app.clickup.com/t/z941abwhhf', 'TC:16 (ClickUp)');
    let asked: AnsweredQuestion[] = [];
    await test.step('Costing is asked after all style questions, near the end', async () => {
      await startNoTechpack(ai);
      asked = await answerUntil(ai, /costing/i);
      for (const re of [/leg tube/i, /3D view/i, /pieces of each size/i]) {
        expect(indexOfTopic(asked, re), `${re} should come before costing`).toBeGreaterThanOrEqual(
          0,
        );
      }
    });
    await test.step('Yes: the style is shown as requiring costing in the draft', async () => {
      await ai.answerCurrentQuestion({ yesNo: 'Yes' });
      await expect(ai.locators.draftStyleStep(0, 8)).toContainText(/Yes/);
    });
  });

  test('TC:16 ("which style(s)?" with two styles part)', async () => {
    await allure.tms('https://app.clickup.com/t/z941abwhhf', 'TC:16 (ClickUp)');
    test.fixme(
      true,
      'Needs a 2-style conversation; dev asks costing per style ("And a costing request for this style?"), so "Yes without naming a style" has no single request-level question to answer — BA to confirm alongside TC:25.',
    );
  });

  test('TC:17 Verify the closing ownership question defaults to the signed-in user', async ({
    sampleRequestAiAssistantPage: ai,
  }) => {
    test.setTimeout(420_000);
    await allure.tms('https://app.clickup.com/t/z941abwhhk', 'TC:17 (ClickUp)');
    test.fixme(
      true,
      'Candidate bug, not filed yet (dev 2026-12-11): the closing ownership question lists users outside the Merchandising roles (same as spec 03 TC:2).',
    );
    let owners: string[] = [];
    await test.step('Ownership is the closing question and defaults to the signed-in user', async () => {
      await startNoTechpack(ai);
      await answerUntil(ai, /own this request/i, 25);
      expect(await ai.currentQuestion()).toMatch(/defaults to you/i);
      await ai.expectDraftHeaderContains('Alice Planner');
      owners = await ai.openAskDropdownOptions();
      await ai.closeDropdown();
      expect(owners).toContain('Alice Planner');
    });
    await test.step('A different permitted user is accepted as owner', async () => {
      const other = owners.find((o) => o && o !== 'Alice Planner');
      test.skip(!other, 'Only one owner is offered on dev');
      await ai.pickAskOption(other!);
      await ai.expectDraftHeaderContains(other!);
      await ai.expectDraftReady();
    });
  });

  test('TC:17 (a user outside the permitted roles is not accepted)', async () => {
    await allure.tms('https://app.clickup.com/t/z941abwhhk', 'TC:17 (ClickUp)');
    test.fixme(
      true,
      'Needs a known Cutting Operator (non-permitted role) user name on dev to type as owner; none is documented for automation.',
    );
  });

  test('TC:18 Verify hand-off opens the wizard pre-populated with "from TP" badges and completion %', async ({
    sampleRequestAiAssistantPage: ai,
  }) => {
    test.setTimeout(900_000);
    await allure.tms('https://app.clickup.com/t/z941abwhhm', 'TC:18 (ClickUp)');
    test.fixme(
      true,
      "Dev's AI assistant conversation changed after this suite was written (2026-12-03); on dev 2026-12-11 it asks different questions in a different order and with different controls, so this script needs updating to the new flow.",
    );
    const a = sampleTechpackPdf('tc18-a');
    const b = sampleTechpackPdf('tc18-b');
    await test.step('Two techpack styles, completed to hand-off', async () => {
      await ai.open();
      await ai.chooseCreate();
      await ai.attachToDropZone([a, b]);
      await ai.startExtraction();
      await ai.waitForExtraction(2);
      await ai.pickDidYouMean(0);
      await ai.confirmAllTechpacks();
      await ai.answerAllRemaining([], 50);
      await expect(ai.locators.draftStyle(1)).toBeVisible();
    });
    await test.step('Hand off: the wizard opens with the request pre-populated and 100% complete', async () => {
      await ai.reviewInWizard();
      await ai.expectWizardPrefilled(/Country Road/, /100% complete/);
    });
    await test.step('Both styles are present in the wizard', async () => {
      await ai.expectWizardStyleCount(2);
    });
  });

  test('TC:18 ("from TP" badges and editing a badged field part)', async () => {
    await allure.tms('https://app.clickup.com/t/z941abwhhm', 'TC:18 (ClickUp)');
    test.fixme(
      true,
      'Editing a wizard field needs the shared create-sample-request page object, which no longer matches dev (Buyer/Season are popover pickers, Step 3 is "BOM details"); the spec 03 branch is fixing it. Also: no "from TP" badge text was found on dev 2026-12-03 (see TC:4).',
    );
  });

  test('TC:19 Verify no SR is created if the chat is closed before hand-off', async ({
    sampleRequestAiAssistantPage: ai,
  }) => {
    test.setTimeout(240_000);
    await allure.tms('https://app.clickup.com/t/z941abwhhn', 'TC:19 (ClickUp)');
    // Counted per season search rather than the whole list: other suites
    // create SRs in parallel on dev, never in QUIET_SEASON.
    let before = 0;
    const season = QUIET_SEASON;
    await test.step('Note the SR count for the season used', async () => {
      before = await ai.countRequestsMatching(season);
    });
    await test.step('Answer several questions, then close the chat before hand-off', async () => {
      await startNoTechpack(ai, season);
      await ai.answerCurrentQuestion();
      await ai.answerCurrentQuestion();
      await ai.closeToList();
    });
    await test.step('No new SR: the count is unchanged', async () => {
      expect(await ai.countRequestsMatching(season)).toBe(before);
    });
  });

  test('TC:20 Verify no SR is created at hand-off until the wizard review is saved', async ({
    sampleRequestAiAssistantPage: ai,
    page,
  }) => {
    test.setTimeout(480_000);
    await allure.tms('https://app.clickup.com/t/z941abwhhp', 'TC:20 (ClickUp)');
    const before = await ai.countRequestsMatching(QUIET_SEASON);
    await test.step('Complete a conversation and hand off to the wizard', async () => {
      await startNoTechpack(ai, QUIET_SEASON);
      await ai.answerAllRemaining();
      await ai.reviewInWizard();
    });
    await test.step('No SR exists while the wizard is open but unsaved (checked in another tab)', async () => {
      const other = new SampleRequestAiAssistantPage(await page.context().newPage());
      expect(await other.countRequestsMatching(QUIET_SEASON)).toBe(before);
    });
    await test.step('Close the wizard without saving: still no SR', async () => {
      await ai.cancelWizard();
      expect(await ai.countRequestsMatching(QUIET_SEASON)).toBe(before);
    });
  });

  test('TC:21 Verify the saved SR has Raised via = AI assistant and matches a manual SR', async ({
    sampleRequestAiAssistantPage: ai,
  }) => {
    test.setTimeout(480_000);
    await allure.tms('https://app.clickup.com/t/z941abwhhq', 'TC:21 (ClickUp)');
    test.fixme(
      true,
      "Dev's AI assistant conversation changed after this suite was written (2026-12-03); on dev 2026-12-11 it asks different questions in a different order and with different controls, so this script needs updating to the new flow.",
    );
    let id = '';
    await test.step('Complete a conversation (all Active values), tagged QA-AUTO, and save', async () => {
      await startNoTechpack(ai);
      await ai.answerAllRemaining([
        { match: /anything else from the buyer/i, typed: `Art style: ${QA_TAG}` },
      ]);
      // Never save an untagged SR: SRs can't be deleted.
      await expect(ai.locators.draftStyleStep(0, 6)).toContainText('QA-AUTO');
      id = await ai.saveFromChat();
    });
    await test.step('The new SR is Active with Raised via = "AI assistant"', async () => {
      expect(id).toMatch(/^Sample_\d{4}_\d+$/);
      await ai.expectRaisedVia('AI assistant');
      await expect(ai.locators.detailMain).toContainText('Active');
    });
  });

  test('TC:21 (same structure as a manual SR + downstream triggers part)', async () => {
    await allure.tms('https://app.clickup.com/t/z941abwhhq', 'TC:21 (ClickUp)');
    test.fixme(
      true,
      'Comparing with a manual SR needs the shared create-sample-request page object, which no longer matches dev (Buyer/Season popover pickers, Step 3 "BOM details"); the spec 03 branch is fixing it. Downstream Techpack/SO/Consumption tasks live in other modules.',
    );
  });

  test('TC:22 Verify the assistant uses the same FloorOS UI components as Manual Entry', async ({
    sampleRequestAiAssistantPage: ai,
  }) => {
    test.setTimeout(180_000);
    await allure.tms('https://app.clickup.com/t/z941abwhhr', 'TC:22 (ClickUp)');
    await ai.open();
    await ai.startWithoutTechpack();
    await test.step("The middle column uses the wizard's own Request details block", async () => {
      await ai.expectSharedRequestHeader();
    });
    await test.step('Dropdowns end with "Not in the list? Create the master value"', async () => {
      const options = await ai.openAskDropdownOptions();
      await ai.closeDropdown();
      expect(options.at(-1)).toMatch(/^Not in the list\? Create the master value/);
    });
    await test.step('Manual Entry renders the same Request details block', async () => {
      await ai.openManualEntry();
      await ai.expectSharedRequestHeader();
    });
  });

  test('TC:23 Verify the guided layout: greeting with three ways in, drop zone, Start extraction and three columns', async ({
    sampleRequestAiAssistantPage: ai,
  }) => {
    test.setTimeout(300_000);
    await allure.tms('https://app.clickup.com/t/z941abzue8', 'TC:23 (ClickUp)');
    await test.step('Greeting offers three ways in', async () => {
      await ai.open();
    });
    await test.step('Drop zone with Start extraction (disabled until a file is added)', async () => {
      await ai.chooseCreate();
      await ai.expectDropZone();
      expect(await ai.dropZoneAccept()).toMatch(/\.pdf.*\.xlsx/);
      await ai.attachToDropZone([sampleTechpackPdf('tc23')]);
      await ai.expectStartExtractionEnabled();
    });
    await test.step('After extraction: conversation | techpack/style cards | Still needed', async () => {
      await ai.startExtraction();
      await ai.waitForExtraction(1);
      await expect(ai.locators.conversation).toBeVisible();
      await expect(ai.locators.currentStep).toBeVisible();
      await expect(ai.locators.confirmTechpacksFirstNote).toBeVisible();
      await ai.confirmAllTechpacks();
      await ai.expectStage();
    });
  });

  test("TC:24 Verify a style's remaining steps are asked together, not one wizard step per turn", async ({
    sampleRequestAiAssistantPage: ai,
  }) => {
    test.setTimeout(420_000);
    await allure.tms('https://app.clickup.com/t/z941abzueb', 'TC:24 (ClickUp)');
    test.fixme(
      true,
      "Dev's AI assistant conversation changed after this suite was written (2026-12-03); on dev 2026-12-11 it asks different questions in a different order and with different controls, so this script needs updating to the new flow.",
    );
    let asked: AnsweredQuestion[] = [];
    await test.step('After confirming the file, count the turns to collect the rest', async () => {
      await ai.open();
      await ai.chooseCreate();
      await ai.attachToDropZone([sampleTechpackPdf('tc24')]);
      await ai.startExtraction();
      await ai.waitForExtraction(1);
      await ai.pickDidYouMean(0);
      await ai.confirmAllTechpacks();
      asked = await ai.answerAllRemaining();
    });
    await test.step('BUG: Style details are asked one field per turn (not filed yet)', async () => {
      // 6+ Style details fields (style, deliverable, product, sample, wash,
      // wash code, fabric, buyer date) each took their own turn on dev.
      const styleDetailTurns = asked.filter((a) =>
        /style number|being delivered|product group|type of sample|wash|main fabric|buyer need/i.test(
          a.question,
        ),
      ).length;
      expect(styleDetailTurns).toBeLessThanOrEqual(2);
    });
  });

  test('TC:25 Verify one answer can apply to every style (buyer date, leg tube, reference garment, 3D, costing)', async () => {
    await allure.tms('https://app.clickup.com/t/z941abzued', 'TC:25 (ClickUp)');
    test.fixme(
      true,
      'BA open point (subtask 08, design doc section 7): one answer per request vs per style — the TC says to confirm the expected behaviour before running.',
    );
  });

  test('TC:26 Verify questions show controls in the chat bubble (chips, date, number) and grids/files stay in the middle', async ({
    sampleRequestAiAssistantPage: ai,
  }) => {
    test.setTimeout(420_000);
    await allure.tms('https://app.clickup.com/t/z941abzuee', 'TC:26 (ClickUp)');
    test.fixme(
      true,
      "Dev's AI assistant conversation changed after this suite was written (2026-12-03); on dev 2026-12-11 it asks different questions in a different order and with different controls, so this script needs updating to the new flow.",
    );
    const seen = new Map<string, string>();
    await test.step("Walk the plan and note each question's control", async () => {
      await startNoTechpack(ai);
      for (let i = 0; i < 25 && (await ai.hasOpenQuestion()); i++) {
        const kind = await ai.currentControl();
        const q = await ai.currentQuestion();
        if (/pieces of each size/i.test(q)) {
          await test.step('Size grid shows in the middle column', async () => {
            await ai.expectCurrentStepShows('Build the size breakdown');
          });
        }
        seen.set(q, kind);
        await ai.answerCurrentQuestion();
      }
    });
    await test.step('Yes/No questions show Yes/No chips', async () => {
      expect([...seen].find(([q]) => /leg tube/i.test(q))?.[1]).toBe('yesno');
    });
    await test.step("Master-backed questions show the master's options", async () => {
      expect(['chip', 'dropdown', 'lookup']).toContain(
        [...seen].find(([q]) => /being delivered/i.test(q))?.[1],
      );
      expect(['chip', 'dropdown', 'lookup']).toContain(
        [...seen].find(([q]) => /type of sample/i.test(q))?.[1],
      );
    });
    await test.step('Date questions show a date field', async () => {
      expect([...seen].find(([q]) => /buyer need the samples/i.test(q))?.[1]).toBe('date');
    });
  });

  test("TC:27 Verify the review-stage master panel handles techpack values the masters don't hold (Did you mean / pick / Create it / open master)", async ({
    sampleRequestAiAssistantPage: ai,
  }) => {
    test.setTimeout(300_000);
    await allure.tms('https://app.clickup.com/t/z941abzuef', 'TC:27 (ClickUp)');
    await test.step('Drop the techpack and start extraction: unmatched values are listed', async () => {
      await ai.open();
      await ai.chooseCreate();
      await ai.attachToDropZone([sampleTechpackPdf('tc27')]);
      await ai.startExtraction();
      await ai.waitForExtraction(1);
      const rows = (await ai.unmatchedValueRows()).join(' | ');
      // Buyer, Season, Style code and Fabric are all named in the file but
      // not exact master values.
      for (const field of ['Buyer', 'Season', 'Style code', 'Fabric'])
        expect(rows).toContain(field);
    });
    await test.step('The buyer shows a "Did you mean" candidate from the master', async () => {
      await expect(ai.locators.didYouMeanCandidates.first()).toBeVisible();
    });
    await test.step('Picking it places it on the techpack only — not in the draft yet', async () => {
      const name = await ai.pickDidYouMean(0);
      await ai.expectDraftHeaderContains(/Buyer\s*-/);
      await test.step('After confirming the file it enters the draft as the master record', async () => {
        await ai.confirmAllTechpacks();
        await ai.expectDraftHeaderContains(name);
      });
    });
  });

  test('TC:27 (Create it / master-request part)', async () => {
    await allure.tms('https://app.clickup.com/t/z941abzuef', 'TC:27 (ClickUp)');
    test.fixme(
      true,
      '"Create them" writes real Buyer/Season/Style/Fabric master values on shared dev; not automated without agreed QA-tagged master data. Note: dev offers one per-file "Create them" / "Skip them", not a per-row "Create it".',
    );
  });

  test('TC:28 Verify skipping a mandatory master value keeps it on Still needed and blocks Draft ready', async ({
    sampleRequestAiAssistantPage: ai,
  }) => {
    test.setTimeout(300_000);
    await allure.tms('https://app.clickup.com/t/z941abzuem', 'TC:28 (ClickUp)');
    await test.step('Skip the unmatched values (buyer included) and confirm the file', async () => {
      await ai.open();
      await ai.chooseCreate();
      await ai.attachToDropZone([sampleTechpackPdf('tc28')]);
      await ai.startExtraction();
      await ai.waitForExtraction(1);
      await ai.skipUnmatchedMasters(0);
      await ai.confirmAllTechpacks();
    });
    await test.step('Buyer stays empty and stays on Still needed', async () => {
      await ai.expectDraftHeaderContains(/Buyer\s*-/);
      await expect(ai.locators.stillNeededHeader).toContainText('Buyer and season');
    });
    await test.step('The assistant asks for the buyer; Draft ready is not available', async () => {
      await expect(ai.locators.currentAsk).toContainText(/buyer/i, { timeout: 30_000 });
      await expect(ai.locators.draftReadyHeading).toHaveCount(0);
      await expect(ai.locators.reviewInWizardButton).toHaveCount(0);
    });
  });

  test('TC:29 Verify empty fields are proposed from the latest previous request for the same style number and buyer, with the source shown', async ({
    sampleRequestAiAssistantPage: ai,
  }) => {
    test.setTimeout(300_000);
    await allure.tms('https://app.clickup.com/t/z941abzuen', 'TC:29 (ClickUp)');
    test.fixme(
      true,
      "Dev's AI assistant conversation changed after this suite was written (2026-12-03); on dev 2026-12-11 it asks different questions in a different order and with different controls, so this script needs updating to the new flow.",
    );
    let style = '';
    await test.step('Same buyer + style as a saved SR: empty step-2 fields are proposed with their source', async () => {
      await startNoTechpack(ai);
      style = (await ai.answerCurrentQuestion()).answer;
      // ACME Apparel + the first style (211B54355) already have saved SRs on
      // dev (e.g. Sample_2026_0138); the proposal applies right after the style.
      await ai.expectStyleCardMarked(0, /previous request/);
      const { entries } = await ai.openReasoning();
      expect(entries.join('\n')).toMatch(/Proposed .* from Sample_\d{4}_\d+/);
    });
    await test.step('Same style, a different buyer: nothing is proposed', async () => {
      await ai.open();
      await ai.startWithoutTechpack();
      await ai.typeAnswerAndContinue('AGOLDE');
      await ai.typeAnswerAndContinue(SEASON);
      await ai.answerStyleNumber(style);
      await expect(ai.locators.styleCard(0)).not.toContainText('previous request');
    });
  });

  test("TC:30 Verify size rows are proposed from the buyer's size template without quantities", async () => {
    await allure.tms('https://app.clickup.com/t/z941abzueq', 'TC:30 (ClickUp)');
    test.fixme(
      true,
      'Needs a buyer with a garment size template on dev; the assistant reports "This buyer has no garment size template yet" for the buyers checked (2026-12-03).',
    );
  });

  test('TC:31 Verify changing a proposed value removes its source mark', async () => {
    await allure.tms('https://app.clickup.com/t/z941abzuet', 'TC:31 (ClickUp)');
    test.fixme(
      true,
      'Changing a proposed value goes through the middle-column step editor, not explored yet; TC:29 confirms the proposals and marks this builds on.',
    );
  });

  test('TC:32 Verify a proposal never overwrites a value the user already gave', async () => {
    await allure.tms('https://app.clickup.com/t/z941abzueu', 'TC:32 (ClickUp)');
    test.fixme(
      true,
      'Needs a techpack for a style + buyer with a saved SR (D27753 / Polo) so wash level can be answered before proposals apply; with no techpack, proposals apply straight after the style number, before wash level is asked.',
    );
  });

  test('TC:33 Verify clicking a Still needed row or style-card value opens its step and leaving it resumes the plan', async ({
    sampleRequestAiAssistantPage: ai,
  }) => {
    test.setTimeout(240_000);
    await allure.tms('https://app.clickup.com/t/z941abzuev', 'TC:33 (ClickUp)');
    let style = '';
    await test.step('Click a Still needed row (Leg tube): its step opens in the middle', async () => {
      await startNoTechpack(ai);
      style = (await ai.answerCurrentQuestion()).answer;
      await ai.clickStillNeededStep(0, 5);
      await ai.expectCurrentStepShows('Is a leg tube required?');
      await expect(ai.locators.resumeButton).toBeVisible();
    });
    await test.step('Leave the step: the plan resumes without re-asking answered fields', async () => {
      await ai.leaveStep();
      expect(await ai.currentQuestion()).not.toMatch(/style number|which buyer|season/i);
      await expect(ai.locators.draftStyle(0)).toContainText(style);
    });
    await test.step('The checklist updates: Leg tube is no longer still needed', async () => {
      await expect(ai.locators.stillNeededStep(0, 5)).toHaveCount(0);
    });
  });

  test('TC:34 Verify "Reasoning – n steps" lists only actions the page took, never model prose', async ({
    sampleRequestAiAssistantPage: ai,
  }) => {
    test.setTimeout(420_000);
    await allure.tms('https://app.clickup.com/t/z941abzuex', 'TC:34 (ClickUp)');
    let reasoning = { count: 0, entries: [] as string[] };
    await test.step('Typed answers, a master match, a proposal and the MO rule, then expand Reasoning', async () => {
      await startNoTechpack(ai);
      await ai.answerAllRemaining();
      reasoning = await ai.openReasoning();
    });
    await test.step('Entries are page actions only (read / matched / recorded / applied / proposed)', async () => {
      for (const e of reasoning.entries) {
        expect(e).toMatch(
          /^\d+\. (Read|Matched|Recorded|Applied|Proposed|Placed|Skipped|Created)\b/,
        );
      }
    });
    await test.step('The count n matches the entries listed', async () => {
      expect(reasoning.entries.length).toBe(reasoning.count);
    });
  });
});
