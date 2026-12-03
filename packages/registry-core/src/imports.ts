// `from '…'`, side-effect `import '…'`, and `import('…')` / `require('…')`.
const SPECIFIER = /(\bfrom\s*|\bimport\s*|\b(?:import|require)\s*\(\s*)(['"])([^'"\n]+)\2/g;

/** Every module specifier in a source file, in order. */
export function findSpecifiers(content: string) {
  return [...content.matchAll(SPECIFIER)].map((match) => match[3] ?? '');
}

/** Replaces each specifier with whatever `replace` returns for it. */
export function rewriteSpecifiers(content: string, replace: (specifier: string) => string) {
  return content.replace(
    SPECIFIER,
    (_match, lead: string, quote: string, specifier: string) =>
      `${lead}${quote}${replace(specifier)}${quote}`,
  );
}

/** The npm package a bare specifier belongs to: `@scope/pkg/sub` → `@scope/pkg`. */
export function packageName(specifier: string) {
  const parts = specifier.split('/');
  return specifier.startsWith('@') ? parts.slice(0, 2).join('/') : (parts[0] ?? specifier);
}

/** `clsx@^2.1.1` → `clsx`, `@scope/pkg@1` → `@scope/pkg`. */
export function dependencyName(dependency: string) {
  const at = dependency.indexOf('@', 1);
  return at === -1 ? dependency : dependency.slice(0, at);
}

/** Where every built item imports other items from: `@/components/swipeui/lib/cn`. */
export const ITEM_IMPORT_PREFIX = '@/components/swipeui/';
