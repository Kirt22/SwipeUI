/**
 * SwipeUI's tokens (https://swipeui.app/docs/theming) and the theme block
 * `init` adds to global.css. `init` only ever adds tokens that are missing, so
 * a buyer's own values always win and re-running it changes nothing.
 */

import { SUCCESS_COLORS } from '@repo/registry-core';

export const COLOR_TOKENS = [
  'background',
  'foreground',
  'card',
  'card-foreground',
  'popover',
  'popover-foreground',
  'primary',
  'primary-foreground',
  'secondary',
  'secondary-foreground',
  'muted',
  'muted-foreground',
  'accent',
  'accent-foreground',
  'destructive',
  'destructive-foreground',
  'border',
  'input',
  'ring',
  'surface',
  'surface-elevated',
  'glass-tint',
  'tab-active',
  'tab-inactive',
  'success',
  'success-foreground',
  'warning',
  'warning-foreground',
  'info',
  'info-foreground',
  'chart-1',
  'chart-2',
  'chart-3',
  'chart-4',
  'chart-5',
  'scrim',
] as const;

export type ColorToken = (typeof COLOR_TOKENS)[number];
type Pair = { light: string; dark: string };

/** The default palette: the Ink preset (the SwipeUI website's), the same as the apps' starter tokens. */
export const DEFAULT_COLORS: Record<ColorToken, Pair> = {
  background: { light: '#ffffff', dark: '#000000' },
  foreground: { light: '#000000', dark: '#ffffff' },
  card: { light: '#f7f7f7', dark: '#0d0d0d' },
  'card-foreground': { light: '#000000', dark: '#ffffff' },
  popover: { light: '#ffffff', dark: '#171717' },
  'popover-foreground': { light: '#000000', dark: '#ffffff' },
  primary: { light: '#2b54e0', dark: '#6d8dff' },
  'primary-foreground': { light: '#ffffff', dark: '#000000' },
  secondary: { light: '#efefef', dark: '#1f1f1f' },
  'secondary-foreground': { light: '#000000', dark: '#ffffff' },
  muted: { light: '#f7f7f7', dark: '#0d0d0d' },
  'muted-foreground': { light: '#4a4a4a', dark: '#9b9b9b' },
  accent: { light: '#eaeefc', dark: '#0f1424' },
  'accent-foreground': { light: '#2b54e0', dark: '#6d8dff' },
  destructive: { light: '#b42323', dark: '#ff8f8f' },
  'destructive-foreground': { light: '#ffffff', dark: '#000000' },
  border: { light: '#d4d4d4', dark: '#2e2e2e' },
  input: { light: '#a3a3a3', dark: '#474747' },
  ring: { light: '#2b54e0', dark: '#6d8dff' },
  surface: { light: '#ffffff', dark: '#000000' },
  'surface-elevated': { light: '#f7f7f7', dark: '#171717' },
  'glass-tint': { light: '#ffffff99', dark: '#000000cc' },
  'tab-active': { light: '#2b54e0', dark: '#6d8dff' },
  'tab-inactive': { light: '#4a4a4a', dark: '#9b9b9b' },
  success: SUCCESS_COLORS.success,
  'success-foreground': SUCCESS_COLORS['success-foreground'],
  warning: { light: '#92400e', dark: '#fcd34d' },
  'warning-foreground': { light: '#ffffff', dark: '#451a03' },
  info: { light: '#075985', dark: '#7dd3fc' },
  'info-foreground': { light: '#ffffff', dark: '#082f49' },
  'chart-1': { light: '#1c5fd4', dark: '#5b9dff' },
  'chart-2': { light: '#0a8a7f', dark: '#3ddbc4' },
  'chart-3': { light: '#d9480f', dark: '#ff8a5c' },
  'chart-4': { light: '#6f42d9', dark: '#b07cff' },
  'chart-5': { light: '#c2255c', dark: '#ff5fa2' },
  scrim: { light: '#00000080', dark: '#000000a3' },
};

