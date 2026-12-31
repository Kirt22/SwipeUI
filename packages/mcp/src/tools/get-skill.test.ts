import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import {
  FREE_SKILLS,
  GROUP_SKILLS,
  PRO_SKILLS,
  SKILLS_INSTALL_COMMAND,
  TASK_SKILLS,
} from '@repo/registry-core';
import { describe, expect, it } from 'vitest';

import {
  SKILLS,
  SKILL_FILE_NAMES,
  SKILL_NAMES,
  defaultSkillRoot,
  defaultSkillsRoot,
  readSkillVersion,
  skillRootOf,
} from '../core/skill-files.ts';
import {
  GET_SKILL_DESCRIPTION,
  GET_SKILL_NAME,
  getSkill,
  getSkillInputSchema,
} from './get-skill.ts';

const root = defaultSkillRoot();
const skills = defaultSkillsRoot();
const version = readSkillVersion(root);

describe('get_skill', () => {
  it('keeps the name from the specification', () => {
    expect(GET_SKILL_NAME).toBe('get_skill');
  });

  it('tells agents when to call it, what each file is for, and that it is read-only', () => {
    expect(GET_SKILL_DESCRIPTION).toMatch(/before you design, build, restyle, audit or polish/);
    expect(GET_SKILL_DESCRIPTION).toMatch(/no arguments/);
    expect(GET_SKILL_DESCRIPTION).toMatch(/read-only/);
    expect(GET_SKILL_DESCRIPTION).toMatch(/take precedence over the house style/);
    for (const name of SKILL_FILE_NAMES) expect(GET_SKILL_DESCRIPTION).toContain(name);
    expect(GET_SKILL_DESCRIPTION).toMatch(/skill: "architecture"/);
    expect(GET_SKILL_DESCRIPTION.length).toBeLessThan(2500);
  });

  it.each([undefined, null, {}, { file: undefined }, { file: '' }])(
    'returns the entry point for %j',
    (input) => {
      const result = getSkill(input, skills);
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe(`swipeui-design ${version} · SKILL.md`);
      expect(result.content[1]?.text).toBe(readFileSync(path.join(root, 'SKILL.md'), 'utf8'));
    },
  );

  it('returns a reference with its version and path', () => {
    const result = getSkill({ file: 'house-style' }, skills);
    expect(result.content[0]?.text).toBe(`swipeui-design ${version} · references/house-style.md`);
    expect(result.content[1]?.text).toBe(
      readFileSync(path.join(root, 'references/house-style.md'), 'utf8'),
    );
  });

  it.each([
    { file: '../../package.json' },
    { file: 'registry/pro/card/credit-card/credit-card.tsx' },
    { file: 'TASKS' },
    { file: 'x'.repeat(500) },
    { file: 42 },
    { file: ['motion'] },
    { file: { path: 'motion' } },
    'motion',
    7,
    [],
  ])('answers %j with an error that lists what exists, without throwing', (input) => {
    const result = getSkill(input, skills);
    expect(result.isError).toBe(true);
    expect(result.content).toHaveLength(1);
    const text = result.content[0]?.text ?? '';
    expect(text).toContain(`Available: ${SKILL_FILE_NAMES.join(', ')}`);
    expect(text).not.toMatch(/[/\\]{1}Users|node_modules|ENOENT/);
    expect(text.length).toBeLessThan(700);
  });

  it('serves the architecture skill when asked, with its own header', () => {
    const architecture = skillRootOf('architecture');
    const entry = getSkill({ skill: 'architecture' }, skills);
    expect(entry.content[0]?.text).toBe(
      `swipeui-architecture ${readSkillVersion(architecture)} · SKILL.md`,
    );
    const state = getSkill({ skill: 'architecture', file: 'state' }, skills);
    expect(state.content[1]?.text).toBe(
      readFileSync(path.join(architecture, 'references/state.md'), 'utf8'),
    );
    const wrong = getSkill({ skill: 'architecture', file: 'house-style' }, skills);
    expect(wrong.isError).toBe(true);
    expect(wrong.content[0]?.text).toContain('mvvm');
    expect(getSkill({ skill: 'other' }, skills).isError).toBe(true);
  });

  it('accepts only an optional short string', () => {
    expect(getSkillInputSchema.safeParse({}).success).toBe(true);
    expect(getSkillInputSchema.safeParse({ file: 'motion' }).success).toBe(true);
    expect(getSkillInputSchema.safeParse({ file: 1 }).success).toBe(false);
    expect(getSkillInputSchema.safeParse({ file: 'x'.repeat(65) }).success).toBe(false);
  });
});

