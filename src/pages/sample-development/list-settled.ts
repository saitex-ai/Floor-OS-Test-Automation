import { type Locator, expect } from '@playwright/test';

/**
 * Waits until a popover's option list has finished rendering: the first
 * option is visible and the option count reads the same twice in a row.
 * Radix / suggestion popovers render once, then re-render with the full
 * list, so reading `allInnerTexts()` straight after opening can catch the
 * first, partial render.
 */
export async function waitForSettledList(options: Locator, timeout = 15_000): Promise<void> {
  await expect(options.first()).toBeVisible({ timeout });
  let previous = -1;
  await expect
    .poll(
      async () => {
        const count = await options.count();
        const settled = count > 0 && count === previous;
        previous = count;
        return settled;
      },
      { timeout, intervals: [100, 200, 250] },
    )
    .toBe(true);
}
