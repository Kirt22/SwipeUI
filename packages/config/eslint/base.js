import js from '@eslint/js';
import prettier from 'eslint-config-prettier/flat';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/**
 * Shared ESLint config for every workspace. Workspaces spread it into their
 * own `eslint.config.js` and add framework rules on top.
 */
export default defineConfig(
  globalIgnores([
    '**/node_modules/',
    '**/dist/',
    '**/build/',
    '**/.next/',
    '**/.open-next/',
    '**/.wrangler/',
    '**/.expo/',
    '**/.turbo/',
    '**/coverage/',
    '**/ios/',
    '**/android/',
  ]),
  js.configs.recommended,
  tseslint.configs.strict,
  {
    // Tooling config files that Metro, Babel and Jest load as CommonJS.
    files: ['**/*.cjs', '**/{metro,babel,jest}.config.js'],
    languageOptions: { sourceType: 'commonjs', globals: globals.node },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    rules: {
      // `any` needs an eslint-disable comment that says why.
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  prettier,
);