describe('get_skill and the Pro skills', () => {
  const lines = (input: unknown) => {
    const result = getSkill(input, skills);
    expect(result.isError).toBeUndefined();
    expect(result.content).toHaveLength(1);
    return result.content[0]?.text.split('\n') ?? [];
  };

  it.each(PRO_SKILLS.map((skill) => [skill.name, skill] as const))(
    'answers %s with what it is and how to install it, and nothing else',
    (name, skill) => {
      const expected = [
        `${name} · ${skill.title} · Pro skill`,
        skill.summary,
        `Install: ${SKILLS_INSTALL_COMMAND} ${name}`,
        'The CLI needs SWIPEUI_LICENSE_KEY in the environment or .env.local. Never paste the key into a chat or commit it.',
        'Pro skills are installed by the CLI and never served here. No licence yet: https://swipeui.app/pricing',
      ];
      // The whole answer is pinned, so no line of a skill's own text can be in it.
      expect(lines({ skill: name })).toEqual(expected);
      for (const skillName of [name.replace('swipeui-', ''), name.toUpperCase(), skill.title])
        expect(lines({ skill: skillName })).toEqual(expected);
      expect(lines({ skill: name, file: 'SKILL.md' })).toEqual(expected);
    },
  );

  it('names every Pro skill for a task in its description, and only a few component groups', () => {
    for (const { tier, title } of TASK_SKILLS)
      if (tier === 'pro') expect(GET_SKILL_DESCRIPTION).toContain(title);
    for (const { summary } of PRO_SKILLS) expect(GET_SKILL_DESCRIPTION).not.toContain(summary);
    expect(GET_SKILL_DESCRIPTION).toContain(
      'one for each component group (Buttons, Charts, Living Island and so on)',
    );
  });

  it.each([
    ['charts', 'swipeui-charts'],
    ['Island', 'swipeui-island'],
    ['Living Island', 'swipeui-island'],
    ['Selection and pickers', 'swipeui-pickers'],
    ['tab bar', 'swipeui-tab-bars'],
    ['button', 'swipeui-buttons'],
    ['Actions', 'swipeui-buttons'],
    ['AI', 'swipeui-ai-chat'],
  ])('finds the component group skill for "%s"', (skill, name) => {
    expect(lines({ skill })[0]).toMatch(new RegExp(`^${name} · `));
  });

  it("finds a component group's skill by the group's name, and never two by one", () => {
    for (const { name, group = '' } of GROUP_SKILLS)
      expect(lines({ skill: group })[0]).toMatch(new RegExp(`^${name} · `));
  });

  it('serves exactly the free skills, by their short and full names', () => {
    expect(SKILL_NAMES.map((skill) => SKILLS[skill].folder)).toEqual(
      FREE_SKILLS.map((skill) => skill.name),
    );
    for (const skill of SKILL_NAMES)
      expect(getSkill({ skill: SKILLS[skill].folder }, skills)).toEqual(
        getSkill({ skill }, skills),
      );
  });

  it.each(['other', 'swipeui-other', '../swipeui-select', 'constructor'])(
    'answers the unknown skill %s with the ones it serves',
    (skill) => {
      const result = getSkill({ skill }, skills);
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text).toBe(
        `"${skill}" is not a SwipeUI skill. Available: design, architecture.`,
      );
    },
  );

  it('has no path to a Pro skill in this package: no folder, no endpoint', () => {
    const source = path.resolve(import.meta.dirname, '../..');
    // Built from parts, so this file passes its own check.
    const banned = [['skills', 'pro'].join('-'), ['api', 'skills'].join('/')];
    const files = readdirSync(source, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => path.join(entry.parentPath, entry.name))
      .filter((file) => !/[/\\](node_modules|dist|\.turbo)[/\\]/.test(file));
    expect(files.length).toBeGreaterThan(40);
    for (const file of files) {
      const content = readFileSync(file, 'utf8');
      for (const phrase of banned)
        expect(content.includes(phrase), `${file}: ${phrase}`).toBe(false);
    }
  });
});
