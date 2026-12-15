import path from 'node:path';
import postcss from 'postcss';
import type { AtRule, Container, Declaration, Root } from 'postcss';
import type { BuiltItem } from '@repo/registry-core';
import { CliError } from './errors.ts';
import {
  COLOR_TOKENS,
  EXTRA_TOKENS,
  RADIUS_TOKENS,
  TEXT_TOKENS,
  applyTheme,
  planTheme,
  usesHeroUi,
} from './theme.ts';

const KNOWN = new Set([
  ...COLOR_TOKENS.map((name) => `--color-${name}`),
  ...Object.keys(RADIUS_TOKENS).map((name) => `--radius-${name}`),
  ...Object.keys(TEXT_TOKENS).map((name) => `--text-${name}`),
  ...Object.keys(EXTRA_TOKENS).map((name) => `--${name}`),
]);
const START = /\/\*\s*swipeui:theme:start\b[^*]*\*\//g;
const END = /\/\*\s*swipeui:theme:end\s*\*\//g;
export const THEME_FILE = 'swipeui-theme.css';
export type ThemePreset = BuiltItem & {
  cssVars: NonNullable<BuiltItem['cssVars']>;
  meta: BuiltItem['meta'] & { preset: NonNullable<BuiltItem['meta']['preset']> };
};
export type ThemeDocument = { prefix: string; suffix: string; base: string; root: Root };
type Values = Record<string, string>;

