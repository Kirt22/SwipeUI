import { PRO_SKILLS, SKILLS_INSTALL_COMMAND, TASK_SKILLS } from '@repo/registry-core';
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

/** The same form without `swipeui-` or a last `s`, so that `tab bar` finds `swipeui-tab-bars`. */
const key = (name: string) =>
  slug(name)
    .replace(/^swipeui-/, '')
    .replace(/s$/, '');

/** The Pro skill a request names: its name, with or without `swipeui-`, its title or its group. */
export function findProSkill(request: string): SkillEntry | undefined {
  const asked = key(request);
  return PRO_SKILLS.find(({ name, title, group = title }) =>
    [name, title, group].some((known) => key(known) === asked),
  );
}

/** One sentence for a tool description: which skills come with Pro and how they are installed. */
export function proSkillsLine(): string {
  const titles = TASK_SKILLS.filter(({ tier }) => tier === 'pro')
    .map(({ title }) => title)
    .join(', ');
  return `More skills come with SwipeUI Pro and are installed by the CLI, not served here: ${titles}, and one for each component group (Buttons, Charts, Living Island and so on), which says where its components normally go in an app. Pass one as skill for its install command.`;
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
