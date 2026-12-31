import { type Locator, type Page } from '@playwright/test';

/**
 * Raw element locators for the BOM detail page's materials redesign (uat
 * since 2026-11-11): "Add material", product lines with "Variants &
 * consumption", the "Items Confirmed" step and the Costing Approve
 * blockers. No actions or assertions here — see
 * src/pages/bom/bom-materials.page.ts.
 *
 * Confirmed live on uat, 2026-12-07.
 */
export class BomMaterialsLocators {
  readonly addMaterialButton: Locator;
  readonly itemsConfirmedButton: Locator;
  readonly costingApproveButton: Locator;
  readonly createCostingRequestButton: Locator;
  /** "4 issues block Costing Approve" / "1 issue blocks Costing Approve". */
  readonly costingApproveBlockers: Locator;
  /** Expands the blockers into "Product line issues". */
  readonly resolveAllButton: Locator;
  readonly blockerList: Locator;
  /** "BOM locked — snapshot v0." once Costing Approve has run. */
  readonly lockedBanner: Locator;
  readonly itemsTable: Locator;

  // "Add material" dialog
  readonly addMaterialDialog: Locator;
  readonly materialSearch: Locator;
  readonly materialCategory: Locator;
  /**
   * The settings row that opens under a picked material: Colour buttons,
   * "Changes with" radios, Destinations. Only one material is picked at a
   * time while searching, so it is the only such row.
   */
  readonly pickedMaterialSettings: Locator;
  /** "Add 4 lines" / "Add 1 line". */
  readonly addLinesButton: Locator;
  /** Footer summary, e.g. "4 materials → 4 lines · 3 of 4 rows matched". */
  readonly addMaterialFooter: Locator;

  // "Variants & consumption" dialog (one line)
  readonly variantsDialog: Locator;
  readonly variantRows: Locator;
  readonly variantsSaveButton: Locator;
  /** The SKU picker's suggestions list. */
  readonly skuSuggestions: Locator;

  // "Costing Approve" confirm dialog
  readonly costingApproveDialog: Locator;

  // "Create costing request" dialog
  readonly costingRequestDialog: Locator;
  readonly washTypesButton: Locator;
  readonly estimatedQuantity: Locator;
  readonly createRequestButton: Locator;

  constructor(private readonly page: Page) {
    this.addMaterialButton = page.getByRole('button', { name: 'Add material' });
    this.itemsConfirmedButton = page.getByRole('button', { name: 'Items Confirmed' });
    this.costingApproveButton = page.getByRole('button', { name: 'Costing Approve' });
    this.createCostingRequestButton = page.getByRole('button', { name: 'Create Costing Request' });
    this.costingApproveBlockers = page.getByText(/^\d+ issues? blocks? Costing Approve$/);
    this.resolveAllButton = page.getByRole('button', { name: 'Resolve all' });
    this.blockerList = page.getByRole('list', { name: 'Product line issues' });
    this.lockedBanner = page.getByText(/^BOM locked/);
    this.itemsTable = page.getByRole('table', { name: 'BOM items' });

    this.addMaterialDialog = page.getByRole('dialog', { name: 'Add material' });
    this.materialSearch = this.addMaterialDialog.getByRole('searchbox', {
      name: 'Search materials',
    });
    this.materialCategory = this.addMaterialDialog.getByRole('combobox', { name: 'Category' });
    this.pickedMaterialSettings = this.addMaterialDialog
      .getByRole('row')
      .filter({ has: page.getByRole('radiogroup') });
    this.addLinesButton = this.addMaterialDialog.getByRole('button', {
      name: /^Add \d+ lines?$/,
    });
    this.addMaterialFooter = this.addMaterialDialog.getByRole('contentinfo');

    this.variantsDialog = page.getByRole('dialog', { name: 'Variants & consumption' });
    this.variantRows = this.variantsDialog
      .getByRole('table', { name: 'Variant rows' })
      .getByRole('row')
      .filter({ has: page.getByRole('cell') });
    this.variantsSaveButton = this.variantsDialog.getByRole('button', {
      name: 'Save',
      exact: true,
    });
    this.skuSuggestions = page.getByRole('listbox', { name: 'Suggestions' });

    this.costingApproveDialog = page.getByRole('dialog', { name: 'Costing Approve' });

    this.costingRequestDialog = page.getByRole('dialog', { name: 'Create costing request' });
    this.washTypesButton = this.costingRequestDialog.getByRole('button', { name: 'Wash types' });
    this.estimatedQuantity = this.costingRequestDialog.getByRole('textbox', {
      name: /^Estimated quantity/,
    });
    this.createRequestButton = this.costingRequestDialog.getByRole('button', {
      name: 'Create request',
    });
  }

  /** A material's row in the Add material dialog, by its product code. */
  materialRow(code: string): Locator {
    return this.addMaterialDialog
      .getByRole('row')
      .filter({ hasText: code })
      .filter({ has: this.page.getByRole('checkbox') })
      .first();
  }

  /** A product line's row in the BOM items table, by its product code. */
  lineRow(code: string): Locator {
    return this.itemsTable.getByRole('row').filter({ hasText: code });
  }

  /** The "Single SKU · Edit" button that opens a line's Variants & consumption dialog. */
  variantsButton(lineNo: number): Locator {
    return this.page.getByRole('button', {
      name: `Edit variants and consumption of line ${lineNo}`,
    });
  }

  /** A category group header row in the items table ("Fabric 1 LINE", "Trims & labels 3 LINES"). */
  categoryHeader(name: string): Locator {
    return this.itemsTable.getByRole('row').filter({ hasText: new RegExp(`^\\s*${name}`) });
  }
}
