import { type Page, expect } from '@playwright/test';
import {
  FacilityFormPage,
  type AreaValues,
} from '../../../../src/pages/planning/facility-form.page';
import {
  FacilitiesListPage,
  type FacilityRow,
} from '../../../../src/pages/planning/facilities-list.page';
import { currentSpecFile, takeCodes, track } from './created';
import { TEST_DATA_TAG, uniqueTag } from './test-data';

const PREFIX = 'FAS';

export interface CreatedFacility {
  code: string;
  tag: string;
  name: string;
  purpose: string;
  /** A word only this facility's "What it is for" holds (for the description search). */
  purposeTag: string;
  /** The facility as the list API returns it (site, operator, calendar the form picked). */
  row: FacilityRow;
  areaCodes: string[];
  areaNames: string[];
  /** The form, still open on step 2 when `keepOpen` was set. */
  form: FacilityFormPage;
}

export interface FacilityOptions {
  name?: string;
  active?: boolean;
  links?: { system: string; id: string }[];
  areas?: AreaValues[];
  /** Leave the form on step 2 (Areas) instead of opening the list to read the row back. */
  keepOpen?: boolean;
}

/** Records a facility code so this spec file's afterAll retires it. */
export function trackFacility(code: string): void {
  track(PREFIX, code);
}

/**
 * Creates a QA-AUTO facility through the New facility form — name and
 * "What it is for" carry a run-unique tag and the QA-AUTO marker — plus any
 * `areas` on step 2. Returns its generated code and what it was saved with.
 */
export async function createFacility(
  page: Page,
  options: FacilityOptions = {},
): Promise<CreatedFacility> {
  const tag = uniqueTag(PREFIX);
  const purposeTag = `${tag}P`;
  const name = options.name ?? `QA-AUTO ${tag} facility`;
  const purpose = TEST_DATA_TAG.replace('QA-AUTO', `QA-AUTO ${purposeTag}`);
  const form = new FacilityFormPage(page);
  await form.open();
  const code = await form.createAndContinue({
    name,
    purpose,
    active: options.active,
    links: options.links,
  });
  trackFacility(code);
  const areaCodes: string[] = [];
  const areaNames: string[] = [];
  for (const [i, area] of (options.areas ?? []).entries()) {
    const areaName = area.name ?? `QA-AUTO ${tag} area ${i + 1}`;
    areaCodes.push(await form.createArea({ ...area, name: areaName }));
    areaNames.push(areaName);
  }
  let row = { code, name } as FacilityRow;
  if (!options.keepOpen) {
    await form.done();
    const list = new FacilitiesListPage(page);
    const rows = await list.openAndRead();
    row = rows.find((r) => r.code === code) ?? row;
  }
  return { code, tag, name, purpose, purposeTag, row, areaCodes, areaNames, form };
}

/**
 * afterAll: retires every facility this spec file created (Active off on
 * Edit facility). Best effort — a facility that can't be retired is logged,
 * never a failure; its QA-AUTO tag still marks it for the backend.
 */
export async function retireFacilities(page: Page): Promise<void> {
  const form = new FacilityFormPage(page);
  for (const code of takeCodes(currentSpecFile(), PREFIX)) {
    if (code.startsWith('tag:')) continue;
    try {
      await form.openEdit(code);
      await form.setActive(false);
      const result = await form.saveStepOne();
      expect(result !== 'blocked' && result.status).toBe(200);
    } catch (error) {
      console.warn(`cleanup: couldn't retire facility ${code}: ${String(error).split('\n')[0]}`);
    }
  }
}
