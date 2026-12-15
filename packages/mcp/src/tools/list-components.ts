import * as z from 'zod';
import {
  ITEM_KINDS,
  byTierThenName,
  categoriesOf,
  itemKind,
  jobOf,
  matchesFilter,
} from '../core/catalogue.ts';
import { text } from '../core/results.ts';
import { READ_ONLY_REGISTRY, defineTool } from '../core/tool.ts';

export const listComponents = defineTool({
  name: 'list_components',
  title: 'List SwipeUI components',
  description: [
    'Lists the SwipeUI catalogue grouped by category, one line per item: name, tier, kind and the job it does.',
    "Use it to browse when you don't know what to search for; filter by category, family, tier or kind to keep it short. To find an item for a specific job, search_components is faster.",
    'Next: call get_component for the item you want.',
  ].join(' '),
  inputSchema: z.object({
    category: z.string().max(40).optional().describe('Only this category, such as Inputs.'),
    family: z
      .string()
      .max(40)
      .optional()
      .describe('Only this family, such as ui, card or settings.'),
    tier: z.enum(['free', 'pro']).optional(),
    kind: z.enum(ITEM_KINDS).optional().describe('component, block, theme or helper.'),
  }),
  annotations: READ_ONLY_REGISTRY,
  async run(input, { registry }) {
    const listed = await registry.listed();
    const items = listed.filter((item) => matchesFilter(item, input)).sort(byTierThenName);
    if (items.length === 0) {
      return text(`Nothing matches those filters. Categories: ${categoriesOf(listed).join(', ')}.`);
    }
    const groups = new Map<string, string[]>();
    for (const item of items) {
      const lines = groups.get(item.meta.category) ?? [];
      lines.push(`- ${item.name} (${item.tier}, ${itemKind(item)}): ${jobOf(item)}`);
      groups.set(item.meta.category, lines);
    }
    const body = [...groups]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([category, lines]) => `## ${category}\n${lines.join('\n')}`)
      .join('\n\n');
    return text(
      `${items.length} item${items.length === 1 ? '' : 's'}:\n\n${body}`,
      'Next: call get_component with a name to read its guidance and props.',
    );
  },
});
