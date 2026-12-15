import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { builtItemSchema, richCatalogueSchema } from '@repo/registry-core';
import type { BuiltItem, RichCatalogue } from '@repo/registry-core';
import { planThemeFile } from '@repo/project-core/theme-file';
import { presetFixture } from '@repo/project-core/test/fixtures';

/**
 * A copy of the public registry for ten real SwipeUI items, Pro `like-button` among them, as
 * the website serves them, so the tools are tested against real metadata. Free items' files
 * are cut to the version stamps they start with.
 */
const served = fileURLToPath(new URL('./fixtures/r/', import.meta.url));
export const SITE = 'https://swipeui.app';

function servedJson(name: string): unknown {
  const file = path.join(served, `${name}.json`);
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : undefined;
}

export const richCatalogue: RichCatalogue = richCatalogueSchema.parse(servedJson('catalog'));

/** A free item as `/r/{name}.json` serves it; undefined for Pro items and unknown names. */
export function builtItem(name: string): BuiltItem | undefined {
  const json = name === 'catalog' ? undefined : servedJson(name);
  return json === undefined ? undefined : builtItemSchema.parse(json);
}

/** The page an item's `.md` URL serves: a short stand-in with a props table. */
export function itemPage(name: string) {
  return `# ${name}\n\n## API reference\n\n| Prop | Type |\n|---|---|\n| \`fixtureProp?\` | \`boolean\` |\n`;
}

export type FixtureRoute = (pathname: string) => { status: number; type: string; body: string };

/** Answers like the public registry and site: free items, pages, and 404 for Pro JSON. */
export const fixtureRoute: FixtureRoute = (pathname) => {
  if (pathname === '/r/catalog.json')
    return { status: 200, type: 'application/json', body: JSON.stringify(richCatalogue) };
  const item = /^\/r\/([a-z0-9-]+)\.json$/.exec(pathname)?.[1];
  if (item) {
    const built = builtItem(item);
    return built
      ? { status: 200, type: 'application/json', body: JSON.stringify(built) }
      : { status: 404, type: 'text/plain', body: 'Not found' };
  }
  const page = /^\/(?:components|blocks|docs\/components)\/([a-z0-9-]+)\.md$/.exec(pathname)?.[1];
  if (page) return { status: 200, type: 'text/markdown', body: itemPage(page) };
  return { status: 404, type: 'text/plain', body: 'Not found' };
};

/** A fetch over the fixture routes, recording every URL requested. */
export function fixtureFetch(requests: string[] = []): typeof fetch {
  return async (input) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    requests.push(url.href);
    const answer = fixtureRoute(url.pathname);
    return new Response(answer.body, {
      status: answer.status,
      headers: { 'content-type': answer.type },
    });
  };
}

/** The fixture registry over real HTTP, for the stdio tests. Resolves with its URL and a stop function. */
export async function startFixtureRegistry() {
  const server = createServer((request, response) => {
    const answer = fixtureRoute(new URL(request.url ?? '/', 'http://localhost').pathname);
    response.writeHead(answer.status, { 'content-type': answer.type });
    response.end(answer.body);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    stop: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

const typescriptDir = path.dirname(
  createRequire(import.meta.url).resolve('typescript/package.json'),
);

/**
 * A small Expo app with a SwipeUI theme, one installed item and a screen that
 * breaks the rules, in a temporary folder. Its `typescript` links to the
 * repository's, as a real project's would be installed.
 */
export function fixtureApp(extra: Record<string, string> = {}) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'swipeui-mcp-app-'));
  const files: Record<string, string> = {
    'package.json': JSON.stringify({
      name: 'fixture-app',
      dependencies: {
        expo: '~58.0.0',
        'react-native': '0.88.0',
        uniwind: '1.0.0',
        zustand: '^5.1.0',
      },
    }),
    'metro.config.js':
      "const { withUniwindConfig } = require('uniwind/metro');\nmodule.exports = withUniwindConfig(config, { cssEntryFile: './global.css', extraThemes: ['cinema-light', 'cinema-dark'] });\n",
    'global.css': "@import 'tailwindcss';\n@import 'uniwind';\n@import './swipeui-theme.css';\n",
    'swipeui-theme.css': planThemeFile('', undefined, {}, presetFixture('ink')).themeCss,
    'app/_layout.tsx':
      "import '../global.css';\nimport { Stack } from 'expo-router';\nimport { ThemeProvider } from '@/components/swipeui/lib/theme';\nexport default function Layout() {\n  return (\n    <ThemeProvider preset=\"ink\" motion=\"springy\" scheme={scheme}>\n      <Stack />\n    </ThemeProvider>\n  );\n}\n",
    'components/swipeui/ui/switch.tsx':
      "// swipeui:switch@1.0.0\nimport { Switch as NativeSwitch } from 'react-native';\nexport const Switch = NativeSwitch;\n",
    'src/features/settings/screens/notifications-screen.tsx': [
      "import { Pressable, Switch, View } from 'react-native';",
      "import { getSettings } from '../services/settings.service';",
      'export function NotificationsScreen() {',
      '  return (',
      '    <View className="rounded-xl p-4">',
      '      <Switch />',
      '      <Pressable className="size-8" onPress={close}><CloseIcon /></Pressable>',
      '    </View>',
      '  );',
      '}',
      '',
    ].join('\n'),
    ...extra,
  };
  for (const [file, content] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), content);
  }
  mkdirSync(path.join(root, 'node_modules'), { recursive: true });
  symlinkSync(typescriptDir, path.join(root, 'node_modules', 'typescript'), 'dir');
  return root;
}
