import { PRO_SKILLS, SKILLS_INSTALL_COMMAND } from '@repo/registry-core';
import type { SkillEntry } from '@repo/registry-core';

import { text } from './results.ts';
import type { ToolResult } from './results.ts';

const PRICING_URL = 'https://swipeui.app/pricing';

/** `Component selector`, `component_selector` and `swipeui-select` in one comparable form. */
const slug = (name: string) =>
  name
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-');

/** The Pro skill a request names: its full name, the name without `swipeui-`, or its title. */
export function findProSkill(request: string): SkillEntry | undefined {
  const asked = slug(request);
  return PRO_SKILLS.find(
    (skill) =>
      asked === skill.name || `swipeui-${asked}` === skill.name || asked === slug(skill.title),
  );
}

/** One sentence for a tool description: which skills come with Pro and how they are installed. */
export function proSkillsLine(): string {
  const titles = PRO_SKILLS.map((skill) => skill.title).join(', ');
  return `${PRO_SKILLS.length} more skills come with SwipeUI Pro and are installed by the CLI, not served here: ${titles}. Pass one as skill for its install command.`;
}

/**
 * What `get_skill` answers for a Pro skill: what it is and how to install it. This server has
 * no copy of a Pro skill and never fetches one.
 */
export function proSkillAnswer(skill: SkillEntry): ToolResult {
  return text(
    [
      `${skill.name} · ${skill.title} · Pro skill`,
      skill.summary,
      `Install: ${SKILLS_INSTALL_COMMAND} ${skill.name}`,
      'The CLI needs SWIPEUI_LICENSE_KEY in the environment or .env.local. Never paste the key into a chat or commit it.',
      `Pro skills are installed by the CLI and never served here. No licence yet: ${PRICING_URL}`,
    ].join('\n'),
  );
}
