// Checks the component source in `registry/` against `registry.json`, the way the SwipeUI
// registry build does before it publishes an item:
//
// - every file exists and starts with its version line, `// swipeui:<item>@<version>`;
// - imports of other SwipeUI files use the install alias (`@/components/swipeui/…`), point at a
//   file some item ships, and that item is the importer itself or one of its registryDependencies;
// - every npm package a file imports is in its item's dependencies (React and React Native are
//   the app's own);
// - every file parses as TypeScript.
//
// Run it with `pnpm registry:check`. It exits with 1 and lists every problem when any is found.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const root = path.resolve(import.meta.dirname, '..');
const ALIAS = '@/components/swipeui/';
const PLATFORM_PACKAGES = new Set(['react', 'react-native']);
// `from '…'`, side-effect `import '…'`, and `import('…')` / `require('…')`.
const SPECIFIER = /(\bfrom\s*|\bimport\s*|\b(?:import|require)\s*\(\s*)(['"])([^'"\n]+)\2/g;

/** `@scope/pkg/sub` → `@scope/pkg`, `pkg/sub` → `pkg`. */
function packageName(specifier) {
  const parts = specifier.split('/');
  return specifier.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
}

/** `clsx@^2.1.1` → `clsx`. */
function dependencyName(dependency) {
  const at = dependency.indexOf('@', 1);
  return at === -1 ? dependency : dependency.slice(0, at);
}

/** `components/swipeui/lib/cn.ts` → `@/components/swipeui/lib/cn`. */
function aliasForTarget(target) {
  return `@/${target.replace(/(?:\/index)?\.tsx?$/, '')}`;
}

const registry = JSON.parse(readFileSync(path.join(root, 'registry.json'), 'utf8'));
const problems = [];
const ownerOfAlias = new Map();
for (const item of registry.items)
  for (const file of item.files ?? [])
    if (file.target) ownerOfAlias.set(aliasForTarget(file.target), item.name);

let checked = 0;
for (const item of registry.items) {
  const declared = new Set(
    (item.registryDependencies ?? []).map((dependency) => dependency.replace(/^@swipeui\//, '')),
  );
  const packages = new Set((item.dependencies ?? []).map(dependencyName));
  for (const file of item.files ?? []) {
    const full = path.join(root, file.path);
    if (!existsSync(full)) {
      problems.push(`${file.path}: listed by ${item.name} but missing.`);
      continue;
    }
    checked += 1;
    const text = readFileSync(full, 'utf8');
    const stamp = `// swipeui:${item.name}@${item.meta.version}`;
    if (text.split('\n', 1)[0] !== stamp)
      problems.push(`${file.path}: the first line should be "${stamp}".`);

    for (const match of text.matchAll(SPECIFIER)) {
      const specifier = match[3];
      if (specifier.startsWith('.')) {
        problems.push(
          `${file.path}: import "${specifier}" through ${ALIAS}…, not a relative path.`,
        );
      } else if (specifier.startsWith('@/')) {
        const owner = ownerOfAlias.get(specifier);
        if (!owner) problems.push(`${file.path}: no item ships "${specifier}".`);
        else if (owner !== item.name && !declared.has(owner))
          problems.push(
            `${file.path}: imports ${owner}, which ${item.name} doesn't list in registryDependencies.`,
          );
      } else if (!specifier.startsWith('node:') && !PLATFORM_PACKAGES.has(packageName(specifier))) {
        if (!packages.has(packageName(specifier)))
          problems.push(
            `${file.path}: imports "${packageName(specifier)}", which ${item.name} doesn't list in dependencies.`,
          );
      }
    }

    const { diagnostics = [] } = ts.transpileModule(text, {
      fileName: file.path,
      reportDiagnostics: true,
      compilerOptions: { jsx: ts.JsxEmit.Preserve, target: ts.ScriptTarget.ESNext },
    });
    for (const diagnostic of diagnostics)
      problems.push(
        `${file.path}: ${ts.flattenDiagnosticMessageText(diagnostic.messageText, ' ')}`,
      );
  }
}

if (problems.length > 0) {
  console.error(`registry:check found ${problems.length} problem(s):\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(
  `registry:check  ${registry.items.length} items, ${checked} files: all stamped, resolved and parsed.`,
);
