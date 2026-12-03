import { readFileSync } from 'node:fs';
import { addStamp, builtItemSchema } from '@repo/registry-core';
import { requirePreset } from '../core/theme-file.ts';
import type { BuiltItem, Catalogue } from '@repo/registry-core';
import type { ProjectSnapshot } from '../core/project.ts';

/** A project snapshot from a plain object of files. */
export function snapshot(
  files: Record<string, string>,
  extra: Partial<ProjectSnapshot> = {},
): ProjectSnapshot {
  return {
    root: '/app',
    files: new Map(Object.entries(files)),
    hasSrcDir: true,
    lockfiles: ['pnpm-lock.yaml'],
    ...extra,
  };
}

export const expoPackage = JSON.stringify({
  dependencies: {
    expo: '~58.0.16',
    'react-native': '0.88.0',
    uniwind: '1.13.0',
    tailwindcss: '4.3.3',
    'react-native-reanimated': '4.7.1',
    'react-native-worklets': '0.13.0',
  },
  scripts: { start: 'expo start' },
});

export const barePackage = JSON.stringify({
  dependencies: {
    expo: '~58.0.16',
    'react-native': '0.88.0',
    uniwind: '1.13.0',
    tailwindcss: '4.3.3',
  },
  devDependencies: { '@react-native-community/cli': '20.2.0' },
  scripts: { start: 'react-native start' },
});

export const aliasTsconfig = `{
  // Expo's base config
  "extends": "expo/tsconfig.base",
  "compilerOptions": {
    "paths": { "@/*": ["./src/*"], "@/assets/*": ["./assets/*"], },
  },
}`;

export const uniwindMetro = `const { getDefaultConfig } = require('expo/metro-config');
const { withUniwindConfig } = require('uniwind/metro');

module.exports = withUniwindConfig(getDefaultConfig(__dirname), {
  cssEntryFile: './global.css',
});
`;

/** React Native Reusables' Uniwind template global.css, shortened. */
export const reusablesCss = `@import "tailwindcss";
@import "uniwind";

@theme {
  --radius: 10px;
  --radius-sm: calc(var(--radius) - 4px);
}

@layer theme {
  :root {
    @variant light {
      --color-background: oklch(1 0 0);
      --color-foreground: oklch(0.145 0 0);
      --color-card: oklch(1 0 0);
      --color-primary: oklch(0.205 0 0);
      --color-primary-foreground: oklch(0.985 0 0);
      --color-secondary: oklch(0.97 0 0);
      --color-muted: oklch(0.97 0 0);
      --color-muted-foreground: oklch(0.556 0 0);
      --color-border: oklch(0.922 0 0);
    }
    @variant dark {
      --color-background: oklch(0.145 0 0);
    }
  }
}
`;

function built(
  name: string,
  type: Exclude<BuiltItem['type'], 'registry:theme'>,
  target: string,
  content: string,
  extra: Partial<BuiltItem> = {},
): BuiltItem {
  return {
    name,
    type,
    title: name,
    description: `The ${name} item.`,
    files: [
      {
        path: `registry/free/x/${name}/${name}.tsx`,
        type,
        target,
        content: addStamp(content, { name, version: '1.0.0' }),
      },
    ],
    meta: {
      version: '1.0.0',
      releasedAt: '2026-10-23',
      pro: false,
      family: type === 'registry:lib' ? 'lib' : 'ui',
      variants: [],
      platforms: ['ios', 'android'],
      minExpoSdk: 57,
      needsDevBuild: false,
    },
    ...extra,
  };
}

export const items: Record<string, BuiltItem> = {
  cn: built(
    'cn',
    'registry:lib',
    'components/swipeui/lib/cn.ts',
    "import { clsx } from 'clsx';\nexport const cn = clsx;\n",
    {
      dependencies: ['clsx@^2.1.1', 'tailwind-merge@^3.7.0'],
    },
  ),
  text: built(
    'text',
    'registry:ui',
    'components/swipeui/ui/text.tsx',
    "import { Text as RNText } from 'react-native';\nimport { cn } from '@/components/swipeui/lib/cn';\nexport const Text = RNText;\nexport const join = cn;\n",
    {
      registryDependencies: ['@swipeui/cn'],
    },
  ),
  button: built(
    'button',
    'registry:ui',
    'components/swipeui/ui/button.tsx',
    "import * as Haptics from 'expo-haptics';\nimport { cn } from '@/components/swipeui/lib/cn';\nimport { Text } from '@/components/swipeui/ui/text';\nexport const Button = () => [cn, Text, Haptics];\n",
    {
      dependencies: ['expo-haptics', 'class-variance-authority@^0.7.1'],
      registryDependencies: ['@swipeui/cn', '@swipeui/text'],
      meta: {
        version: '1.0.0',
        releasedAt: '2026-10-23',
        pro: false,
        family: 'ui',
        variants: ['default'],
        platforms: ['ios', 'android'],
        minExpoSdk: 57,
        needsDevBuild: true,
      },
    },
  ),
};

/** A theme preset as the registry builds it, from the verbatim copy in `fixtures/`. */
export function presetFixture(name: string) {
  return requirePreset(
    builtItemSchema.parse(
      JSON.parse(readFileSync(new URL(`./fixtures/theme-${name}.json`, import.meta.url), 'utf8')),
    ),
  );
}
for (const name of ['ink', 'cinema', 'ride', 'tempo', 'cupertino'])
  items[`theme-${name}`] = presetFixture(name);

export const catalogue: Catalogue = {
  generatedAt: '2026-10-23T10:00:00.000Z',
  items: Object.values(items).map((item) => ({
    name: item.name,
    title: item.title,
    description: item.description,
    family: item.meta.family,
    tier: 'free' as const,
    version: item.meta.version,
    releasedAt: item.meta.releasedAt,
    platforms: item.meta.platforms,
    type: item.type,
    ...(item.meta.preset ? { preset: item.meta.preset } : {}),
    docs: `https://swipeui.example/docs/components/${item.name}`,
  })),
};

/** A fetch that serves the fixture registry, recording each URL. */
export function registryFetch(requests: string[] = []): typeof fetch {
  return async (input) => {
    const url = new URL(String(input));
    requests.push(url.pathname);
    const json = (body: unknown, status = 200) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
      });
    if (url.pathname === '/r/index.json') return json(catalogue);
    const name = /^\/r\/([a-z-]+)\.json$/.exec(url.pathname)?.[1];
    const item = name ? items[name] : undefined;
    return item ? json(item) : json({ error: 'Not found.' }, 404);
  };
}
