import { type Locator, type Page } from '@playwright/test';

/**
 * Raw element locators for Garment Products masters (/product-garment/...):
 * Brand Styles, Brand Fabrics, Brand Washes, Style Files and Colourways —
 * their lists, "New …" dialogs and detail pages — plus a product's
 * Colourway tab. No actions or assertions here — see
 * src/pages/sample-development/garment-products.page.ts.
 *
 * Confirmed live on dev 2026-12-08:
 * - Lists: heading, "New brand style" / "New brand fabric" / "New brand
 *   wash" / "New Style File" / "New colourway" button, a "Search" textbox
 *   and a table whose rows carry the Customer as "<name>\n<code>".
 * - Dialogs: pickers are buttons named "Customer", "Brand", "Brand style",
 *   "Brand fabric", "Brand wash"; clicking one opens a listbox
 *   "Suggestions" whose options read "<name> <code> <status>". Brand and the
 *   words read "Choose a customer first" until a customer is picked. Errors
 *   show in an alert inside the dialog ("Required: Customer", or the generic
 *   conflict message on a duplicate code).
 * - Detail pages: Customer is a read-only group; Brand is a picker button
 *   with "Clear brand" when set; Save is "Save: Details" (words, style
 *   files) or "Save: Customer and Brand" (colourways).
 * - Product Colourway tab: subtitle "The customer's style, fabric and wash
 *   this finished good is.", picker text "Search colourways...", options
 *   "<style> x <fabric> x <wash>\n<CW code>\n[<brand> · ]<customer> (<code>)".
 */
export class GarmentProductsLocators {
  readonly searchBox: Locator;
  readonly dialog: Locator;
  readonly dialogAlert: Locator;
  readonly options: Locator;
  readonly detailBrand: Locator;
  readonly clearBrand: Locator;
  readonly saveDetails: Locator;
  readonly saveCustomerAndBrand: Locator;
  readonly colourwayTabSubtitle: Locator;
  readonly colourwayPicker: Locator;
  readonly colourwayPickerHint: Locator;

  constructor(private readonly page: Page) {
    this.searchBox = page.getByRole('textbox', { name: 'Search' });
    this.dialog = page.getByRole('dialog').first();
    this.dialogAlert = this.dialog.getByRole('alert');
    this.options = page.getByRole('option');
    this.detailBrand = page.getByRole('button', { name: 'Brand', exact: true });
    this.clearBrand = page.getByRole('button', { name: 'Clear brand' });
    this.saveDetails = page.getByRole('button', { name: 'Save: Details' });
    this.saveCustomerAndBrand = page.getByRole('button', { name: 'Save: Customer and Brand' });
    this.colourwayTabSubtitle = page.getByText(
      "The customer's style, fabric and wash this finished good is.",
    );
    this.colourwayPicker = page.getByText('Search colourways...');
    this.colourwayPickerHint = page.getByText(
      "Picking one sets this product's customer to the colourway's.",
    );
  }

  heading(name: string): Locator {
    return this.page.getByRole('heading', { name, exact: true, level: 1 });
  }

  newButton(name: string): Locator {
    return this.page.getByRole('button', { name, exact: true });
  }

  columnHeader(name: string): Locator {
    return this.page.getByRole('columnheader', {
      name: new RegExp(`^${name}( Resize ${name} column)?$`),
    });
  }

  row(text: string): Locator {
    return this.page.getByRole('row', { name: new RegExp(text) });
  }

  dialogPicker(label: string): Locator {
    return this.dialog.getByRole('button', { name: label, exact: true });
  }

  dialogTextbox(label: string): Locator {
    return this.dialog.getByRole('textbox', { name: label, exact: true });
  }

  dialogButton(name: string): Locator {
    return this.dialog.getByRole('button', { name, exact: true });
  }

  dialogText(text: string): Locator {
    return this.dialog.getByText(text, { exact: true });
  }

  option(text: string | RegExp): Locator {
    return this.page.getByRole('option', { name: text });
  }
}
