# CRM — Mention notifications (Marked Trend comment, Manager's review)

- **Rule (confirmed with the user, 2026-12-09):** CRM sends an in-app and an email notification **only** in two
  cases: a user @mentioned in a comment on a Marked Trend, and a user @mentioned in a Manager's review on Lead
  Qualification. No other CRM action (customer / contact create, activate, deactivate, Key Meeting Notes,
  Notify Internally, Log a Communication, stage conversions, social-media leads, external events) sends one.
- **Test-case set:** _not uploaded yet_
- **Source:** dev (https://dev.flooros.app), explored 2026-12-09
- **Automated in:** [`tests/regression/crm/40-crm-mention-notifications.spec.ts`](../../tests/regression/crm/40-crm-mention-notifications.spec.ts)
- **Page objects:** [`marked-trends.page.ts`](../../src/pages/crm/marked-trends.page.ts),
  [`crm-notifications.page.ts`](../../src/pages/crm/crm-notifications.page.ts),
  [`lead-qualification.page.ts`](../../src/pages/crm/lead-qualification.page.ts)

## Test data needed

| Data                                                | Purpose                                                |
| --------------------------------------------------- | ------------------------------------------------------ |
| Any post in CRM → Marked Trends                     | Where the QA-AUTO comments are posted (TC:1–3)         |
| A new QA-AUTO Customer at CRM Stage Lead            | Where the QA-AUTO Manager's reviews are saved (TC:4–6) |
| The signed-in user (Alice Planner) mentions herself | So the notification lands in a feed the test can read  |

## Functional requirements

- FR-1: An @mention in a Marked Trend comment sends the mentioned user an in-app notification and an email:
  "<actor> Mentioned you in a comment on a Marked Trend in CRM in Floor OS posted by @<author>".
- FR-2: An @mention in a Manager's review sends the mentioned user an in-app notification and an email:
  "<actor> Mentioned you in Lead Qualification for the Customer <name> in CRM in Floor OS".
- FR-3: Each notification links to its record: the Marked Trend, or the Customer's Lead Qualification tab.
- FR-4: A comment or a review that mentions nobody sends no notification.

## Test cases

| #    | Test case                                                                                               | Type     | Steps                                                                                                                                                                                                                                               | Expected result                                                                                                                                                                                                                                             | ClickUp        | Automated |
| ---- | ------------------------------------------------------------------------------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | --------- |
| TC:1 | Verify an @Mention in a Marked Trend Comment Notifies the Mentioned User In-App and by Email (Positive) | Positive | 1. Open **CRM → Marked Trends** and open a post.<br>2. In **Comments**, type **@** and the first letters of a user, and pick the user from the list.<br>3. Type a comment and click **Post comment**.                                               | • The comment is listed under Comments.<br>• The mentioned user gets an in-app notification **"<actor> Mentioned you in a comment on a Marked Trend in CRM in Floor OS posted by @<author>"**.<br>• The mentioned user gets the same notification by email. | _not uploaded_ | Yes       |
| TC:2 | Verify the Marked Trend Mention Notification Opens the Trend (Positive)                                 | Positive | 1. Post a Marked Trend comment that @mentions a user (as in TC:1).<br>2. As that user, open the notification bell and click the notification.                                                                                                       | • The same Marked Trend opens.<br>• The comment is shown under Comments.                                                                                                                                                                                    | _not uploaded_ | Yes       |
| TC:3 | Verify a Marked Trend Comment Without a Mention Sends No Notification (Negative)                        | Negative | 1. Open a post in **CRM → Marked Trends**.<br>2. Post a comment that mentions nobody.                                                                                                                                                               | • The comment is listed under Comments.<br>• No in-app or email notification is sent.                                                                                                                                                                       | _not uploaded_ | Yes       |
| TC:4 | Verify an @Mention in a Manager's Review Notifies the Mentioned User In-App and by Email (Positive)     | Positive | 1. Open a Customer at CRM Stage **Lead** → **Lead Qualification**.<br>2. Pick a **Department** and a **Manager's score**.<br>3. In **Manager's review**, type **@** and the first letters of a user, pick the user, add text.<br>4. Click **Save**. | • The review is saved and listed.<br>• The mentioned user gets an in-app notification **"<actor> Mentioned you in Lead Qualification for the Customer <name> in CRM in Floor OS"**.<br>• The mentioned user gets the same notification by email.            | _not uploaded_ | Yes       |
| TC:5 | Verify the Manager's Review Mention Notification Opens the Customer's Lead Qualification Tab (Positive) | Positive | 1. Save a Manager's review that @mentions a user (as in TC:4).<br>2. As that user, open the notification bell and click the notification.                                                                                                           | • The Customer opens on its **Lead Qualification** tab.<br>• The review is shown.                                                                                                                                                                           | _not uploaded_ | Yes       |
| TC:6 | Verify a Manager's Review Without a Mention Sends No Notification (Negative)                            | Negative | 1. Open a Customer at CRM Stage **Lead** → **Lead Qualification**.<br>2. Save a Manager's review that mentions nobody.                                                                                                                              | • The review is saved and listed.<br>• No in-app or email notification is sent.                                                                                                                                                                             | _not uploaded_ | Yes       |

## Notes

- The automation reads the email side from the notification itself: the notification service's record lists the
  email recipients (`recipientEmails`) and the service emails exactly those addresses. No mailbox is read.
- Dev 2026-12-09: the review form's **Manager** is now a read-only field holding the signed-in user (it used to be
  a picker).
- Digit runs in a Customer name are masked as **[phone]** in the notification text (e.g. "QA-AUTO Mention LQ
  [phone]"), so the automation uses names without long digit runs.
