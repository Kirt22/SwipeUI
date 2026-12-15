import { ENTRY_FILES } from '@repo/project-core/project';
import { registeredThemes } from '@repo/project-core/theme-metro';
import * as z from 'zod';
import { installedItems } from '../core/project.ts';
import { openProject, projectInput, readTheme } from '../core/project-tools.ts';
import { text } from '../core/results.ts';
import { READ_ONLY_LOCAL, defineTool } from '../core/tool.ts';

/** The literal props on the first `<Name …>` element in `source`; dynamic values read "set in code". */
export function providerProps(source: string, name: string) {
  const match = new RegExp(`<${name}\\b([^>]*)>`).exec(source);
  if (!match) return undefined;
  const props: Record<string, string> = {};
  for (const prop of (match[1] ?? '').matchAll(
    /([A-Za-z]+)=(?:"([^"]*)"|'([^']*)'|\{([^}]*)\})/g,
  )) {
    const [, key, double, single, expression] = prop;
    if (!key) continue;
    const literal = double ?? single ?? /^\s*['"]([^'"]*)['"]\s*$/.exec(expression ?? '')?.[1];
    props[key] = literal ?? 'set in code';
  }
  return props;
}

export const getTheme = defineTool({
  name: 'get_theme',
  title: "Get the project's theme setup",
  description: [
    "Returns how the project's SwipeUI theme is set up: the base preset, extra presets and the themes Metro registers, and the ThemeProvider and MotionProvider props in the root layout (preset, scheme, motion feel, haptics).",
    'Use it before changing how the app looks: a look change is a theme change (npx @swipeui/cli theme add|set), not per-component overrides.',
  ].join(' '),
  inputSchema: z.object({ project: projectInput }),
  annotations: READ_ONLY_LOCAL,
  run(input, context) {
    const opened = openProject(input.project, context);
    if (!opened.ok) return opened.result;
    const { files } = opened;
    const lines: string[] = [];
    if (files.problem) lines.push(`Project: ${files.problem}`);
    else if (files.project)
      lines.push(
        `Project: ${files.project.kind === 'expo' ? `Expo SDK ${files.project.expoSdk ?? '?'}` : 'React Native CLI'} · styling ${files.project.styling}`,
      );
    const reading = readTheme(files);
    if (reading.ok) {
      const extras = [
        ...new Set(reading.theme.extras.map((name) => name.replace(/-(light|dark)$/, ''))),
      ];
      lines.push(`Base preset: ${reading.theme.base} (${files.themeFile})`);
      lines.push(`Extra presets: ${extras.length > 0 ? extras.join(', ') : 'none'}`);
    } else lines.push(reading.reason);
    const metro = files.files.get('metro.config.js') ?? files.files.get('metro.config.cjs');
    if (metro !== undefined) {
      const registered = registeredThemes(metro);
      lines.push(
        `Metro extraThemes: ${registered === undefined ? "set in code the server can't read" : registered.length > 0 ? registered.join(', ') : 'none'}`,
      );
    }
    const entry = ENTRY_FILES.find((file) => files.files.has(file));
    const source = entry ? (files.files.get(entry) ?? '') : '';
    for (const provider of ['ThemeProvider', 'MotionProvider']) {
      const props = providerProps(source, provider);
      lines.push(
        props
          ? `${provider} in ${entry}: ${
              Object.entries(props)
                .map(([key, value]) => `${key}=${value}`)
                .join(', ') || 'no props (defaults)'
            }`
          : `${provider}: not found in ${entry ?? 'the root layout'}`,
      );
    }
    const installed = installedItems(files.root);
    lines.push(
      `Installed SwipeUI items: ${installed.size > 0 ? [...installed].sort().join(', ') : 'none'}`,
    );
    return text(
      lines.join('\n'),
      'Change the base with `npx @swipeui/cli theme set <preset>`, add one with `theme add <preset>`, and pass the preset to ThemeProvider. Call list_themes for the presets.',
    );
  },
});
