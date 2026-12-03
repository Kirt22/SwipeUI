import { defineConfig } from 'eslint/config';
import globals from 'globals';

import base from './base.js';

/** ESLint config for Node scripts and tooling: the base rules plus Node globals. */
export default defineConfig(base, {
  languageOptions: { globals: globals.node },
});