export const RADIUS_TOKENS = {
  sm: '6px',
  md: '10px',
  lg: '14px',
  xl: '20px',
  full: '9999px',
} as const;

export const TEXT_TOKENS = {
  'large-title': '34px',
  'title-1': '28px',
  'title-2': '22px',
  'title-3': '20px',
  headline: '17px',
  body: '17px',
  callout: '16px',
  subheadline: '15px',
  footnote: '13px',
  'caption-1': '12px',
  'caption-2': '11px',
} as const;

/** Additional utility tokens; radius roles follow a buyer's existing scale. */
export const EXTRA_TOKENS = {
  'radius-control': 'var(--radius-md)',
  'radius-card': 'var(--radius-lg)',
  'radius-sheet': 'var(--radius-xl)',
  'font-sans': 'system-ui',
  'font-display': 'system-ui',
  'font-mono': 'ui-monospace',
  'spacing-control-sm': '36px',
  'spacing-control-md': '44px',
  'spacing-control-lg': '52px',
  'shadow-card': 'inset 0 0 0 1px #00000014, 0 2px 8px #00000014',
  'shadow-floating': 'inset 0 0 0 1px #00000014, 0 8px 24px #00000029',
  'shadow-raised':
    'inset 0 0 0 1px #00000014, 0 1px 2px #0000000a, 0 10px 28px #00000014, 0 28px 56px #0000000f',
} as const;

export type ExtraToken = keyof typeof EXTRA_TOKENS;

/** Keep shadow utilities bound to variables instead of Tailwind's compiled default. */
export const SHADOW_UTILITIES = ['card', 'floating', 'raised']
  .map((role) => `@utility shadow-${role} { box-shadow: var(--shadow-${role}); }`)
  .join('\n');

const mix = (token: string, light: number, dark: number): Pair => ({
  light: `color-mix(in oklab, var(--color-${token}) ${light}%, transparent)`,
  dark: `color-mix(in oklab, var(--color-${token}) ${dark}%, transparent)`,
});
const ref = (token: string): Pair => ({
  light: `var(--color-${token})`,
  dark: `var(--color-${token})`,
});

/**
 * For shadcn-style themes: each missing token is derived from one the buyer
 * already has, so the extras follow their palette.
 */
const DERIVED: Partial<Record<ColorToken, { from: ColorToken; value: Pair }>> = {
  'chart-1': { from: 'primary', value: ref('primary') },
  card: { from: 'background', value: ref('background') },
  'card-foreground': { from: 'foreground', value: ref('foreground') },
  popover: { from: 'card', value: ref('card') },
  'popover-foreground': { from: 'card-foreground', value: ref('card-foreground') },
  'primary-foreground': { from: 'background', value: ref('background') },
  secondary: { from: 'muted', value: ref('muted') },
  'secondary-foreground': { from: 'foreground', value: ref('foreground') },
  muted: { from: 'secondary', value: ref('secondary') },
  'muted-foreground': { from: 'foreground', value: ref('foreground') },
  accent: { from: 'secondary', value: ref('secondary') },
  'accent-foreground': { from: 'foreground', value: ref('foreground') },
  'destructive-foreground': { from: 'primary-foreground', value: ref('primary-foreground') },
  input: { from: 'border', value: ref('border') },
  ring: { from: 'primary', value: ref('primary') },
  surface: { from: 'card', value: ref('card') },
  'surface-elevated': { from: 'secondary', value: ref('secondary') },
  'glass-tint': { from: 'card', value: mix('card', 60, 80) },
  'tab-active': { from: 'primary', value: ref('primary') },
  'tab-inactive': { from: 'muted-foreground', value: ref('muted-foreground') },
};

/**
 * Tokens a detected component library's stylesheet already defines. There
 * `muted` is a text colour and `accent` is the brand colour, so SwipeUI leaves
 * those alone rather than break that library's own components.
 */
