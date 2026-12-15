import * as z from 'zod';
import { openProject, projectInput, readTheme } from '../core/project-tools.ts';
import { text } from '../core/results.ts';
import { READ_ONLY_LOCAL, defineTool } from '../core/tool.ts';

/** `color-primary` → `bg-primary`/`text-primary`; radius and font names → their utilities. */
function utilityHint(token: string) {
  if (token.startsWith('color-')) return token.replace(/^color-/, '');
  if (token.startsWith('radius-')) return `rounded-${token.replace(/^radius-/, '')}`;
  if (token.startsWith('font-')) return token;
  if (token.startsWith('text-')) return token;
  if (token.startsWith('shadow-')) return token;
  return undefined;
}

export const getTokens = defineTool({
  name: 'get_tokens',
  title: "Get the project's design tokens",
  description: [
    "Returns the design tokens in the project's SwipeUI theme file (swipeui-theme.css): colours for light and dark, radius roles, fonts, spacing and shadows, with the class each one is used through.",
    'Use them for every colour, radius and font you write: no raw colours, and no spacing or radii off the scale.',
    'If the project has no SwipeUI theme file, the answer says so; then follow the tokens the project already has.',
  ].join(' '),
  inputSchema: z.object({ project: projectInput }),
  annotations: READ_ONLY_LOCAL,
  run(input, context) {
    const opened = openProject(input.project, context);
    if (!opened.ok) return opened.result;
    const reading = readTheme(opened.files);
    if (!reading.ok) return text(reading.reason);
    const { theme } = reading;
    const light = theme.variants.get('light') ?? {};
    const dark = theme.variants.get('dark') ?? {};
    const scheme = [...new Set([...Object.keys(light), ...Object.keys(dark)])]
      .sort()
      .map((token) => {
        const hint = utilityHint(token);
        return `- --${token}: light ${light[token] ?? '—'} · dark ${dark[token] ?? '—'}${hint ? ` (use: ${hint})` : ''}`;
      });
    const statics = Object.entries(theme.statics)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([token, value]) => {
        const hint = utilityHint(token);
        return `- --${token}: ${value}${hint ? ` (use: ${hint})` : ''}`;
      });
    const extras = [...new Set(theme.extras.map((name) => name.replace(/-(light|dark)$/, '')))];
    return text(
      [
        `Theme file: ${opened.files.themeFile} · base preset ${theme.base}${extras.length > 0 ? ` · extra presets ${extras.join(', ')}` : ''}`,
        `## Light and dark\n${scheme.join('\n') || '- none'}`,
        `## Shared (radii, fonts, spacing, shadows)\n${statics.join('\n') || '- none'}`,
        'Colour tokens are used as classes (bg-primary, text-foreground, border-border). Never read the colour scheme to choose a colour: the tokens switch with it.',
      ].join('\n\n'),
    );
  },
});
