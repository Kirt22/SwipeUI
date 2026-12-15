import * as z from 'zod';
import { text } from '../core/results.ts';
import { READ_ONLY_REGISTRY, defineTool } from '../core/tool.ts';

export const listThemes = defineTool({
  name: 'list_themes',
  title: 'List SwipeUI theme presets',
  description: [
    'Lists the SwipeUI theme presets: each one sets colour, corners, type and a motion feel together.',
    "Use it to pick the preset closest to the app's existing look, or the one the user names. A project with its own tokens keeps them; a preset is only a base.",
    'Next: run the command shown to add or switch presets; call get_theme to see what the project uses now.',
  ].join(' '),
  inputSchema: z.object({}),
  annotations: READ_ONLY_REGISTRY,
  async run(_input, { registry }) {
    const themes = (await registry.listed()).filter((item) => item.type === 'registry:theme');
    if (themes.length === 0) return text('The registry lists no theme presets.');
    const lines = themes.map((item) => {
      const short = item.name.replace(/^theme-/, '');
      const preset = item.preset ?? item.meta.preset;
      const look = preset
        ? `${preset.look} · feel ${preset.motion} · schemes ${preset.schemes.join(', ')}`
        : item.description;
      return `- ${short}: ${look}\n  New project: npx @swipeui/cli init --theme ${short}\n  Add as an extra preset: npx @swipeui/cli theme add ${short}\n  Make it the base: npx @swipeui/cli theme set ${short}`;
    });
    return text(`${themes.length} presets:\n\n${lines.join('\n')}`);
  },
});
