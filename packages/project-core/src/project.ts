import path from 'node:path';
import { parse as parseJsonc } from 'jsonc-parser';
import { z } from 'zod';
import { CliError } from './errors.ts';

/** Files the CLI reads, relative to the project root. Missing ones are skipped. */
export const PROJECT_FILES = [
  'package.json',
  'tsconfig.json',
  'app.json',
  'components.json',
  '.gitignore',
  'metro.config.js',
  'metro.config.cjs',
  'babel.config.js',
  'babel.config.cjs',
  'android/gradle.properties',
  'global.css',
  'src/global.css',
  'app/global.css',
  'globals.css',
  'src/globals.css',
  'src/app/_layout.tsx',
  'app/_layout.tsx',
  'src/app/_layout.jsx',
  'app/_layout.jsx',
  'App.tsx',
  'App.jsx',
  'App.js',
  'src/App.tsx',
  'index.js',
  'index.ts',
  // The env files shadcn loads, in its order. Read for the licence key, never printed.
  '.env.local',
  '.env.development.local',
  '.env.development',
  '.env',
] as const;

export const ENV_FILES = ['.env.local', '.env.development.local', '.env.development', '.env'];

/** Where the root component lives: Expo Router layouts first, then classic entry files. */
export const ENTRY_FILES = [
  'src/app/_layout.tsx',
  'app/_layout.tsx',
  'src/app/_layout.jsx',
  'app/_layout.jsx',
  'App.tsx',
  'App.jsx',
  'App.js',
  'src/App.tsx',
];

const GLOBAL_CSS_FILES = [
  'global.css',
  'src/global.css',
  'app/global.css',
  'globals.css',
  'src/globals.css',
];

/** Everything the CLI knows about a project's files, read by `io/` and inspected here. */
export type ProjectSnapshot = {
  root: string;
  /** File contents by POSIX path relative to the root. */
  files: ReadonlyMap<string, string>;
  /** Root-level and `src/` TypeScript declaration files (`*.d.ts`), by relative path. */
  declarations?: ReadonlyMap<string, string>;
  /** Whether `src/` exists. */
  hasSrcDir: boolean;
  /** Lockfile names in the root or the nearest parent folder that has one (monorepos). */
  lockfiles: readonly string[];
};

export type PackageManager = 'pnpm' | 'yarn' | 'bun' | 'npm';

export type Project = {
  /** `expo` when Expo CLI starts Metro; `bare` when the React Native CLI does. */
  kind: 'expo' | 'bare';
  /** The Expo SDK major version, when `expo` is installed (bare apps with Expo modules too). */
  expoSdk: number | undefined;
  reactNative: string | undefined;
  packageManager: PackageManager;
  /** Every dependency and devDependency name with its range. */
  dependencies: Readonly<Record<string, string>>;
  /** The tsconfig path alias, such as `@/` → `src`. */
  alias: { prefix: string; dir: string } | undefined;
  /** Alias imports only work when Expo CLI's Metro applies tsconfig paths. */
  importStyle: 'alias' | 'relative';
  /** The folder `components/swipeui/...` targets are written under: `src` or ''. */
  baseDir: string;
  styling: 'uniwind' | 'nativewind' | 'none';
  /** The CSS file Uniwind reads, when it exists. */
  globalCss: string | undefined;
  metroConfig: string | undefined;
  babelConfig: string | undefined;
};

const packageJsonSchema = z.object({
  dependencies: z.record(z.string(), z.string()).optional(),
  devDependencies: z.record(z.string(), z.string()).optional(),
  scripts: z.record(z.string(), z.string()).optional(),
});

export function parsePackageJson(content: string | undefined) {
  if (content === undefined) {
    throw new CliError(
      'no-project',
      'No package.json here.',
      "Run this in your app's folder, or pass --cwd <path>.",
    );
  }
  let json: unknown;
  try {
    json = JSON.parse(content);
  } catch {
    throw new CliError(
      'invalid-config',
      "package.json isn't valid JSON.",
      'Fix package.json, then run the command again.',
    );
  }
  const parsed = packageJsonSchema.safeParse(json);
  if (!parsed.success) {
    throw new CliError(
      'invalid-config',
      "package.json doesn't look like a package manifest.",
      'Fix package.json, then run the command again.',
    );
  }
  return parsed.data;
}

/** The major version in a range such as `~58.0.16` or `^58.0.0`. */
export function majorOf(range: string | undefined) {
  const match = /(\d+)\.\d+/.exec(range ?? '');
  return match ? Number(match[1]) : undefined;
}

/** `0.88.0` from `^0.88.0`, or undefined. */
export function versionOf(range: string | undefined) {
  return /\d+\.\d+(?:\.\d+)?/.exec(range ?? '')?.[0];
}

export function packageManagerFor(lockfiles: readonly string[]): PackageManager {
  if (lockfiles.includes('pnpm-lock.yaml')) return 'pnpm';
  if (lockfiles.includes('yarn.lock')) return 'yarn';
  if (lockfiles.includes('bun.lock') || lockfiles.includes('bun.lockb')) return 'bun';
  return 'npm';
}

const tsconfigSchema = z.object({
  compilerOptions: z
    .object({
      baseUrl: z.string().optional(),
      paths: z.record(z.string(), z.array(z.string())).optional(),
    })
    .optional(),
});

