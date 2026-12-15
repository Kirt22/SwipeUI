import path from 'node:path';
import { parse } from 'acorn';
import type { CallExpression, Node, ObjectExpression, Property } from 'acorn';
import type { ConfigEdit } from './config-files.ts';

function walk(node: Node, visit: (node: Node) => void) {
  visit(node);
  for (const value of Object.values(node)) {
    if (Array.isArray(value))
      for (const child of value) {
        if (child && typeof child === 'object' && typeof (child as Node).type === 'string')
          walk(child as Node, visit);
      }
    else if (
      value &&
      typeof value === 'object' &&
      'type' in value &&
      typeof value.type === 'string'
    )
      walk(value as Node, visit);
  }
}
function options(source: string): ObjectExpression | undefined {
  const root = parse(source, { ecmaVersion: 'latest', sourceType: 'module' });
  const calls: CallExpression[] = [];
  walk(root, (node) => {
    if (node.type === 'CallExpression') {
      const call = node as CallExpression;
      if (call.callee.type === 'Identifier' && call.callee.name === 'withUniwindConfig')
        calls.push(call);
    }
  });
  const config = calls.length === 1 ? calls[0]?.arguments[1] : undefined;
  return config?.type === 'ObjectExpression' ? config : undefined;
}
export function registeredThemes(source: string): string[] | undefined {
  try {
    const config = options(source);
    if (!config || config.properties.some((p) => p.type === 'SpreadElement' || p.computed))
      return undefined;
    const properties = config.properties.filter(
      (p): p is Property =>
        p.type === 'Property' &&
        !p.computed &&
        ((p.key.type === 'Identifier' && p.key.name === 'extraThemes') ||
          (p.key.type === 'Literal' && p.key.value === 'extraThemes')),
    );
    if (properties.length === 0) return [];
    const value = properties.length === 1 ? properties[0]?.value : undefined;
    if (
      value?.type !== 'ArrayExpression' ||
      value.elements.some((e) => e?.type !== 'Literal' || typeof e.value !== 'string')
    )
      return undefined;
    return value.elements.map((e) => (e?.type === 'Literal' ? String(e.value) : ''));
  } catch {
    return undefined;
  }
}
/** Where Uniwind's Metro plugin writes its TypeScript declarations unless `dtsFile` names another file. */
export const UNIWIND_TYPES_FILE = 'uniwind-types.d.ts';

/**
 * The `uniwind generate-artifacts` arguments (Uniwind 1.8.0 and later) that write the declarations
 * Metro writes when it starts, which teach TypeScript `className`: the CSS entry, the extra themes
 * and any `dtsFile`, read from the literal `withUniwindConfig` options. `file` is project-relative.
 * Undefined when the options aren't literal, so only Metro knows them.
 */
export function uniwindTypes(
  metro: string,
  cssEntry: string,
): { file: string; args: string[] } | undefined {
  const themes = registeredThemes(metro);
  if (!themes) return undefined;
  let dts: string | undefined;
  for (const property of options(metro)?.properties ?? []) {
    if (property.type !== 'Property' || property.computed) continue;
    const { key, value } = property;
    const name = key.type === 'Identifier' ? key.name : key.type === 'Literal' ? key.value : '';
    if (name !== 'dtsFile') continue;
    if (value.type !== 'Literal' || typeof value.value !== 'string') return undefined;
    dts = value.value;
  }
  const file = dts === undefined ? UNIWIND_TYPES_FILE : path.posix.normalize(dts);
  // Never write outside the project.
  if (path.posix.isAbsolute(file) || file.split('/')[0] === '..') return undefined;
  return {
    file,
    args: [
      'generate-artifacts',
      '--css',
      cssEntry,
      ...themes.flatMap((theme) => ['--theme', theme]),
      ...(dts === undefined ? [] : ['--dts', dts]),
    ],
  };
}

/** Edits one literal wrapper options object; never evaluates buyer JavaScript. */
export function planExtraThemes(
  source: string,
  add: readonly string[],
  remove: readonly string[] = [],
): ConfigEdit {
  const manual = {
    action: 'manual' as const,
    step: `Set extraThemes in the outer withUniwindConfig options to include ${add.map((name) => `'${name}'`).join(', ') || 'the installed extra themes'}${remove.length ? ` and remove ${remove.join(', ')}` : ''}; preserve any other custom themes. Restart Metro with --clear.`,
  };
  const existing = registeredThemes(source);
  if (!existing) return manual;
  const names = [...new Set([...existing.filter((name) => !remove.includes(name)), ...add])];
  if (JSON.stringify(names) === JSON.stringify(existing)) return { action: 'unchanged' };
  try {
    const config = options(source);
    if (!config) return manual;
    const property = config.properties.find(
      (p): p is Property =>
        p.type === 'Property' &&
        !p.computed &&
        ((p.key.type === 'Identifier' && p.key.name === 'extraThemes') ||
          (p.key.type === 'Literal' && p.key.value === 'extraThemes')),
    );
    const literal = `[${names.map((name) => JSON.stringify(name)).join(', ')}]`;
    const next = property
      ? `${source.slice(0, property.value.start)}${literal}${source.slice(property.value.end)}`
      : `${source.slice(0, config.start + 1)}\n  extraThemes: ${literal},${source.slice(config.start + 1)}`;
    // Re-parse our edit before returning anything writable.
    if (!registeredThemes(next)) return manual;
    return { action: 'update', content: next };
  } catch {
    return manual;
  }
}
