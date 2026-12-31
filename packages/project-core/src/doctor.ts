import { findSpecifiers, packageName, parseStamp } from '@repo/registry-core';
import {
  babelHasWorklets,
  ignoresEnvFiles,
  importsCss,
  registryUrlFromComponentsJson,
} from './config-files.ts';
import { licenseKey, publicKeyFiles } from './env.ts';
import type { Env } from './env.ts';
import { formatCommand, installCommands } from './install.ts';
import { ENTRY_FILES, destinationFor } from './project.ts';
import type { Project, ProjectSnapshot } from './project.ts';
import { inspectTheme, themePath } from './theme-file.ts';
import { registeredThemes } from './theme-metro.ts';
import { hasStylingImports, missingTokens } from './theme.ts';

/** Expo SDKs SwipeUI items are built and tested against (support policy: current and previous). */
export const SUPPORTED_EXPO_SDKS = [57, 58];

export type Check = {
  id: string;
  status: 'ok' | 'warn' | 'problem';
  message: string;
  fix?: string;
};

const ok = (id: string, message: string): Check => ({ id, status: 'ok', message });
const warn = (id: string, message: string, fix?: string): Check => ({
  id,
  status: 'warn',
  message,
  ...(fix ? { fix } : {}),
});
const problem = (id: string, message: string, fix: string): Check => ({
  id,
  status: 'problem',
  message,
  fix,
});

const IMPLICIT_PACKAGES = new Set(['react', 'react-native']);

function install(project: Project, packages: string[]) {
  const [command] = installCommands(project, { dependencies: packages, devDependencies: [] });
  return command ? formatCommand(command) : '';
}

/**
 * Every check `doctor` runs. `installed` holds the files under the project's
 * components/swipeui folder. Nothing here prints the licence key.
 */
