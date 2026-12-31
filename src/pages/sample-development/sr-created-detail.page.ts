import { type Page, expect } from '@playwright/test';
import { BasePage } from '../base.page';
import { MODULES } from '../../config/modules';
import { SrCreatedDetailLocators } from '../../locators/sample-development/sr-created-detail.locators';

/**
 * A saved Sample Request's page — what the manual wizard opens after
 * "Yes, submit" (confirmed live 2026-12-03). Read-only: header status badge,
 * headline stats, Request / Techpacks / Style details / BOM / Sizes /
 * Options cards and the Downstream status list. Owned by the Sample
 * Development QA; locators in SrCreatedDetailLocators (`this.locators`).
 */
export class SrCreatedDetailPage extends BasePage {
  readonly locators: SrCreatedDetailLocators;

  constructor(page: Page) {
    super(page);
    this.locators = new SrCreatedDetailLocators(page);
  }

  async open(sampleRequestId: string): Promise<void> {
    await this.gotoAuthenticated(
      `${MODULES['sample-development'].path}/sample-requests/${sampleRequestId}`,
    );
    await this.expectLoaded();
  }

  async expectLoaded(): Promise<void> {
    await expect(this.locators.status).toBeVisible({ timeout: 45_000 });
    await expect(this.locators.section('Request')).toBeVisible();
  }

  /** A field's value, whitespace-collapsed; the first match (the Request card / first style). */
  async field(label: string): Promise<string> {
    return (await this.locators.field(label).first().innerText()).replace(/\s+/g, ' ').trim();
  }

  /** Every value shown for a label — one per style card on a multi-style request. */
  async fieldValues(label: string): Promise<string[]> {
    return (await this.locators.field(label).allInnerTexts()).map((t) =>
      t.replace(/\s+/g, ' ').trim(),
    );
  }

  async stat(label: string): Promise<string> {
    return (await this.locators.stat(label).innerText()).trim();
  }

  /** Shows one style's cards (Techpacks, Style details, Sizes, Options) on a multi-style SR. */
  async openStyle(code: string): Promise<void> {
    await this.locators.styleSwitch(code).click();
    await expect(this.locators.styleSwitch(code)).toHaveAttribute('aria-pressed', 'true');
    await expect(this.locators.field('Style number').first()).toHaveText(code);
  }

  async statusText(): Promise<string> {
    return (await this.locators.status.innerText()).trim();
  }

  async downstreamStages(): Promise<string[]> {
    return (await this.locators.downstreamItems.allInnerTexts()).map((t) =>
      t.replace(/\s+/g, ' ').trim(),
    );
  }

  async pageText(): Promise<string> {
    return (await this.locators.root.innerText()).replace(/\s+/g, ' ');
  }
}