const HEROUI_COLORS: readonly ColorToken[] = [
  'background',
  'foreground',
  'surface',
  'muted',
  'accent',
  'accent-foreground',
  'border',
];
const HEROUI_RADII = ['sm', 'md', 'lg', 'xl'];

const heroui = (variable: string): Pair => ({
  light: `var(--${variable})`,
  dark: `var(--${variable})`,
});

/** SwipeUI tokens pointed at the detected library's theme variables. */
const HEROUI_MAP: Partial<Record<ColorToken, Pair>> = {
  card: heroui('surface'),
  'card-foreground': heroui('surface-foreground'),
  popover: heroui('overlay'),
  'popover-foreground': heroui('overlay-foreground'),
  primary: heroui('accent'),
  'primary-foreground': heroui('accent-foreground'),
  secondary: heroui('default'),
  'secondary-foreground': heroui('default-foreground'),
  'muted-foreground': heroui('muted'),
  destructive: heroui('danger'),
  'destructive-foreground': heroui('danger-foreground'),
  input: heroui('border'),
  ring: heroui('focus'),
  'surface-elevated': heroui('surface-secondary'),
  'glass-tint': {
    light: 'color-mix(in oklab, var(--overlay) 60%, transparent)',
    dark: 'color-mix(in oklab, var(--overlay) 80%, transparent)',
  },
  'tab-active': heroui('accent'),
  'tab-inactive': heroui('muted'),
  success: heroui('success'),
  'success-foreground': heroui('success-foreground'),
  warning: heroui('warning'),
  'warning-foreground': heroui('warning-foreground'),
};

export type ThemeSource = 'swipeui' | 'shadcn' | 'heroui' | 'none';

function defined(css: string, prefix: string) {
  return new Set(
    [...css.matchAll(new RegExp(`--${prefix}-([a-z0-9-]+)\\s*:`, 'g'))].map((m) => m[1] ?? ''),
  );
}

export function usesHeroUi(css: string, dependencies: Readonly<Record<string, string>>) {
  return 'heroui-native' in dependencies || /heroui-native\/styles/.test(css);
}

/** Which theme the project already has. */
export function detectTheme(
  css: string,
  dependencies: Readonly<Record<string, string>>,
): ThemeSource {
  if (usesHeroUi(css, dependencies)) return 'heroui';
  const colors = defined(css, 'color');
  if (COLOR_TOKENS.every((token) => colors.has(token))) return 'swipeui';
  if (['background', 'foreground', 'primary'].every((token) => colors.has(token))) return 'shadcn';
  return 'none';
}

export type ThemePlan = {
  source: ThemeSource;
  /** Tokens the block adds, as `color-surface`, `radius-sm`, `text-body`. */
  added: string[];
  /** The block to append to global.css, or undefined when nothing is missing. */
  block: string | undefined;
};

const START = '/* swipeui:theme:start';
const END = '/* swipeui:theme:end */';

/** The tokens SwipeUI needs that `css` (plus a detected library's stylesheet) doesn't define yet. */
export function missingTokens(css: string, dependencies: Readonly<Record<string, string>>) {
  const hero = usesHeroUi(css, dependencies);
  const colors = defined(css, 'color');
  const radii = defined(css, 'radius');
  const text = defined(css, 'text');
  if (hero) {
    HEROUI_COLORS.forEach((token) => colors.add(token));
    HEROUI_RADII.forEach((token) => radii.add(token));
  }
  return {
    colors: COLOR_TOKENS.filter((token) => !colors.has(token)),
    radii: Object.keys(RADIUS_TOKENS).filter(
      (token) => !radii.has(token),
    ) as (keyof typeof RADIUS_TOKENS)[],
    text: Object.keys(TEXT_TOKENS).filter(
      (token) => !text.has(token),
    ) as (keyof typeof TEXT_TOKENS)[],
    extra: (Object.keys(EXTRA_TOKENS) as ExtraToken[]).filter(
      (token) => !new RegExp(`--${token}\\s*:`).test(css),
    ),
    defined: colors,
  };
}