export function runChecks(
  snapshot: ProjectSnapshot,
  project: Project,
  installed: ReadonlyMap<string, string>,
  env: Env,
): Check[] {
  const { files } = snapshot;
  const deps = project.dependencies;
  const checks: Check[] = [];
  const supported = SUPPORTED_EXPO_SDKS.join(' and ');

  // Versions and architecture.
  if (project.expoSdk === undefined) {
    checks.push(
      warn(
        'expo-modules',
        "Expo modules aren't installed. Items that use expo-haptics or other Expo packages need them.",
        'npx install-expo-modules@latest',
      ),
    );
  } else if (SUPPORTED_EXPO_SDKS.includes(project.expoSdk)) {
    checks.push(ok('expo-sdk', `Expo SDK ${project.expoSdk} (supported: ${supported})`));
  } else if (project.expoSdk > Math.max(...SUPPORTED_EXPO_SDKS)) {
    checks.push(
      warn(
        'expo-sdk',
        `Expo SDK ${project.expoSdk} is newer than the SDKs this CLI was tested with (${supported}).`,
        'Run npx @swipeui/cli@latest doctor to see whether a newer CLI supports it. Until then, items may need changes.',
      ),
    );
  } else {
    const latest = Math.max(...SUPPORTED_EXPO_SDKS);
    checks.push(
      problem(
        'expo-sdk',
        `Expo SDK ${project.expoSdk} isn't supported (supported: ${supported}).`,
        `Upgrade: npx expo install expo@^${latest}.0.0 && npx expo install --fix`,
      ),
    );
  }
  const minor = Number(/^0\.(\d+)/.exec(project.reactNative ?? '')?.[1] ?? NaN);
  const appJson = files.get('app.json') ?? '';
  const gradle = files.get('android/gradle.properties') ?? '';
  if (minor >= 82) {
    checks.push(
      ok(
        'new-architecture',
        `New Architecture (always on from React Native 0.82; you have ${project.reactNative})`,
      ),
    );
  } else if (
    /"newArchEnabled"\s*:\s*false/.test(appJson) ||
    /^newArchEnabled\s*=\s*false/m.test(gradle)
  ) {
    checks.push(
      problem(
        'new-architecture',
        'The New Architecture is turned off. SwipeUI needs it.',
        'Remove newArchEnabled: false from app.json and android/gradle.properties.',
      ),
    );
  } else {
    checks.push(ok('new-architecture', 'New Architecture'));
  }

  // Styling.
  if (project.styling === 'nativewind') {
    checks.push(
      problem(
        'uniwind',
        'This project uses NativeWind. SwipeUI components are styled with Uniwind.',
        'Move to Uniwind (https://docs.uniwind.dev), then run npx @swipeui/cli init.',
      ),
    );
  } else if (project.styling === 'none') {
    checks.push(problem('uniwind', "Uniwind isn't installed.", 'npx @swipeui/cli init'));
  } else {
    const metro = project.metroConfig ? (files.get(project.metroConfig) ?? '') : '';
    const css = project.globalCss ? (files.get(project.globalCss) ?? '') : undefined;
    const entry = ENTRY_FILES.find((file) => files.has(file));
    const cssImported =
      project.globalCss !== undefined &&
      ENTRY_FILES.some((file) => importsCss(files.get(file) ?? '', project.globalCss ?? ''));
    const issues = [
      metro.includes('withUniwindConfig(')
        ? undefined
        : 'metro.config.js isn’t wrapped with withUniwindConfig',
      css === undefined
        ? 'there’s no global.css'
        : hasStylingImports(css)
          ? undefined
          : 'global.css doesn’t import tailwindcss and uniwind',
      css === undefined || cssImported || entry === undefined
        ? undefined
        : `${entry} doesn’t import ${project.globalCss}`,
    ].filter((issue): issue is string => issue !== undefined);
    checks.push(
      issues.length === 0
        ? ok('uniwind', 'Uniwind with Metro and global.css')
        : problem('uniwind', `Uniwind setup: ${issues.join('; ')}.`, 'npx @swipeui/cli init'),
    );
    if (css !== undefined) {
      const file = themePath(project.globalCss ?? 'global.css');
      const themeCss = files.get(file);
      const importCount = [...css.matchAll(/@import\s+['"]\.\/swipeui-theme\.css['"]/g)].length;
      const connected = themeCss !== undefined && importCount === 1;
      checks.push(
        connected
          ? ok('theme-file', `${file} imported once`)
          : problem(
              'theme-file',
              themeCss === undefined
                ? `${file} is missing (legacy inline themes need migration).`
                : `global.css must import ${file} exactly once.`,
              'npx @swipeui/cli init',
            ),
      );
      if (connected) {
        try {
          const theme = inspectTheme(themeCss);
          const variants = theme.variants;
          const all = new Set([...variants.values()].flatMap((values) => Object.keys(values)));
          const incomplete = [...variants]
            .filter(([, values]) => {
              const missing = missingTokens(
                Object.keys(values)
                  .map((key) => `--${key}: present;`)
                  .join('\n'),
                deps,
              );
              return (
                [...all].some((key) => !(key in values)) ||
                missing.colors.length +
                  missing.radii.length +
                  missing.text.length +
                  missing.extra.length >
                  0
              );
            })
            .map(([name]) => name);
          // `init` completes the base theme only; an extra preset is completed by adding it again.
          const presets = [
            ...new Set(
              incomplete
                .filter((name) => theme.extras.includes(name))
                .map((name) => name.replace(/-(?:light|dark)$/, '')),
            ),
          ];
          const base =
            !variants.has('light') ||
            !variants.has('dark') ||
            incomplete.some((name) => !theme.extras.includes(name));
          checks.push(
            base || presets.length > 0
              ? problem(
                  'theme-variants',
                  incomplete.length > 0
                    ? `Theme variants have incomplete variable sets: ${incomplete.join(', ')}.`
                    : 'The theme needs both a light and a dark variant.',
                  [
                    ...(base ? ['npx @swipeui/cli init'] : []),
                    ...(presets.length > 0
                      ? [`npx @swipeui/cli theme add ${presets.join(' ')}`]
                      : []),
                  ].join(' && '),
                )
              : ok('theme-variants', 'Complete variable sets in every theme'),
          );
          const registered = registeredThemes(metro);
          const missingThemes = theme.extras.filter((name) => !registered?.includes(name));
          checks.push(
            missingThemes.length
              ? problem(
                  'extra-themes',
                  `Extra themes are not registered or cannot be verified: ${missingThemes.join(', ')}.`,
                  `Add them to withUniwindConfig extraThemes in ${project.metroConfig ?? 'metro.config.js'}.`,
                )
              : ok('extra-themes', 'Extra themes registered in Metro'),
          );
        } catch {
          checks.push(
            problem(
              'theme-variants',
              'The theme file has invalid CSS or managed markers.',
              'Fix the theme file, then run doctor again.',
            ),
          );
        }
      }
      const missing = missingTokens(connected ? `${css}\n${themeCss}` : css, deps);
      const count =
        missing.colors.length + missing.radii.length + missing.text.length + missing.extra.length;
      checks.push(
        count === 0
          ? ok('tokens', 'SwipeUI tokens defined')
          : problem(
              'tokens',
              `${count} SwipeUI token${count === 1 ? ' is' : 's are'} missing from ${project.globalCss} (${[...missing.colors.map((t) => `color-${t}`), ...missing.radii.map((t) => `radius-${t}`), ...missing.text.map((t) => `text-${t}`), ...missing.extra].slice(0, 4).join(', ')}${count > 4 ? ', …' : ''}).`,
              'npx @swipeui/cli init',
            ),
      );
    }
  }

  // Reanimated and worklets.
  if ('react-native-reanimated' in deps) {
    const worklets = 'react-native-worklets' in deps;
    const babel = babelHasWorklets(
      project.babelConfig ? files.get(project.babelConfig) : undefined,
      project.kind,
    );
    checks.push(
      !worklets
        ? problem(
            'reanimated',
            'react-native-worklets is missing (Reanimated 4 needs it).',
            install(project, ['react-native-worklets']),
          )
        : !babel
          ? problem(
              'reanimated',
              'Babel doesn’t load the worklets plugin.',
              "Add 'react-native-worklets/plugin' as the last entry in plugins in your Babel config.",
            )
          : ok('reanimated', 'Reanimated with worklets'),
    );
  }

  // Installed items: their imports, stamps and alias.
  const componentsDir = destinationFor(project, 'components/swipeui');
  const missingPackages = new Map<string, Set<string>>();
  const unstamped: string[] = [];
  const badAlias: string[] = [];
  for (const [file, content] of installed) {
    const stamp = parseStamp(content);
    if (!stamp) unstamped.push(file);
    const owner =
      stamp?.name ??
      file
        .split('/')
        .pop()
        ?.replace(/\.tsx?$/, '') ??
      file;
    for (const specifier of findSpecifiers(content)) {
      if (specifier.startsWith('.')) continue;
      if (/^[@~#]\//.test(specifier)) {
        if (project.importStyle !== 'alias' || !specifier.startsWith(project.alias?.prefix ?? '\0'))
          badAlias.push(file);
        continue;
      }
      const name = packageName(specifier);
      if (IMPLICIT_PACKAGES.has(name) || specifier.startsWith('node:') || name in deps) continue;
      missingPackages.set(name, (missingPackages.get(name) ?? new Set()).add(owner));
    }
  }
  for (const [name, owners] of missingPackages) {
    checks.push(
      problem(
        `dependency:${name}`,
        `${name} is missing (${[...owners].join(', ')} ${owners.size === 1 ? 'needs' : 'need'} it).`,
        install(project, [name]),
      ),
    );
  }
  if (badAlias.length > 0) {
    checks.push(
      problem(
        'alias',
        `${[...new Set(badAlias)].join(', ')} ${badAlias.length === 1 ? 'uses an import alias' : 'use import aliases'} this project can’t resolve.`,
        'Add the items again with npx @swipeui/cli add <item> --overwrite; the CLI writes imports that work here.',
      ),
    );
  }
  if (unstamped.length > 0) {
    checks.push(
      warn(
        'stamps',
        `${unstamped.length} file${unstamped.length === 1 ? '' : 's'} in ${componentsDir} ${unstamped.length === 1 ? 'has' : 'have'} no // swipeui: version stamp, so updates can’t be tracked.`,
        'Add the item again with npx @swipeui/cli add <item> --overwrite.',
      ),
    );
  }

  // components.json.
  const componentsJson = files.get('components.json');
  if (componentsJson === undefined) {
    checks.push(problem('components-json', 'components.json is missing.', 'npx @swipeui/cli init'));
  } else if (registryUrlFromComponentsJson(componentsJson) === undefined) {
    checks.push(
      warn('components-json', 'components.json has no @swipeui registry.', 'npx @swipeui/cli init'),
    );
  } else {
    checks.push(ok('components-json', 'components.json with the SwipeUI registries'));
  }

  // Licence key: only whether it is set, never its value.
  const exposed = publicKeyFiles(files);
  if (exposed.length > 0) {
    checks.push(
      problem(
        'license-key',
        `${exposed.join(', ')} puts the licence key in an EXPO_PUBLIC_ variable, which ships it inside your app.`,
        'Rename it to SWIPEUI_LICENSE_KEY (no EXPO_PUBLIC_ prefix).',
      ),
    );
  } else if (licenseKey(env, files)) {
    const inLocalFile = ['.env.local', '.env.development.local'].some((file) =>
      files.get(file)?.includes('SWIPEUI_LICENSE_KEY'),
    );
    checks.push(
      inLocalFile && !ignoresEnvFiles(files.get('.gitignore'))
        ? problem(
            'license-key',
            'Licence key: set, but .gitignore doesn’t ignore .env*.local.',
            'Add .env*.local to .gitignore.',
          )
        : ok('license-key', 'Licence key: set'),
    );
  } else {
    checks.push(ok('license-key', 'Licence key: not set (only needed for Pro)'));
  }

  return checks;
}
