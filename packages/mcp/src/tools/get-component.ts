import { itemNameSchema } from '@repo/registry-core';
import { suggestions } from '@repo/project-core/items';
import * as z from 'zod';
import { SWIPEUI_FIRST, guideFromMeta, itemHeader } from '../core/guide.ts';
import { failure, text } from '../core/results.ts';
import { READ_ONLY_REGISTRY, defineTool } from '../core/tool.ts';

/** Free source beyond this is summarised: the agent should install and read the files instead. */
const MAX_SOURCE_CHARS = 120_000;

export const getComponent = defineTool({
  name: 'get_component',
  title: 'Get a SwipeUI component',
  description: [
    'Returns everything needed to use one SwipeUI item well: when to use it and when not to, usage, examples, the props table, interactions, accessibility, motion, layout and performance notes, notes for AI, related items and the install command.',
    'Read "when not to use it" before settling: it usually names the better item. Use only props you read here or in the installed source; never guess one.',
    "source: true adds a free item's files. Pro source is never returned: install Pro items with the CLI, which uses the licence key, then read the installed files.",
    'Next: install it with the command shown (or get_install_command for several items), then configure it through its props.',
  ].join(' '),
  inputSchema: z.object({
    name: z.string().min(1).max(64).describe('The item name, such as switch or settings-grouped.'),
    source: z
      .boolean()
      .optional()
      .describe("Free items only: include the item's source files. Default false."),
  }),
  annotations: READ_ONLY_REGISTRY,
  async run(input, { registry }) {
    const name = input.name.trim().toLowerCase();
    const item = itemNameSchema.safeParse(name).success ? await registry.find(name) : undefined;
    if (!item) {
      const items = await registry.items();
      const close = suggestions(name, {
        generatedAt: new Date(0).toISOString(),
        items: [...items],
      });
      return failure(
        `"${input.name}" isn't a SwipeUI item.${close.length > 0 ? ` Did you mean ${close.join(', ')}?` : ''}`,
        'Call search_components with the job you need, or list_components to browse.',
      );
    }
    const page = await registry.page(item);
    const blocks = [itemHeader(item), SWIPEUI_FIRST, page ?? guideFromMeta(item)];
    if (input.source) {
      if (item.tier === 'pro') {
        blocks.push(
          `Pro source isn't served here. Install it with \`${item.install}\` (the CLI reads SWIPEUI_LICENSE_KEY), then read the installed files.`,
        );
      } else {
        const built = await registry.freeItem(item.name);
        const files = built.files.map(
          (file) => `### ${file.target}\n\n\`\`\`tsx\n${file.content}\n\`\`\``,
        );
        const source = `## Source (${built.name}@${built.meta.version})\n\n${files.join('\n\n')}`;
        blocks.push(
          source.length <= MAX_SOURCE_CHARS
            ? source
            : `The source is ${Math.round(source.length / 1000)} kB across ${built.files.length} files, too long to return. Install the item with \`${item.install}\` and read the files it writes: ${built.files.map((file) => file.target).join(', ')}.`,
        );
      }
    }
    return text(...blocks);
  },
});
