import path from 'path';

/** Where the production smoke session is cached between runs (git-ignored .auth/). */
export const PROD_AUTH_FILE = path.resolve(__dirname, '../../.auth/prod.json');
