import { suggestions } from '@repo/project-core/items';
import * as z from 'zod';
import { nativePackages, providerNotes } from '../core/guide.ts';
import { failure, text } from '../core/results.ts';
import { READ_ONLY_REGISTRY, defineTool } from '../core/tool.ts';

export const getInstallCommand = defineTool({
  name: 'get_install_command',
  title: 'Get the SwipeUI install command',
  description: [
    'Turns the SwipeUI items you chose into the exact CLI commands to run, with what to do after: development builds, native packages, providers to mount and the Pro licence key.',
    'Always install through the CLI: it copies the source, installs native packages with the right versions and adds the items each one depends on. Never copy component code by hand.',
    'Next: run the commands from the app folder (add --dry-run to preview), then read the installed files in components/swipeui/ before using their props.',
  ].join(' '),
  inputSchema: z.object({
    names: z
      .array(z.string().min(1).max(64))
      .min(1)
      .max(30)
      .describe('Item names, such as ["switch", "list-row"]. Themes too, such as "theme-cinema".'),
  }),
  annotations: READ_ONLY_REGISTRY,
  async run(input, { registry }) {
    const all = await registry.items();
    const byName = new Map(all.map((item) => [item.name, item]));
    const unknown = input.names.filter((name) => !byName.has(name.trim().toLowerCase()));
    if (unknown.length > 0) {
      const catalogue = { generatedAt: new Date(0).toISOString(), items: [...all] };
      const hints = unknown
        .map((name) => {
          const close = suggestions(name, catalogue);
          return close.length > 0 ? `"${name}" (did you mean ${close.join(', ')}?)` : `"${name}"`;
        })
        .join('; ');
      return failure(
        `Not SwipeUI items: ${hints}.`,
        'Call search_components to find the item for the job.',
      );
    }
    const items = [...new Set(input.names.map((name) => name.trim().toLowerCase()))].flatMap(
      (name) => byName.get(name) ?? [],
    );
    const themes = items.filter((item) => item.type === 'registry:theme');
    const others = items.filter((item) => item.type !== 'registry:theme');
    const commands = [
      ...(others.length > 0
        ? [`npx @swipeui/cli add ${others.map((item) => item.name).join(' ')}`]
        : []),
      ...themes.map((item) => item.install),
    ];
    const notes: string[] = [];
    const pro = others.filter((item) => item.tier === 'pro').map((item) => item.name);
    if (pro.length > 0)
      notes.push(
        `${pro.join(', ')} ${pro.length === 1 ? 'is' : 'are'} Pro: the CLI needs SWIPEUI_LICENSE_KEY in the environment or .env.local. Never paste the key into a chat, commit it or put it in an EXPO_PUBLIC_ variable.`,
      );
    const devBuild = others.filter((item) => item.meta.needsDevBuild).map((item) => item.name);
    if (devBuild.length > 0)
      notes.push(
        `${devBuild.join(', ')} need${devBuild.length === 1 ? 's' : ''} a development build; Expo Go can't run it.`,
      );
    const native = [...new Set(others.flatMap(nativePackages))];
    if (native.length > 0)
      notes.push(
        `Installs native packages (${native.join(', ')}) with npx expo install. If you use a development build, rebuild it.`,
      );
    for (const item of others) {
      for (const note of providerNotes(item)) notes.push(`${item.name}: ${note}`);
    }
    if (themes.length > 0)
      notes.push(
        'Theme presets are added to swipeui-theme.css; run `npx @swipeui/cli init` first if the project has no theme file.',
      );
    return text(
      commands.join('\n'),
      notes.length > 0 ? `Notes:\n${notes.map((note) => `- ${note}`).join('\n')}` : 'Notes: none.',
      'Run from the app folder; add --dry-run to see the plan first. Then read the installed files in components/swipeui/ and configure the items through their props. The installed files are yours to edit; keep the `// swipeui:` stamp line.',
    );
  },
});
