import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { SKILL_FILE_NAMES, defaultSkillRoot, readSkillVersion } from '../core/skill-files.ts';
import {
  GET_SKILL_DESCRIPTION,
  GET_SKILL_NAME,
  getSkill,
  getSkillInputSchema,
} from './get-skill.ts';

const root = defaultSkillRoot();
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
    for (const name of SKILL_FILE_NAMES) expect(GET_SKILL_DESCRIPTION).toContain(`${name} (`);
    expect(GET_SKILL_DESCRIPTION.length).toBeLessThan(2500);
  });

  it.each([undefined, null, {}, { file: undefined }, { file: '' }])(
    'returns the entry point for %j',
    (input) => {
      const result = getSkill(input, root);
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe(`swipeui-design ${version} · SKILL.md`);
      expect(result.content[1]?.text).toBe(readFileSync(path.join(root, 'SKILL.md'), 'utf8'));
    },
  );

  it('returns a reference with its version and path', () => {
    const result = getSkill({ file: 'house-style' }, root);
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
    const result = getSkill(input, root);
    expect(result.isError).toBe(true);
    expect(result.content).toHaveLength(1);
    const text = result.content[0]?.text ?? '';
    expect(text).toContain(`Available: ${SKILL_FILE_NAMES.join(', ')}`);
    expect(text).not.toMatch(/[/\\]{1}Users|node_modules|ENOENT/);
    expect(text.length).toBeLessThan(600);
  });

  it('accepts only an optional short string', () => {
    expect(getSkillInputSchema.safeParse({}).success).toBe(true);
    expect(getSkillInputSchema.safeParse({ file: 'motion' }).success).toBe(true);
    expect(getSkillInputSchema.safeParse({ file: 1 }).success).toBe(false);
    expect(getSkillInputSchema.safeParse({ file: 'x'.repeat(65) }).success).toBe(false);
  });
});
