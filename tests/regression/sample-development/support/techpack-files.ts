import * as fs from 'fs';
import * as path from 'path';

/** The in-memory file shape Playwright's setInputFiles() takes. */
export interface UploadFile {
  name: string;
  mimeType: string;
  buffer: Buffer;
}

/**
 * The Techpack suite's real techpack PDF (a Country Road "WSK - 60320228"
 * denim mini skirt), reused read-only rather than committing a second 5 MB
 * copy. Confirmed live on dev (2026-12-03): the SR AI assistant reads it as
 * Buyer "CR / Country Road" (with "Did you mean Country Road Group (CR -
 * Womens Apparel)"), Season "2026 OND", Style code "WSK - 60320228 - - Denim
 * Mini Skirt" and Fabric "SAI062", none of which are exact master matches.
 */
const SAMPLE_TECHPACK = path.join(
  __dirname,
  '..',
  '..',
  'techpack',
  'fixtures',
  'sample-techpack.pdf',
);

/**
 * A byte-unique, QA-AUTO-named copy of the sample techpack: a comment line
 * after `%%EOF` (PDF readers ignore it) so two attached copies are two files,
 * not one file twice — same approach as the Techpack suite's
 * uniqueTechpackPdf().
 */
export function sampleTechpackPdf(tag: string): UploadFile {
  const stamp = `${new Date().toISOString()} ${Math.random().toString(36).slice(2)}`;
  return {
    name: `qa-auto-${tag}-${Date.now()}.pdf`,
    mimeType: 'application/pdf',
    buffer: Buffer.concat([
      fs.readFileSync(SAMPLE_TECHPACK),
      Buffer.from(`\n%QA-AUTO ${stamp} ${tag}\n`, 'latin1'),
    ]),
  };
}