function parse(source: string): Root {
  try {
    return postcss.parse(source);
  } catch {
    throw new CliError(
      'invalid-config',
      'The theme CSS could not be parsed. No files were changed.',
      'Fix the CSS syntax, then run the command again.',
    );
  }
}
export function themePath(globalCss: string) {
  return path.posix.join(path.posix.dirname(globalCss), THEME_FILE);
}
export function requirePreset(item: BuiltItem): ThemePreset {
  if (item.type !== 'registry:theme' || !item.cssVars || !item.meta.preset || item.meta.pro)
    throw new CliError('invalid-config', 'The registry item is not a free theme preset.');
  return item as ThemePreset;
}
export function shortPreset(name: string) {
  const short = name.replace(/^theme-/, '');
  if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(short))
    throw new CliError('invalid-name', 'Use a preset name such as cinema.');
  return short;
}
export function readThemeFile(source = ''): ThemeDocument {
  const starts = [...source.matchAll(START)],
    ends = [...source.matchAll(END)];
  if (starts.length === 0 && ends.length === 0 && source.trim())
    throw new CliError(
      'invalid-config',
      'The existing theme file has no SwipeUI markers. Add a marker pair around the managed theme before using CLI theme commands.',
    );
  if (starts.length === 0 && ends.length === 0)
    return {
      prefix: source ? `${source.trimEnd()}\n\n` : '/* Your SwipeUI theme. Edit freely. */\n',
      suffix: '\n',
      base: 'ink',
      root: parse(''),
    };
  const start = starts[0],
    end = ends[0];
  if (
    starts.length !== 1 ||
    ends.length !== 1 ||
    start?.index === undefined ||
    end?.index === undefined ||
    end.index <= start.index
  )
    throw new CliError(
      'invalid-config',
      'Expected one complete SwipeUI theme marker pair. No files were changed.',
    );
  return {
    prefix: source.slice(0, start.index),
    suffix: source.slice(end.index + end[0].length),
    base: /\bbase=([a-z][a-z0-9-]*)/.exec(start[0])?.[1] ?? 'ink',
    root: parse(source.slice(start.index + start[0].length, end.index)),
  };
}
export function serializeTheme(doc: ThemeDocument) {
  return `${doc.prefix}/* swipeui:theme:start base=${doc.base} version=2 */\n${doc.root.toString().trim()}\n/* swipeui:theme:end */${doc.suffix || '\n'}`;
}
export function variantNodes(root: Root) {
  const result = new Map<string, AtRule>();
  root.walkAtRules('variant', (node) => {
    if (
      node.params === 'light' ||
      node.params === 'dark' ||
      /^[a-z][a-z0-9-]*-(?:light|dark)$/.test(node.params)
    ) {
      if (result.has(node.params))
        throw new CliError('invalid-config', `Duplicate theme variant ${node.params}.`);
      result.set(node.params, node);
    }
  });
  return result;
}
function declarations(container: Container): Values {
  return Object.fromEntries(
    (container.nodes ?? [])
      .filter((node): node is Declaration => node.type === 'decl')
      .map((node) => [node.prop.replace(/^--/, ''), node.value]),
  );
}
export function themeValues(doc: ThemeDocument, variant: string): Values {
  const node = variantNodes(doc.root).get(variant);
  return node ? declarations(node) : {};
}
function staticNode(root: Root) {
  let node = root.nodes.find(
    (node): node is AtRule => node.type === 'atrule' && node.name === 'theme',
  );
  if (!node) {
    node = postcss.atRule({ name: 'theme', params: 'static' });
    root.prepend(node);
  } else node.params = 'static';
  return node;
}
function patch(container: Container, values: Values, overwrite: boolean, baseline?: Values) {
  for (const [key, value] of Object.entries(values)) {
    const existing = container.nodes?.find(
      (node): node is Declaration => node.type === 'decl' && node.prop === `--${key}`,
    );
    if (!existing)
      container.append(postcss.decl({ prop: `--${key}`, value, raws: { before: '\n      ' } }));
    else if (
      (overwrite || (baseline && existing.value === baseline[key])) &&
      existing.value !== value
    )
      existing.value = value;
  }
}
function ensureVariant(root: Root, name: string) {
  const existing = variantNodes(root).get(name);
  if (existing) return existing;
  let layer = root.nodes.find(
    (node): node is AtRule =>
      node.type === 'atrule' && node.name === 'layer' && node.params === 'theme',
  );
  if (!layer) {
    layer = postcss.atRule({ name: 'layer', params: 'theme', raws: { before: '\n\n' } });
    root.append(layer);
  }
  let rule = layer.nodes?.find((node) => node.type === 'rule' && node.selector === ':root');
  if (!rule || rule.type !== 'rule') {
    rule = postcss.rule({ selector: ':root', raws: { before: '\n  ' } });
    layer.append(rule);
  }
  const variant = postcss.atRule({ name: 'variant', params: name, raws: { before: '\n    ' } });
  rule.append(variant);
  return variant;
}
function platformFonts(container: AtRule) {
  const vars = declarations(container);
  const aliases: Values = {};
  const android = container.nodes?.find(
    (node): node is AtRule =>
      node.type === 'atrule' && node.name === 'variant' && node.params === 'android',
  );
  for (const role of ['sans', 'display', 'mono']) {
    if (vars[`font-${role}`] === 'system-ui' || vars[`font-${role}`] === 'ui-monospace')
      aliases[`font-${role}`] = `var(--swipeui-system-${role === 'mono' ? 'mono' : 'sans'})`;
    android?.walkDecls(`--font-${role}`, (decl) => {
      if (decl.value === (role === 'mono' ? 'monospace' : 'sans-serif')) decl.remove();
    });
  }
  patch(container, aliases, true);
  if (android?.nodes?.length === 0) android.remove();
}
function systemFonts(root: Root) {
  const statics = staticNode(root);
  patch(
    statics,
    { 'swipeui-system-sans': 'system-ui', 'swipeui-system-mono': 'ui-monospace' },
    false,
  );
  platformFonts(statics);
  const rule = ensureVariant(root, 'light').parent;
  if (!rule) return;
  let android = rule.nodes?.find(
    (node): node is AtRule =>
      node.type === 'atrule' && node.name === 'variant' && node.params === 'android',
  );
  if (!android) {
    android = postcss.atRule({ name: 'variant', params: 'android', raws: { before: '\n    ' } });
    rule.append(android);
  }
  patch(
    android,
    { 'swipeui-system-sans': 'sans-serif', 'swipeui-system-mono': 'monospace' },
    false,
  );
}
export function writePreset(
  doc: ThemeDocument,
  preset: ThemePreset,
  {
    extra,
    overwrite = false,
    previous,
  }: { extra: boolean; overwrite?: boolean; previous?: ThemePreset },
) {
  const short = shortPreset(preset.name);
  const statics = staticNode(doc.root);
  for (const scheme of ['light', 'dark'] as const) {
    const name = extra ? `${short}-${scheme}` : scheme;
    const values = { ...preset.cssVars.theme, ...preset.cssVars[scheme] };
    const baseline = previous
      ? { ...previous.cssVars.theme, ...previous.cssVars[scheme] }
      : undefined;
    const inherited = extra ? themeValues(doc, scheme) : {};
    const variant = ensureVariant(doc.root, name);
    patch(variant, { ...inherited, ...values }, overwrite, baseline);
    platformFonts(variant);
    if (!extra && scheme === 'light') patch(statics, values, overwrite, baseline);
  }
  if (!extra) {
    doc.base = short;
    patch(statics, { 'swipeui-base-preset': short }, true);
  }
  systemFonts(doc.root);
  for (const role of ['card', 'floating', 'raised']) {
    const exists = doc.root.nodes.some(
      (node) =>
        node.type === 'atrule' && node.name === 'utility' && node.params === `shadow-${role}`,
    );
    if (!exists) {
      const utility = postcss.atRule({
        name: 'utility',
        params: `shadow-${role}`,
        raws: { before: '\n\n' },
      });
      utility.append(postcss.decl({ prop: 'box-shadow', value: `var(--shadow-${role})` }));
      doc.root.append(utility);
    }
  }
}
export function extraThemeNames(doc: ThemeDocument) {
  return [...variantNodes(doc.root).keys()].filter((name) => name !== 'light' && name !== 'dark');
}
export function removePreset(doc: ThemeDocument, name: string) {
  const short = shortPreset(name);
  if (short === doc.base)
    throw new CliError(
      'invalid-config',
      'The base preset cannot be removed. Set another base first.',
    );
  for (const scheme of ['light', 'dark'])
    variantNodes(doc.root).get(`${short}-${scheme}`)?.remove();
}

