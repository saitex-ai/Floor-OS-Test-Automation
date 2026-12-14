import { type Page, type Request, expect } from '@playwright/test';
import { BasePage } from '../base.page';
import { CrmNotificationsLocators } from '../../locators/crm/crm-notifications.locators';

/** One item of GET /api/notification/notifications. */
export interface AppNotification {
  id: string;
  type_key: string;
  payload: Record<string, unknown> & { recipientEmails?: string[] };
  rendered_summary: string;
  read_at: string | null;
  created_at: string;
}

/** The ids already in the signed-in user's feed at some moment (see mark()). */
export type NotificationMark = ReadonlySet<string>;

/**
 * The two CRM notifications that exist. Since the 2026-12-08 dev build CRM
 * sends an in-app + email notification ONLY when a user is @mentioned in a
 * comment on a Marked Trend, or in a Manager's review on Lead Qualification.
 * Every other CRM action (customer / contact create, activate, deactivate,
 * Key Meeting Notes, Log a Communication, stage conversions, ...) sends none.
 */
export const CRM_MENTION_TYPES = {
  trendComment: 'crm.social_trend.comment_mentioned',
  managersReview: 'crm.qualification_review.mentioned',
} as const;

const MENTION_TYPE_KEYS: readonly string[] = Object.values(CRM_MENTION_TYPES);

/**
 * How long to wait for a notification that should NOT come before calling it absent.
 *
 * A fixed wait is deliberate here: an absence can't be polled for, because there
 * is no event to wait on. Notifications are written asynchronously by the
 * notification service after the action's API has already returned, so checking
 * straight away would pass even if a wrong notification turned up a few seconds
 * later. 20 s is a margin, not a measured delivery time. The positive check
 * (`expectMentionNotification`) polls instead and returns as soon as the row
 * appears. Shorten this once delivery times on dev/UAT are measured and reliably
 * lower.
 */
const SETTLE_MS = 20_000;

/**
 * The signed-in user's notifications, read from the notification service and
 * from the shell's bell. The feed's API needs the app's bearer token, which
 * this captures from the app's own /api/ requests (a plain page.request call
 * gets 401). The email half of a notification is the payload's
 * recipientEmails: the service sends the email to exactly those addresses.
 * Confirmed live on dev, 2026-12-09.
 */
export class CrmNotificationsPage extends BasePage {
  readonly locators: CrmNotificationsLocators;
  private authorization = '';

  constructor(page: Page) {
    super(page);
    this.locators = new CrmNotificationsLocators(page);
    page.on('request', (r: Request) => {
      const auth = r.headers()['authorization'];
      if (auth && r.url().includes('/api/')) this.authorization = auth;
    });
  }

  private async token(): Promise<string> {
    if (this.authorization) return this.authorization;
    // Nothing captured yet on this tab: load CRM once in a second tab of the
    // same session, so the test's own page is left where it is.
    const tab = await this.page.context().newPage();
    try {
      const [request] = await Promise.all([
        tab.waitForRequest((r) => r.url().includes('/api/') && !!r.headers()['authorization'], {
          timeout: 60_000,
        }),
        tab.goto('/crm'),
      ]);
      this.authorization = request.headers()['authorization']!;
    } finally {
      await tab.close();
    }
    return this.authorization;
  }

  /** The newest `limit` notifications of the signed-in user. */
  async list(limit = 100): Promise<AppNotification[]> {
    const response = await this.page.request.get(`/api/notification/notifications?limit=${limit}`, {
      headers: { authorization: await this.token() },
    });
    expect(response.status(), 'GET /api/notification/notifications').toBe(200);
    return ((await response.json()) as { items: AppNotification[] }).items;
  }

  /**
   * Remembers what is in the feed now. Later checks look only at items that
   * arrive after it, by id, so the machine's clock never matters.
   */
  async mark(): Promise<NotificationMark> {
    return new Set((await this.list()).map((n) => n.id));
  }

  /** CRM notifications that arrived after `mark`. */
  async crmSince(mark: NotificationMark): Promise<AppNotification[]> {
    return (await this.list()).filter((n) => n.type_key.startsWith('crm.') && !mark.has(n.id));
  }

  /**
   * After the settle time, no CRM notification other than a mention arrived
   * after `mark`. Mentions are ignored here because other tests running in
   * parallel as the same user may @mention them legitimately.
   */
  async expectNoCrmNotificationSince(mark: NotificationMark, settleMs = SETTLE_MS): Promise<void> {
    await this.page.waitForTimeout(settleMs);
    const unexpected = (await this.crmSince(mark)).filter(
      (n) => !MENTION_TYPE_KEYS.includes(n.type_key),
    );
    expect(
      unexpected.map((n) => `${n.type_key}: ${n.rendered_summary}`),
      'CRM notifies only on Marked Trend comment mentions and Manager’s review mentions',
    ).toEqual([]);
  }

  /** After the settle time, no `typeKey` notification matching `match` arrived after `mark`. */
  async expectNoMentionSince(
    mark: NotificationMark,
    typeKey: string,
    match: (n: AppNotification) => boolean,
    settleMs = SETTLE_MS,
  ): Promise<void> {
    await this.page.waitForTimeout(settleMs);
    const found = (await this.crmSince(mark)).filter((n) => n.type_key === typeKey && match(n));
    expect(
      found.map((n) => n.rendered_summary),
      `no ${typeKey} notification`,
    ).toEqual([]);
  }

  /**
   * A `typeKey` notification matching `match` arrives after `mark` (≤60 s),
   * is emailed to `recipientEmail` (payload.recipientEmails), reads `summary`
   * and shows in the bell's popover. Returns it.
   */
  async expectMentionNotification(opts: {
    mark: NotificationMark;
    typeKey: string;
    recipientEmail: string;
    summary: string | RegExp;
    match: (n: AppNotification) => boolean;
  }): Promise<AppNotification> {
    let hit: AppNotification | undefined;
    await expect
      .poll(
        async () => {
          hit = (await this.crmSince(opts.mark)).find(
            (n) => n.type_key === opts.typeKey && opts.match(n),
          );
          return !!hit;
        },
        { message: `a ${opts.typeKey} notification arrives`, timeout: 60_000, intervals: [3_000] },
      )
      .toBe(true);
    expect(hit!.payload.recipientEmails, 'emailed to the mentioned user').toContain(
      opts.recipientEmail,
    );
    if (typeof opts.summary === 'string') expect(hit!.rendered_summary).toBe(opts.summary);
    else expect(hit!.rendered_summary).toMatch(opts.summary);
    // A reload picks up anything the stream delivered while the page was busy.
    await this.page.reload();
    await this.openBell();
    await expect(this.locators.entry(opts.summary)).toBeVisible({ timeout: 30_000 });
    return hit!;
  }

  /** Opens the shell's notification popover. */
  async openBell(): Promise<void> {
    await this.locators.bellButton.click();
    await expect(this.locators.panel).toBeVisible();
  }

  /** Follows a notification's own link (payload._action.href) and returns the path. */
  async followLink(n: AppNotification): Promise<string> {
    const href = (n.payload._action as { href?: string } | undefined)?.href;
    expect(href, 'the notification carries a link').toBeTruthy();
    await this.gotoAuthenticated(href!);
    return href!;
  }
}
