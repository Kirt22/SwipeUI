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
