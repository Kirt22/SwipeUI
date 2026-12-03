import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig } from 'eslint/config';

import base from './base.js';

/**
 * ESLint config for React and React Native workspaces: the base rules plus
 * the Rules of Hooks and the React Compiler checks.
 */
export default defineConfig(base, reactHooks.configs.flat.recommended, {
  files: ['**/*.{ts,tsx}'],
  rules: {
    // React Native loads images, fonts and videos with require().
    '@typescript-eslint/no-require-imports': [
      'error',
      { allow: ['\\.(png|jpe?g|gif|webp|svg|mp4|mov|ttf|otf)$'] },
    ],
  },
});