/**
 * The project's catch-all path alias from tsconfig.json: `"@/*": ["./src/*"]`
 * gives `{ prefix: '@/', dir: 'src' }`. Prefers `@/*`, then `~/*`.
 */
export function findAlias(tsconfig: string | undefined) {
  if (tsconfig === undefined) return undefined;
  const parsed = tsconfigSchema.safeParse(parseJsonc(tsconfig, [], { allowTrailingComma: true }));
  const options = parsed.success ? parsed.data.compilerOptions : undefined;
  const paths = options?.paths ?? {};
  const candidates = Object.entries(paths).filter(
    ([key, targets]) => /^[^*]+\/\*$/.test(key) && /^[^*]*\*$/.test(targets[0] ?? ''),
  );
  const rank = (key: string) => (key === '@/*' ? 0 : key === '~/*' ? 1 : 2);
  const [key, targets] = candidates.sort(([a], [b]) => rank(a) - rank(b))[0] ?? [];
  if (!key || !targets?.[0]) return undefined;
  const dir = path.posix.normalize(
    path.posix.join(options?.baseUrl ?? '.', targets[0].slice(0, -1)),
  );
  // Aliases that point outside the project can't hold its components.
  if (dir.startsWith('..')) return undefined;
  return {
    prefix: key.slice(0, -1),
    dir: dir === '.' || dir === './' ? '' : dir.replace(/\/$/, ''),
  };
}

/** The CSS entry Uniwind is configured with in metro.config.js, as a project path. */
export function cssEntryFromMetro(metro: string | undefined) {
  const match = /cssEntryFile\s*:\s*(['"])([^'"]+)\1/.exec(metro ?? '');
  return match?.[2] ? path.posix.normalize(match[2]) : undefined;
}

export function detectProject(snapshot: ProjectSnapshot): Project {
  const { files } = snapshot;
  const manifest = parsePackageJson(files.get('package.json'));
  const dependencies = { ...manifest.devDependencies, ...manifest.dependencies };
  if (!dependencies['react-native']) {
    throw new CliError(
      'not-react-native',
      "This project doesn't depend on react-native.",
      'SwipeUI is for Expo and React Native apps. Run this in your app’s folder, or pass --cwd <path>.',
    );
  }

  const startedByReactNativeCli =
    '@react-native-community/cli' in dependencies ||
    /^react-native\s+start/.test(manifest.scripts?.start ?? '');
  const kind = dependencies.expo && !startedByReactNativeCli ? 'expo' : 'bare';
  const alias = findAlias(files.get('tsconfig.json'));
  const importStyle = kind === 'expo' && alias ? 'alias' : 'relative';

  const metroConfig = ['metro.config.js', 'metro.config.cjs'].find((file) => files.has(file));
  const metroSource = metroConfig ? files.get(metroConfig) : undefined;
  const cssEntry = cssEntryFromMetro(metroSource);
  const globalCss = [cssEntry, ...GLOBAL_CSS_FILES].find(
    (file): file is string => file !== undefined && files.has(file),
  );

  return {
    kind,
    expoSdk: majorOf(dependencies.expo),
    reactNative: versionOf(dependencies['react-native']),
    packageManager: packageManagerFor(snapshot.lockfiles),
    dependencies,
    alias,
    importStyle,
    baseDir: importStyle === 'alias' && alias ? alias.dir : snapshot.hasSrcDir ? 'src' : '',
    styling: dependencies.uniwind ? 'uniwind' : dependencies.nativewind ? 'nativewind' : 'none',
    globalCss,
    metroConfig,
    babelConfig: ['babel.config.js', 'babel.config.cjs'].find((file) => files.has(file)),
  };
}

/** Stops `init` and `add` in NativeWind projects: the items are styled with Uniwind. */
export function requireUniwindProject(project: Pick<Project, 'styling'>) {
  if (project.styling !== 'nativewind') return;
  throw new CliError(
    'unsupported-styling',
    'This project uses NativeWind. SwipeUI components are styled with Uniwind.',
    'Move to Uniwind (https://docs.uniwind.dev), then run npx @swipeui/cli init.',
  );
}

/** The project path an item file is written to: `components/swipeui/ui/button.tsx` → `src/components/swipeui/ui/button.tsx`. */
export function destinationFor(project: Pick<Project, 'baseDir'>, target: string) {
  return project.baseDir ? `${project.baseDir}/${target}` : target;
}

/** One line that describes the project, for the first line of human output. */
export function describeProject(project: Project) {
  const parts = [
    project.expoSdk ? `Expo SDK ${project.expoSdk}` : undefined,
    project.reactNative ? `React Native ${project.reactNative}` : undefined,
    project.kind === 'bare' ? 'React Native CLI' : undefined,
    project.packageManager,
    project.importStyle === 'alias' && project.alias
      ? `alias ${project.alias.prefix} → ${project.alias.dir || '.'}/`
      : 'relative imports',
  ];
  return parts.filter(Boolean).join(' · ');
}

/** The JSON summary of a project in `--json` output. */
export function projectSummary(project: Project) {
  return {
    kind: project.kind,
    expoSdk: project.expoSdk ?? null,
    reactNative: project.reactNative ?? null,
    packageManager: project.packageManager,
    importStyle: project.importStyle,
    componentsDir: destinationFor(project, 'components/swipeui'),
  };
}
