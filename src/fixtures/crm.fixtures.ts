import { test as base } from '@playwright/test';
import { CrmPage } from '../pages/crm/crm.page';
import { CreateCustomerPage } from '../pages/crm/create-customer.page';
import { ContactListPage } from '../pages/crm/contact-list.page';
import { CreateContactPage } from '../pages/crm/create-contact.page';
import { CustomerDetailPage } from '../pages/crm/customer-detail.page';
import { ContactDetailPage } from '../pages/crm/contact-detail.page';
import { LogCommunicationPage } from '../pages/crm/log-communication.page';
import { ContactsTabPage } from '../pages/crm/contacts-tab.page';
import { CommunicationsEmailPage } from '../pages/crm/communications-email.page';
import { QualifiedLeadToProspectPage } from '../pages/crm/qualified-lead-to-prospect.page';
import { KeyMeetingNotesPage } from '../pages/crm/key-meeting-notes.page';
import { BizDocPage } from '../pages/crm/biz-doc.page';
import { ScanCreatePage } from '../pages/crm/scan-create.page';
import { LeadQualificationPage } from '../pages/crm/lead-qualification.page';
import { ProspectToCustomerConversionPage } from '../pages/crm/prospect-to-customer-conversion.page';
import { ExternalEventsPage } from '../pages/crm/external-events.page';
import { AlertsPage } from '../pages/crm/alerts.page';
import { CustomerCommunicationPage } from '../pages/crm/customer-communication.page';
import { CustomerOverviewEditPage } from '../pages/crm/customer-overview-edit.page';
import { CrmNotificationsPage } from '../pages/crm/crm-notifications.page';
import { MarkedTrendsPage } from '../pages/crm/marked-trends.page';
import {
  SocialMediaLeadQualificationPage,
  SocialMediaListeningPage,
} from '../pages/crm/social-media-lead-qualification.page';

interface CrmFixtures {
  crmPage: CrmPage;
  createCustomerPage: CreateCustomerPage;
  contactListPage: ContactListPage;
  createContactPage: CreateContactPage;
  customerDetailPage: CustomerDetailPage;
  contactDetailPage: ContactDetailPage;
  logCommunicationPage: LogCommunicationPage;
  contactsTabPage: ContactsTabPage;
  communicationsEmailPage: CommunicationsEmailPage;
  qualifiedLeadToProspectPage: QualifiedLeadToProspectPage;
  keyMeetingNotesPage: KeyMeetingNotesPage;
  bizDocPage: BizDocPage;
  scanCreatePage: ScanCreatePage;
  leadQualificationPage: LeadQualificationPage;
  prospectToCustomerConversionPage: ProspectToCustomerConversionPage;
  /** Same page object on a SECOND browser tab (same context/session) — for cross-view checks. */
  prospectToCustomerConversionSecondTab: ProspectToCustomerConversionPage;
  externalEventsPage: ExternalEventsPage;
  alertsPage: AlertsPage;
  customerCommunicationPage: CustomerCommunicationPage;
  customerOverviewEditPage: CustomerOverviewEditPage;
  /** The signed-in user's notification feed (API + bell). */
  crmNotifications: CrmNotificationsPage;
  markedTrendsPage: MarkedTrendsPage;
  socialMediaLeadQualificationPage: SocialMediaLeadQualificationPage;
  socialMediaListeningPage: SocialMediaListeningPage;
}

/**
 * Fixture set scoped to the CRM module only. Each module gets its own
 * file on purpose — the CRM QA never needs to touch another module's
 * fixtures, and vice versa.
 */
export const test = base.extend<CrmFixtures>({
  crmPage: async ({ page }, use) => {
    await use(new CrmPage(page));
  },

  createCustomerPage: async ({ page }, use) => {
    await use(new CreateCustomerPage(page));
  },

  contactListPage: async ({ page }, use) => {
    await use(new ContactListPage(page));
  },

  createContactPage: async ({ page }, use) => {
    await use(new CreateContactPage(page));
  },

  customerDetailPage: async ({ page }, use) => {
    await use(new CustomerDetailPage(page));
  },

  contactDetailPage: async ({ page }, use) => {
    await use(new ContactDetailPage(page));
  },

  logCommunicationPage: async ({ page }, use) => {
    await use(new LogCommunicationPage(page));
  },

  contactsTabPage: async ({ page }, use) => {
    await use(new ContactsTabPage(page));
  },

  communicationsEmailPage: async ({ page }, use) => {
    await use(new CommunicationsEmailPage(page));
  },

  qualifiedLeadToProspectPage: async ({ page }, use) => {
    await use(new QualifiedLeadToProspectPage(page));
  },

  keyMeetingNotesPage: async ({ page }, use) => {
    await use(new KeyMeetingNotesPage(page));
  },

  bizDocPage: async ({ page }, use) => {
    await use(new BizDocPage(page));
  },

  scanCreatePage: async ({ page }, use) => {
    await use(new ScanCreatePage(page));
  },

  leadQualificationPage: async ({ page }, use) => {
    await use(new LeadQualificationPage(page));
  },

  prospectToCustomerConversionPage: async ({ page }, use) => {
    await use(new ProspectToCustomerConversionPage(page));
  },

  prospectToCustomerConversionSecondTab: async ({ context }, use) => {
    const secondTab = await context.newPage();
    await use(new ProspectToCustomerConversionPage(secondTab));
    await secondTab.close();
  },

  externalEventsPage: async ({ page }, use) => {
    await use(new ExternalEventsPage(page));
  },

  alertsPage: async ({ page }, use) => {
    await use(new AlertsPage(page));
  },

  customerCommunicationPage: async ({ page }, use) => {
    await use(new CustomerCommunicationPage(page));
  },

  customerOverviewEditPage: async ({ page }, use) => {
    await use(new CustomerOverviewEditPage(page));
  },

  crmNotifications: async ({ page }, use) => {
    await use(new CrmNotificationsPage(page));
  },

  markedTrendsPage: async ({ page }, use) => {
    await use(new MarkedTrendsPage(page));
  },

  socialMediaLeadQualificationPage: async ({ page }, use) => {
    await use(new SocialMediaLeadQualificationPage(page));
  },

  socialMediaListeningPage: async ({ page }, use) => {
    await use(new SocialMediaListeningPage(page));
  },
});

export { expect } from '@playwright/test';
