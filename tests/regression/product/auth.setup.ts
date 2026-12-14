import { registerAuthSetup } from '../../../src/fixtures/auth-setup';

// Logs in once as the Product test user and caches storage state to
// .auth/product.json. Runs automatically before the "product" and
// "smoke-product" projects (see their `dependencies` in playwright.config.ts)
// — you never need to run this file directly.
registerAuthSetup('product');
