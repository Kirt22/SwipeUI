import path from 'node:path';
import { z } from 'zod';
import { CliError } from './errors.ts';

/**
 * Edits `init` makes to config files. Each returns what to do; nothing here
 * touches the disk. When a file has a shape we don't recognise, we return
 * `manual` with the exact step instead of guessing.
 */
export type ConfigEdit =
  | { action: 'create' | 'update'; content: string }
  | { action: 'unchanged' }
  | { action: 'manual'; step: string };

const DEFAULT_EXPO_METRO = (
  cssEntry: string,
) => `const { getDefaultConfig } = require('expo/metro-config');
const { withUniwindConfig } = require('uniwind/metro');

module.exports = withUniwindConfig(getDefaultConfig(__dirname), {
  cssEntryFile: '${cssEntry}',
});
`;

const REQUIRE_LINE = /^(?:const|let|var)\s.*\brequire\(.*\);?[ \t]*$/gm;

function balanced(expression: string) {
  let depth = 0;
  for (const char of expression) {
    if (char === '(' || char === '{' || char === '[') depth += 1;
    if (char === ')' || char === '}' || char === ']') depth -= 1;
    if (depth < 0) return false;
  }
  return depth === 0;
}

/** Wraps metro.config.js with Uniwind's `withUniwindConfig`. `cssEntry` is like `./global.css`. */
export function planMetro(
  source: string | undefined,
  { cssEntry, kind }: { cssEntry: string; kind: 'expo' | 'bare' },
): ConfigEdit {
  const manual = {
    action: 'manual' as const,
    step: `Wrap the export in metro.config.js: module.exports = withUniwindConfig(config, { cssEntryFile: '${cssEntry}' }), with const { withUniwindConfig } = require('uniwind/metro'). Keep withUniwindConfig outermost.`,
  };
  if (source === undefined) {
    return kind === 'expo' ? { action: 'create', content: DEFAULT_EXPO_METRO(cssEntry) } : manual;
  }
  if (source.includes('withUniwindConfig(')) return { action: 'unchanged' };

  const exports = [...source.matchAll(/^module\.exports\s*=\s*(.+?);?[ \t]*$/gm)];
  const match = exports[0];
  const expression = match?.[1]?.trim();
  if (exports.length !== 1 || !match || !expression || !balanced(expression)) return manual;

  const wrapped = `module.exports = withUniwindConfig(${expression}, {\n  cssEntryFile: '${cssEntry}',\n});`;
  let next = source.replace(match[0], wrapped);
  const requireLine = "const { withUniwindConfig } = require('uniwind/metro');";
  const requires = [...next.matchAll(REQUIRE_LINE)];
  const last = requires.at(-1);
  if (last?.index !== undefined) {
    const end = last.index + last[0].length;
    next = `${next.slice(0, end)}\n${requireLine}${next.slice(end)}`;
  } else {
    next = `${requireLine}\n\n${next}`;
  }
  return { action: 'update', content: next };
}

/** `./global.css` relative to the project root. */
export function cssEntryPath(globalCss: string) {
  return `./${globalCss}`;
}

/** Whether `entry` imports the given CSS file. */
export function importsCss(entry: string, globalCss: string) {
  return new RegExp(
    `import\\s+['"][^'"]*${path.posix.basename(globalCss).replace('.', '\\.')}['"]`,
  ).test(entry);
}

/** Adds `import '<relative>/global.css';` as the entry file's first line. */
export function planCssImport(entryPath: string, entry: string, globalCss: string): ConfigEdit {
  if (importsCss(entry, globalCss)) return { action: 'unchanged' };
  let relative = path.posix.relative(path.posix.dirname(entryPath), globalCss);
  if (!relative.startsWith('.')) relative = `./${relative}`;
  return { action: 'update', content: `import '${relative}';\n${entry}` };
}

/** Whether the shadcn-style env files are ignored by this .gitignore (simple patterns only). */
export function ignoresEnvFiles(gitignore: string | undefined) {
  const lines = (gitignore ?? '').split(/\r?\n/).map((line) => line.trim());
  return lines.some((line) =>
    ['.env*', '.env*.local', '*.local', '/.env*', '/.env*.local'].includes(line),
  );
}

export function planGitignore(gitignore: string | undefined): ConfigEdit {
  if (ignoresEnvFiles(gitignore)) return { action: 'unchanged' };
  const entry = '# Local env files, including the SwipeUI licence key\n.env*.local\n';
  if (gitignore === undefined) return { action: 'create', content: entry };
  const separator = gitignore.length === 0 || gitignore.endsWith('\n') ? '' : '\n';
  return { action: 'update', content: `${gitignore}${separator}\n${entry}` };
}

/** Where `init` declares `*.css` imports for TypeScript. */
export const CSS_DECLARATION_FILE = 'css.d.ts';

