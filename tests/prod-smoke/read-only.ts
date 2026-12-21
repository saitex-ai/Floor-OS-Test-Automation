import { test as base, expect } from '@playwright/test';

/**
 * Production guard. Every page in a prod-smoke test runs in a browser
 * context that aborts any request able to change data: anything other
 * than GET, HEAD or OPTIONS. The Keycloak login under /auth/ is the one
 * exception, so the setup can sign in.
 *
 * Blocked requests are listed on the test as an attachment. The app may
 * try a harmless write on its own (for example saving a UI preference);
 * that's blocked too, and the test carries on.
 */
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export const test = base.extend({
  context: async ({ context }, use, testInfo) => {
    const blocked: string[] = [];
    await context.route('**/*', (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (SAFE_METHODS.has(request.method()) || url.pathname.startsWith('/auth/')) {
        return route.continue();
      }
      blocked.push(`${request.method()} ${url.pathname}`);
      return route.abort('blockedbyclient');
    });
    await use(context);
    if (blocked.length) {
      await testInfo.attach('blocked write requests', {
        body: blocked.join('\n'),
        contentType: 'text/plain',
      });
    }
  },
});

export { expect };
