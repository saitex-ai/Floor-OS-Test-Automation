import { test as setup } from './read-only';
import { ShellLoginPage } from '../../src/pages/shell/shell-login.page';
import { PROD_AUTH_FILE } from './paths';

/** Signs in once as the production smoke account and saves the session. */
setup('authenticate - production', async ({ page }) => {
  const username = process.env.PROD_USER;
  const password = process.env.PROD_PASSWORD;
  if (!username || !password) {
    throw new Error('PROD_USER and PROD_PASSWORD must be set in .env.');
  }
  const loginPage = new ShellLoginPage(page);
  await loginPage.goto('/');
  await loginPage.login(username, password);
  await page.context().storageState({ path: PROD_AUTH_FILE });
});
