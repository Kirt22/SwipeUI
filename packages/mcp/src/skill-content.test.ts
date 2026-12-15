import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { SKILLS, SKILL_NAMES, skillRootOf, skillTable } from './core/skill-files.ts';
import type { SkillName } from './core/skill-files.ts';

/**
 * Checks on each skill's content itself: that it is a valid Agent Skill
 * (agentskills.io/specification), that its links hold together, and that it keeps
 * the guarantees customers rely on.
 */
function load(skill: SkillName) {
  const root = skillRootOf(skill);
  const read = (relative: string) => readFileSync(path.join(root, relative), 'utf8');
  const table = skillTable(skill, root);
  const files = Object.entries(table).map(([name, file]) => ({
    name,
    path: file.path,
    text: read(file.path),
  }));
  const entry = read('SKILL.md');
  const frontmatter = /^---\n([\s\S]*?)\n---\n/.exec(entry)?.[1] ?? '';
  const field = (name: string) =>
    new RegExp(`^${name}:[ \\t]*(.*)$`, 'm').exec(frontmatter)?.[1]?.trim() ?? '';
  return { root, read, files, entry, frontmatter, field };
}

/** Generated tables are lookups loaded on demand, so they may be longer than a chapter. */
const LONG_FILES = new Set(['references/catalogue.md']);

describe.each(SKILL_NAMES)('the %s skill', (skill) => {
  const { root, read, files, entry, frontmatter, field } = load(skill);

  describe('Agent Skills format', () => {
    it('has a valid name that matches its folder', () => {
      const name = field('name');
      expect(name).toBe(path.basename(root));
      expect(name).toBe(SKILLS[skill].folder);
      expect(name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(name.length).toBeLessThanOrEqual(64);
    });

    it('has a description that says what it does and when to use it', () => {
      const description = field('description');
      expect(description.length).toBeGreaterThan(80);
      expect(description.length).toBeLessThanOrEqual(1024);
      expect(description).toMatch(/Use when/);
    });

    it('declares its licence and a semantic version as string metadata', () => {
      expect(field('license')).toBe('MIT');
      expect(frontmatter).toMatch(/^metadata:\n[ \t]+version: (["'])\d+\.\d+\.\d+\1$/m);
    });

    it('keeps the entry point small and the references focused', () => {
      expect(entry.split('\n').length).toBeLessThan(500);
      // About 5,000 tokens is the recommended ceiling for SKILL.md; 1,500 words is well inside it.
      expect(entry.split(/\s+/).length).toBeLessThan(1500);
      // The entry point has its own ceiling above; this one keeps each other file focused.
      for (const file of files.filter((candidate) => candidate.path !== 'SKILL.md')) {
        const limit = LONG_FILES.has(file.path) ? 6000 : 1200;
        expect(file.text.split(/\s+/).length, file.path).toBeLessThan(limit);
      }
    });
  });

  describe('links', () => {
    const allowlisted = new Set<string>(files.map((file) => file.path));

    it('point only at files the skill ships', () => {
      for (const file of files) {
        for (const [, target] of file.text.matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)) {
          if (/^[a-z]+:/.test(target ?? '')) continue;
          const resolved = path.posix.normalize(
            path.posix.join(path.posix.dirname(file.path), target ?? ''),
          );
          expect(allowlisted.has(resolved), `${file.path} links to ${target}`).toBe(true);
        }
      }
    });

    it('reach every reference and example from the entry point, one level deep', () => {
      for (const file of files) {
        if (!/^(references|examples)\//.test(file.path)) continue;
        expect(entry, file.path).toContain(`](${file.path})`);
        expect(file.path.split('/')).toHaveLength(2);
      }
    });
  });

  describe('shared guarantees', () => {
    const all = files.map((file) => file.text).join('\n');

    it('puts the project first and never invents APIs', () => {
      expect(entry).toMatch(/The project comes first/);
      expect(entry).toMatch(/Never invent/);
    });

    it('puts SwipeUI components first, configured and edited before anything new', () => {
      expect(all).toMatch(/SwipeUI first/);
      expect(all).toMatch(/npx @swipeui\/cli add/);
      expect(all).toMatch(/edit (its|their) installed source/i);
      expect(read('INSTRUCTIONS.md')).toMatch(/SwipeUI/);
    });
  });
});

describe('the design skill keeps its guarantees', () => {
  const { read, files, entry } = load('design');
  const all = files.map((file) => file.text).join('\n');

  it('puts the project and the user ahead of the house style', () => {
    expect(read('references/house-style.md')).toMatch(/takes precedence/);
    expect(read('references/profile.md')).toMatch(/Order of precedence/);
  });

  it('never invents APIs and says what is missing instead', () => {
    expect(entry).toMatch(/Never invent a component, prop, variant or token/);
    expect(read('references/components.md')).toMatch(/Do not guess a prop name/);
  });

  it('writes and learns only with approval, and only when asked', () => {
    expect(entry).toMatch(/Never overwrite `DESIGN\.md`/);
    expect(entry).toMatch(/never claim to learn in the background/);
    expect(read('references/learn.md')).toMatch(/Never overwrite silently/);
    expect(read('references/init.md')).toMatch(/Nothing is written before approval/);
  });

  it('separates provable violations from judgement, and tests from looking', () => {
    const checklist = read('references/checklist.md');
    expect(checklist).toMatch(/Deterministic checks \(can be proven\)/);
    expect(checklist).toMatch(/Design observations \(judgement\)/);
    expect(checklist).toMatch(/says nothing about whether the screen looks right/);
    expect(checklist).toMatch(/doesn't prove native behaviour/);
  });

  it('keeps Pro source behind the licence', () => {
    const components = read('references/components.md');
    expect(components).toMatch(/You cannot reproduce its implementation/);
    expect(components).toMatch(/Never ask the user to paste a key/);
    expect(entry).toMatch(/Never copy Pro source/);
  });

  it('covers both contexts and all four workflows', () => {
    expect(entry).toMatch(/Composing an app screen/);
    expect(entry).toMatch(/Authoring or polishing a library component/);
    for (const workflow of ['Build', 'Audit', 'Init', 'Learn'])
      expect(entry).toContain(`**${workflow}**`);
    expect(all).toMatch(/Don't write new components, wrappers or configuration layers/);
  });
});

describe('the architecture skill keeps its guarantees', () => {
  const { read, entry } = load('architecture');

  it('keeps views free of I/O and server data out of stores and effects', () => {
    expect(entry).toMatch(/Never fetch, read storage or call a backend SDK inside a view/);
    expect(entry).toMatch(/Never copy server data into a global store/);
    expect(entry).toMatch(/Never load server data in a `useEffect`/);
    expect(read('references/state.md')).toMatch(/Read with selectors/);
  });

  it('asks before adding dependencies and keeps secrets out of the app', () => {
    expect(entry).toMatch(/Ask before adding a dependency/);
    expect(entry).toMatch(/Never put a secret in the app bundle/);
    expect(read('references/data.md')).toMatch(/expo-secure-store/);
  });

  it('separates provable checks from judgement and says what tests cannot show', () => {
    const checklist = read('references/checklist.md');
    expect(checklist).toMatch(/Provable checks/);
    expect(checklist).toMatch(/Observations \(judgement\)/);
    expect(read('references/testing.md')).toMatch(/What tests can't tell you/);
  });

  it('covers the workflows', () => {
    for (const workflow of [
      'Build a feature',
      'Add a screen to a flow',
      'Wire a kit to real data',
      'Review',
    ])
      expect(entry).toContain(`**${workflow}**`);
  });
});
