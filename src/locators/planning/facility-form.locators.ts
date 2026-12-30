import { type Locator, type Page } from '@playwright/test';

/**
 * Raw element locators for the Facility form — New facility
 * (/planning/master-data/facilities/new) and Edit facility
 * (/facilities/<CODE>/edit). Two steps: Facility details, then Areas (an
 * inline table: one "new" row at the top, then one row per saved area).
 * No actions or assertions here, see src/pages/planning/facility-form.page.ts.
 */
export class FacilityFormLocators {
  readonly newHeading: Locator;
  readonly code: Locator;
  readonly name: Locator;
  readonly purpose: Locator;
  readonly site: Locator;
  readonly operator: Locator;
  readonly workingDay: Locator;
  readonly active: Locator;
  readonly addSystemLinkButton: Locator;
  readonly linkSystems: Locator;
  readonly linkIdentifiers: Locator;
  readonly removeLinkButtons: Locator;
  readonly noLinksText: Locator;
  readonly cancelButton: Locator;
  readonly backToListButton: Locator;
  readonly allFacilitiesButton: Locator;
  // Two steps like the other Planning forms: "Save & continue" creates, then Areas, then "Done".
  readonly createButton: Locator;
  readonly doneButton: Locator;
  readonly stepDetails: Locator;
  readonly stepAreas: Locator;
  readonly stepOneLabel: Locator;
  readonly stepTwoLabel: Locator;
  readonly savesInPlaceNote: Locator;
  readonly staleEditMessage: Locator;
  // Step 2 — Areas
  readonly areasHeading: Locator;
  readonly areasTable: Locator;
  readonly areasEmptyText: Locator;

  constructor(private readonly page: Page) {
    this.newHeading = page.getByRole('heading', { name: 'New facility', level: 1 });
    this.code = page.getByRole('textbox', { name: 'Facility code' });
    this.name = page.getByRole('textbox', { name: 'Facility name' });
    this.purpose = page.getByRole('textbox', { name: 'What it is for' });
    this.site = page.getByRole('combobox', { name: 'Site it stands on', exact: true });
    this.operator = page.getByRole('combobox', { name: 'Operated by', exact: true });
    this.workingDay = page.getByRole('combobox', { name: 'Working day', exact: true });
    this.active = page.getByRole('switch', { name: 'Active', exact: true });
    this.addSystemLinkButton = page.getByRole('button', { name: 'Add system link' });
    this.linkSystems = page.getByRole('textbox', { name: 'System', exact: true });
    this.linkIdentifiers = page.getByRole('textbox', { name: 'Identifier there', exact: true });
    this.removeLinkButtons = page.getByRole('button', { name: 'Remove link' });
    this.noLinksText = page.getByText('No links to other systems.');
    this.cancelButton = page.getByRole('button', { name: 'Cancel', exact: true }).last();
    this.backToListButton = page.getByRole('button', { name: 'Back to list' });
    this.allFacilitiesButton = page.getByRole('button', { name: 'All facilities' });
    this.createButton = page.getByRole('button', { name: 'Save & continue' });
    this.doneButton = page.getByRole('button', { name: 'Done', exact: true });
    const steps = page.getByRole('list', { name: 'Steps' });
    this.stepDetails = steps.getByRole('button', { name: /^Facility details/ });
    this.stepAreas = steps.getByRole('button', { name: /^Areas/ });
    this.stepOneLabel = page.getByText(/^STEP 1 OF 2 · FACILITY DETAILS$/);
    this.stepTwoLabel = page.getByText(/^STEP 2 OF 2 · AREAS$/);
    this.savesInPlaceNote = page.getByText(/^Saves in place\./);
    this.staleEditMessage = page.getByText(/changed while you were editing/i);
    this.areasHeading = page.getByRole('heading', { name: /^Areas \(\d+\)$/, level: 3 });
    this.areasTable = page.getByRole('table', { name: /^Areas \(\d+\)$/ });
    this.areasEmptyText = page.getByText(
      'No areas yet. Type the first zone inside this facility in the row above.',
    );
  }

  /** An option inside whichever combobox popover is currently open. */
  options(): Locator {
    return this.page.getByRole('option');
  }

  /** The field label's info button, whose accessible name is the field's help text. */
  help(text: RegExp): Locator {
    return this.page.getByRole('button', { name: text });
  }

  /** The step-2 row for typing a new area (its code cell reads "Auto-generated"). */
  newAreaRow(): Locator {
    return this.areasTable.getByRole('row').filter({ hasText: /^Auto-generated/ });
  }

  /** A saved area's row, by its generated code or its name. */
  areaRow(text: string): Locator {
    return this.areasTable.getByRole('row').filter({ hasText: text });
  }

  areaName(row: Locator): Locator {
    return row.getByRole('textbox', { name: 'Area name' });
  }

  areaLayout(row: Locator): Locator {
    return row.getByRole('textbox', { name: 'Layout' });
  }

  areaActive(row: Locator): Locator {
    return row.getByRole('switch', { name: 'Active' });
  }

  addAreaButton(): Locator {
    return this.newAreaRow().getByRole('button', { name: 'Add area' });
  }

  editAreaButton(row: Locator): Locator {
    return row.getByRole('button', { name: 'Edit area' });
  }

  rowButton(row: Locator, name: 'Save' | 'Cancel' | 'Clear'): Locator {
    return row.getByRole('button', { name, exact: true });
  }
}
