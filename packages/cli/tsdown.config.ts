import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'tsdown';
import type { Rolldown } from 'tsdown';

/** The npm package that owns a bundled module, from its path inside node_modules. */
function packageRoot(id: string) {
  const match = /^(.*[\\/]node_modules[\\/])((?:@[^\\/]+[\\/])?[^\\/]+)/.exec(id);
  return match ? `${match[1]}${match[2]}` : undefined;
}

/**
 * Bundled MIT code must keep its licence notice, so the build writes
 * THIRD_PARTY_LICENSES.md with the licence text of every package in the bundle.
 */
export function thirdPartyLicenses(product = '@swipeui/cli'): Rolldown.Plugin {
  return {
    name: 'third-party-licenses',
    generateBundle(_options, bundle) {
      const roots = new Set<string>();
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue;
        for (const id of chunk.moduleIds) {
          const root = packageRoot(id);
          if (root) roots.add(root);
        }
      }
      const sections = [...roots]
        .map((root) => {
          const manifest = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')) as {
            name: string;
            version: string;
            license?: string;
          };
          const licenseFile = readdirSync(root).find((file) => /^licen[cs]e/i.test(file));
          if (!licenseFile) throw new Error(`${manifest.name} has no licence file to bundle.`);
          const text = readFileSync(path.join(root, licenseFile), 'utf8').trim();
          return `## ${manifest.name}@${manifest.version} (${manifest.license ?? 'see below'})\n\n${text}\n`;
        })
        .sort();
      this.emitFile({
        type: 'asset',
        fileName: 'THIRD_PARTY_LICENSES.md',
        source: `# Third-party licences\n\n${product} bundles the following packages.\n\n${sections.join('\n')}`,
      });
    },
  };
}

export default defineConfig({
  entry: ['src/index.ts'],
  format: 'esm',
  platform: 'node',
  target: 'node20.12',
  outDir: 'dist',
  clean: true,
  dts: false,
  // Everything is bundled so `npx @swipeui/cli` installs nothing else; these are the
  // only packages allowed in, and the output may import nothing but Node built-ins.
  deps: {
    onlyBundle: [
      '@clack/core',
      '@clack/prompts',
      'fast-string-width',
      'fast-wrap-ansi',
      'fast-string-truncated-width',
      'jsonc-parser',
      'postcss',
      'nanoid',
      'picocolors',
      'source-map-js',
      'acorn',
      'sisteransi',
      'zod',
    ],
    onlyImport: [],
  },
  // jsonc-parser's `main` is a UMD build with runtime requires; its `module` build bundles cleanly.
  inputOptions: { resolve: { mainFields: ['module', 'main'] } },
  plugins: [thirdPartyLicenses()],
});