const declaresCss = /declare\s+module\s+['"]\*\.css['"]/;

/**
 * TypeScript 6 checks side-effect imports, so `import './global.css'` needs a
 * `*.css` module declaration. `declarations` holds the project's root-level
 * and `src/` `.d.ts` files. Only TypeScript projects need this.
 */
export function planCssDeclaration(declarations: ReadonlyMap<string, string>): ConfigEdit {
  if ([...declarations.values()].some((text) => declaresCss.test(text)))
    return { action: 'unchanged' };
  return {
    action: 'create',
    content:
      "// CSS is compiled by Metro and Uniwind, not by TypeScript.\ndeclare module '*.css';\n",
  };
}

export const FREE_REGISTRY_KEY = '@swipeui';
export const PRO_REGISTRY_KEY = '@swipeui-pro';

/** The two registry entries for components.json. */
export function registryEntries(baseUrl: string) {
  return {
    [FREE_REGISTRY_KEY]: `${baseUrl}/r/{name}.json`,
    [PRO_REGISTRY_KEY]: {
      url: `${baseUrl}/api/r/pro/{name}`,
      // shadcn expands ${VAR} from .env.local; the key itself is never written here.
      headers: { Authorization: 'Bearer ${SWIPEUI_LICENSE_KEY}' },
    },
  };
}

/** components.json for a new project, valid against shadcn's schema. */
export function newComponentsJson({
  baseUrl,
  aliasPrefix,
  globalCss,
}: {
  baseUrl: string;
  aliasPrefix: string;
  globalCss: string;
}) {
  return {
    $schema: 'https://ui.shadcn.com/schema.json',
    style: 'new-york',
    rsc: false,
    tsx: true,
    tailwind: { config: '', css: globalCss, baseColor: 'neutral', cssVariables: true },
    aliases: {
      components: `${aliasPrefix}components`,
      utils: `${aliasPrefix}components/swipeui/lib/cn`,
      ui: `${aliasPrefix}components/swipeui/ui`,
      lib: `${aliasPrefix}components/swipeui/lib`,
      hooks: `${aliasPrefix}components/swipeui/hooks`,
    },
    registries: registryEntries(baseUrl),
  };
}

const componentsJsonSchema = z.looseObject({
  registries: z.record(z.string(), z.unknown()).optional(),
});

export function parseComponentsJson(content: string) {
  let json: unknown;
  try {
    json = JSON.parse(content);
  } catch {
    throw new CliError(
      'invalid-config',
      "components.json isn't valid JSON.",
      'Fix components.json, or delete it and run `npx @swipeui/cli init` again.',
    );
  }
  const parsed = componentsJsonSchema.safeParse(json);
  if (!parsed.success) {
    throw new CliError(
      'invalid-config',
      "components.json isn't an object.",
      'Fix components.json, or delete it and run `npx @swipeui/cli init` again.',
    );
  }
  return parsed.data;
}

/**
 * Writes components.json, or adds the SwipeUI registries to an existing one
 * (projects set up for shadcn already have one). Other fields are kept.
 */
export function planComponentsJson(
  existing: string | undefined,
  options: { baseUrl: string; aliasPrefix: string; globalCss: string },
): ConfigEdit {
  if (existing === undefined) {
    return {
      action: 'create',
      content: `${JSON.stringify(newComponentsJson(options), null, 2)}\n`,
    };
  }
  const config = parseComponentsJson(existing);
  const registries = config.registries ?? {};
  const missing = Object.entries(registryEntries(options.baseUrl)).filter(
    ([key]) => !(key in registries),
  );
  if (missing.length === 0) return { action: 'unchanged' };
  const next = { ...config, registries: { ...registries, ...Object.fromEntries(missing) } };
  return { action: 'update', content: `${JSON.stringify(next, null, 2)}\n` };
}

/** Whether components.json has the `@swipeui` registry `init` adds. Throws when it can't be read. */
export function hasSwipeuiRegistry(content: string | undefined) {
  if (content === undefined) return false;
  return FREE_REGISTRY_KEY in (parseComponentsJson(content).registries ?? {});
}

/** The registry base URL in components.json's `@swipeui` entry, if it has one. */
export function registryUrlFromComponentsJson(content: string | undefined) {
  if (content === undefined) return undefined;
  try {
    const entry = parseComponentsJson(content).registries?.[FREE_REGISTRY_KEY];
    const url = typeof entry === 'string' ? entry : undefined;
    return url?.endsWith('/r/{name}.json') ? url.slice(0, -'/r/{name}.json'.length) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The Babel setup Reanimated 4 needs: `babel-preset-expo` adds the worklets
 * plugin itself; other presets need `react-native-worklets/plugin`.
 */
export function babelHasWorklets(babel: string | undefined, kind: 'expo' | 'bare') {
  if (babel === undefined) return kind === 'expo';
  return babel.includes('babel-preset-expo') || babel.includes('react-native-worklets/plugin');
}
