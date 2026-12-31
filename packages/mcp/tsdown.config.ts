import path from 'node:path';
import { defineConfig } from 'tsdown';
import { thirdPartyLicenses } from '../cli/tsdown.config.ts';
import { defaultSkillsRoot, packageSkills } from './src/core/skill-files.ts';

/**
 * The published server is one file plus the skills: `npx @swipeui/mcp` installs
 * nothing else. Like the CLI, only the packages listed here may be bundled, the
 * output imports nothing but Node built-ins, and the licence notice of every
 * bundled package is written to THIRD_PARTY_LICENSES.md. The skills are copied
 * from the repository's allowlist, so a stray file in a skill folder can't ship.
 */
export default defineConfig({
  entry: ['src/index.ts'],
  format: 'esm',
  platform: 'node',
  target: 'node22.13',
  outDir: 'dist',
  clean: true,
  dts: false,
  deps: {
    onlyBundle: [
      '@modelcontextprotocol/server',
      '@modelcontextprotocol/core',
      // The SDK imports this interface for its own tracing option, which this server leaves off.
      '@opentelemetry/api',
      'zod',
      'postcss',
      'nanoid',
      'picocolors',
      'source-map-js',
      'acorn',
      'jsonc-parser',
    ],
    onlyImport: [],
  },
  inputOptions: { resolve: { mainFields: ['module', 'main'] } },
  plugins: [
    thirdPartyLicenses('@swipeui/mcp'),
    {
      name: 'swipeui-skills',
      writeBundle(options) {
        packageSkills(defaultSkillsRoot(), path.join(options.dir ?? 'dist', 'skills'));
      },
    },
  ],
});