function colorValue(token: ColorToken, source: ThemeSource, definedColors: Set<string>): Pair {
  if (source === 'heroui') return HEROUI_MAP[token] ?? DEFAULT_COLORS[token];
  const derived = DERIVED[token];
  if (source !== 'none' && derived && definedColors.has(derived.from)) return derived.value;
  return DEFAULT_COLORS[token];
}

const LABELS: Record<ThemeSource, string> = {
  swipeui: 'SwipeUI tokens',
  shadcn: 'SwipeUI extras derived from your existing tokens',
  heroui: "SwipeUI tokens mapped onto your component library's theme variables",
  none: 'SwipeUI default tokens (light and dark)',
};

export function describeTheme(source: ThemeSource) {
  return LABELS[source];
}

export function planTheme(css: string, dependencies: Readonly<Record<string, string>>): ThemePlan {
  const source = detectTheme(css, dependencies);
  const missing = missingTokens(css, dependencies);
  const added = [
    ...missing.colors.map((token) => `color-${token}`),
    ...missing.radii.map((token) => `radius-${token}`),
    ...missing.text.map((token) => `text-${token}`),
    ...missing.extra,
  ];
  if (added.length === 0) return { source, added, block: undefined };

  const lines = [
    `${START} · Added by npx @swipeui/cli init. Edit the values freely; init only adds missing tokens. */`,
  ];
  if (missing.radii.length > 0 || missing.text.length > 0 || missing.extra.length > 0) {
    lines.push('@theme {');
    for (const token of missing.radii) lines.push(`  --radius-${token}: ${RADIUS_TOKENS[token]};`);
    for (const token of missing.text) lines.push(`  --text-${token}: ${TEXT_TOKENS[token]};`);
    for (const token of missing.extra) lines.push(`  --${token}: ${EXTRA_TOKENS[token]};`);
    lines.push('}');
    const fonts = missing.extra.filter((token) => token.startsWith('font-'));
    if (fonts.length > 0) {
      lines.push('@layer theme {', '  :root {', '    @variant android {');
      for (const token of fonts) {
        lines.push(`      --${token}: ${token === 'font-mono' ? 'monospace' : 'sans-serif'};`);
      }
      lines.push('    }', '  }', '}');
    }
  }
  if (missing.colors.length > 0) {
    if (lines.length > 1) lines.push('');
    lines.push('@layer theme {', '  :root {');
    for (const mode of ['light', 'dark'] as const) {
      lines.push(`    @variant ${mode} {`);
      for (const token of missing.colors) {
        lines.push(`      --color-${token}: ${colorValue(token, source, missing.defined)[mode]};`);
      }
      lines.push('    }');
    }
    lines.push('  }', '}');
  }
  if (missing.extra.some((token) => token.startsWith('shadow-'))) lines.push(SHADOW_UTILITIES);
  lines.push(END);
  return { source, added, block: lines.join('\n') };
}

const IMPORTS = [
  { name: 'tailwindcss', pattern: /@import\s+['"]tailwindcss['"]/ },
  { name: 'uniwind', pattern: /@import\s+['"]uniwind['"]/ },
];

/** global.css with Tailwind and Uniwind imported and the theme block appended. */
export function applyTheme(css: string, block: string | undefined) {
  const missingImports = IMPORTS.filter(({ pattern }) => !pattern.test(css)).map(
    ({ name }) => `@import '${name}';`,
  );
  let next = css;
  if (missingImports.length > 0) {
    next = `${missingImports.join('\n')}\n${next.length > 0 ? '\n' : ''}${next}`;
  }
  if (block) next = `${next.replace(/\s*$/, '')}${next.trim() ? '\n\n' : ''}${block}\n`;
  return next;
}

/** Whether global.css imports Tailwind and Uniwind. */
export function hasStylingImports(css: string) {
  return IMPORTS.every(({ pattern }) => pattern.test(css));
}
