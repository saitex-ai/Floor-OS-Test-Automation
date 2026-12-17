import { type Locator, type Page } from '@playwright/test';

/**
 * Raw element locators for a facility's read-only detail page
 * (/planning/master-data/facilities/<CODE>): header, field grid, the
 * "From its work centres" tiles, the Areas table and "Departments running
 * here". No actions or assertions here, see facility-detail.page.ts.
 */
export class FacilityDetailLocators {
  readonly allFacilitiesLink: Locator;
  readonly title: Locator;
  readonly editButton: Locator;
  readonly rollUpHeading: Locator;
  readonly linesValue: Locator;
  readonly headsValue: Locator;
  readonly areasHeading: Locator;
  readonly areasTable: Locator;
  readonly areasSearch: Locator;
  readonly areasEmptyRow: Locator;
  readonly areasNoMatch: Locator;
  readonly areasNote: Locator;
  readonly departmentsHeading: Locator;
  readonly noDepartmentsText: Locator;
  readonly departmentsReadOnlyNote: Locator;
  readonly rulesBanner: Locator;
  readonly retiredBadge: Locator;

  constructor(private readonly page: Page) {
    const main = page.getByRole('main').last();
    this.allFacilitiesLink = page.getByRole('link', { name: 'All facilities' });
    this.title = page.getByRole('heading', { level: 1 });
    this.editButton = page.getByRole('button', { name: 'Edit facility' });
    this.rollUpHeading = page.getByRole('heading', {
      name: 'From its work centres - derived, never stored',
    });
    this.linesValue = page.getByRole('definition').nth(0);
    this.headsValue = page.getByRole('definition').nth(1);
    this.areasHeading = page.getByRole('heading', { name: /^Areas \(\d+\)$/, level: 3 });
    this.areasTable = page.getByRole('table', { name: /^Areas \(\d+\)$/ });
    this.areasSearch = page.getByRole('searchbox', { name: 'Search areas...' });
    this.areasEmptyRow = page.getByRole('row', {
      name: 'No areas yet. Add them on Edit facility.',
    });
    this.areasNoMatch = this.areasTable.getByRole('row').filter({ hasText: /^No areas match/ });
    this.areasNote = page.getByText(/^An area's code is assigned within the facility/);
    this.departmentsHeading = page.getByRole('heading', { name: 'Departments running here' });
    this.noDepartmentsText = page.getByText('No department runs in this facility yet.');
    this.departmentsReadOnlyNote = page.getByText(
      'Read-only - which facilities a department runs in is set on the department.',
    );
    this.rulesBanner = page.getByText(/^One operator per facility\./);
    this.retiredBadge = main.getByText('Retired', { exact: true }).first();
  }

  /** The value text under a field label in the grid (labels are plain text, not form controls). */
  term(name: 'Lines' | 'Standard heads'): Locator {
    return this.page.getByRole('term').filter({ hasText: new RegExp(`^${name}$`) });
  }

  /** A field's info button, whose accessible name is the field's help text. */
  help(text: RegExp): Locator {
    return this.page.getByRole('button', { name: text });
  }

  /** Area table body rows (header row excluded). */
  areaRows(): Locator {
    return this.areasTable.getByRole('rowgroup').nth(1).getByRole('row');
  }

  areaRow(text: string): Locator {
    return this.areaRows().filter({ hasText: text });
  }

  /** Real area rows (code like FAC-0017-A01) — not the empty/no-match row or loading placeholders. */
  areaDataRows(): Locator {
    return this.areaRows().filter({ hasText: /-A\d{2}/ });
  }

  /** Blank placeholder rows the table shows while its areas load. */
  areaLoadingRows(): Locator {
    return this.areaRows().filter({ hasNotText: /\S/ });
  }

  areaColumnHeaders(): Locator {
    return this.areasTable.getByRole('columnheader');
  }

  /** Any control inside the Departments running here section, from its heading to the read-only note. */
  departmentsSectionButtons(): Locator {
    return this.departmentsHeading
      .locator('xpath=..')
      .getByRole('button')
      .or(this.departmentsHeading.locator('xpath=..').getByRole('textbox'));
  }
}