/** Extract only canonical global definitions; scoped selectors and unrelated CSS remain intact. */
function migrateGlobal(source: string) {
  const root = parse(source);
  const values: Record<'theme' | 'light' | 'dark', Values> = { theme: {}, light: {}, dark: {} };
  const platforms: Record<string, Values> = {};
  root.walkDecls((decl) => {
    if (!KNOWN.has(decl.prop)) return;
    let mode: 'theme' | 'light' | 'dark' = 'theme';
    let allowed = false;
    let platform: string | undefined;
    for (let parent = decl.parent; parent && parent.type !== 'root'; parent = parent.parent) {
      if (parent.type === 'rule' && parent.selector !== ':root') return;
      if (parent.type === 'atrule') {
        if (parent.name === 'variant') {
          if (['android', 'ios', 'web'].includes(parent.params)) {
            platform = parent.params;
            allowed = true;
          } else if (parent.params === 'light' || parent.params === 'dark') {
            mode = parent.params;
            allowed = true;
          } else return;
        } else if (parent.name === 'theme') allowed = true;
        else if (parent.name !== 'layer' || parent.params !== 'theme') return;
      }
    }
    if (!allowed) return;
    if (platform) {
      const target = (platforms[`${mode}:${platform}`] ??= {});
      target[decl.prop.slice(2)] = decl.value;
    } else values[mode][decl.prop.slice(2)] = decl.value;
    decl.remove();
  });
  root.walkAtRules('utility', (node) => {
    if (!['shadow-card', 'shadow-floating', 'shadow-raised'].includes(node.params)) return;
    const value = node.nodes?.[0];
    if (
      node.nodes?.length === 1 &&
      value?.type === 'decl' &&
      value.prop === 'box-shadow' &&
      value.value === `var(--${node.params})`
    )
      node.remove();
  });
  root.walkComments((comment) => {
    if (/^swipeui:theme:(?:start|end)\b/.test(comment.text)) comment.remove();
  });
  let changed = true;
  while (changed) {
    changed = false;
    root.walk((node) => {
      if ((node.type === 'atrule' || node.type === 'rule') && node.nodes?.length === 0) {
        node.remove();
        changed = true;
      }
    });
  }
  return { css: root.toString(), values, platforms };
}
export function planThemeFile(
  globalCss: string,
  current: string | undefined,
  dependencies: Readonly<Record<string, string>>,
  preset: ThemePreset,
  overwrite = false,
  previous?: ThemePreset,
) {
  const oldPlan = planTheme(`${globalCss}\n${current ?? ''}`, dependencies);
  const supplemented = applyTheme(globalCss, oldPlan.source === 'none' ? undefined : oldPlan.block);
  const migrated = migrateGlobal(supplemented);
  const doc = readThemeFile(current);
  const wasEmpty = doc.root.nodes.length === 0;
  writePreset(doc, preset, { extra: false, overwrite, ...(previous ? { previous } : {}) });
  if (!overwrite) {
    for (const scheme of ['light', 'dark'] as const) {
      const preserved = { ...migrated.values.theme, ...migrated.values[scheme] };
      if (usesHeroUi(globalCss, dependencies)) {
        for (const token of [
          'background',
          'foreground',
          'surface',
          'muted',
          'accent',
          'accent-foreground',
          'border',
        ])
          preserved[`color-${token}`] ??= `var(--${token})`;
      }
      if (previous && previous.name !== preset.name) {
        const baseline = { ...previous.cssVars.theme, ...previous.cssVars[scheme] };
        for (const key of Object.keys(preserved))
          if (preserved[key] === baseline[key]) Reflect.deleteProperty(preserved, key);
      }
      // Preserve edited or external values; unchanged old preset values can follow the selection.
      patch(ensureVariant(doc.root, scheme), preserved, wasEmpty);
      if (scheme === 'light') patch(staticNode(doc.root), preserved, wasEmpty);
      const variant = ensureVariant(doc.root, scheme);
      for (const platform of ['android', 'ios', 'web']) {
        const values = {
          ...migrated.platforms[`theme:${platform}`],
          ...migrated.platforms[`${scheme}:${platform}`],
        };
        if (Object.keys(values).length === 0) continue;
        let node = variant.nodes?.find(
          (node): node is AtRule =>
            node.type === 'atrule' && node.name === 'variant' && node.params === platform,
        );
        if (!node) {
          node = postcss.atRule({
            name: 'variant',
            params: platform,
            raws: { before: '\n      ' },
          });
          variant.append(node);
        }
        patch(node, values, wasEmpty);
      }
      platformFonts(variant);
    }
  }
  systemFonts(doc.root);
  const root = parse(migrated.css);
  const imports = root.nodes.filter(
    (node): node is AtRule => node.type === 'atrule' && node.name === 'import',
  );
  const themeImports = imports.filter((node) =>
    /^['"]\.\/swipeui-theme\.css['"]$/.test(node.params),
  );
  if (themeImports.length > 1) themeImports.slice(1).forEach((node) => node.remove());
  if (themeImports.length === 0) {
    const after = imports.findLast((node) => /^['"](?:tailwindcss|uniwind)['"]$/.test(node.params));
    const line = postcss.atRule({
      name: 'import',
      params: "'./swipeui-theme.css'",
      raws: { before: '\n' },
    });
    if (after) root.insertAfter(after, line);
    else root.prepend(line);
  }
  return {
    globalCss: root.toString(),
    themeCss: serializeTheme(doc),
    source: oldPlan.source,
    added: oldPlan.added,
  };
}

export function inspectTheme(source: string): {
  base: string;
  variants: Map<string, Values>;
  extras: string[];
  /** The scheme-independent values in the managed `@theme` block: radii, fonts, spacing. */
  statics: Values;
} {
  const doc = readThemeFile(source);
  const theme = doc.root.nodes.find(
    (node): node is AtRule => node.type === 'atrule' && node.name === 'theme',
  );
  return {
    base: doc.base,
    variants: new Map(
      [...variantNodes(doc.root)].map(([name, node]) => [name, declarations(node)]),
    ),
    extras: extraThemeNames(doc),
    statics: theme ? declarations(theme) : {},
  };
}
