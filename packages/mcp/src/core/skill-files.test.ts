import { createHash } from 'node:crypto';
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';

import {
  SKILL_EXTRA_FILES,
  SKILL_FILES,
  SKILL_FILE_NAMES,
  SKILL_NAMES,
  defaultSkillRoot,
  defaultSkillsRoot,
  getSkillFile,
  packageSkill,
  packageSkills,
  readSkillVersion,
  resolveSkillFileName,
  skillRootOf,
  skillTable,
} from './skill-files.ts';

const canonical = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../../skills/swipeui-design',
);

const sha = (file: string) => createHash('sha256').update(readFileSync(file)).digest('hex');

const temps: string[] = [];
function tempDir() {
  const dir = mkdtempSync(path.join(tmpdir(), 'swipeui-skill-'));
  temps.push(dir);
  return dir;
}
afterEach(() => {
  for (const dir of temps.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function listFiles(root: string, prefix = ''): string[] {
  return readdirSync(path.join(root, prefix), { withFileTypes: true }).flatMap((entry) => {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    return entry.isDirectory() ? listFiles(root, relative) : [relative];
  });
}

describe('resolveSkillFileName', () => {
  it('returns the entry point when nothing is asked for', () => {
    expect(resolveSkillFileName(undefined)).toBe('skill');
    expect(resolveSkillFileName('')).toBe('skill');
    expect(resolveSkillFileName('   ')).toBe('skill');
  });

  it('accepts every allowlisted name as a name, a file name and a skill-relative path', () => {
    for (const name of SKILL_FILE_NAMES) {
      expect(resolveSkillFileName(name)).toBe(name);
      expect(resolveSkillFileName(name.toUpperCase())).toBe(name);
      expect(resolveSkillFileName(`${name}.md`)).toBe(name);
      expect(resolveSkillFileName(` ${name} `)).toBe(name);
    }
    expect(resolveSkillFileName('references/motion.md')).toBe('motion');
    expect(resolveSkillFileName('SKILL.md')).toBe('skill');
    expect(resolveSkillFileName('INSTRUCTIONS.md')).toBe('instructions');
  });

  it('maps the documented aliases', () => {
    expect(resolveSkillFileName('entry')).toBe('skill');
    expect(resolveSkillFileName('index')).toBe('skill');
    expect(resolveSkillFileName('design')).toBe('house-style');
    expect(resolveSkillFileName('audit')).toBe('checklist');
    expect(resolveSkillFileName('profile-schema')).toBe('profile');
  });

  it.each([
    '../SKILL.md',
    '..',
    'references/../../package.json',
    'references/../SKILL.md',
    'references/references/motion.md',
    '/etc/passwd',
    'C:\\Windows\\system.ini',
    '..\\..\\secrets',
    '%2e%2e/%2e%2e/package.json',
    'motion\u0000',
    'motion.md\u0000.png',
    'motion/',
    './motion',
    'file:///etc/passwd',
    'src/components/private/source.tsx',
    'docs/notes/plan.md',
    'tasks',
    'copy',
    'platform',
    'examples',
    '__proto__',
    'constructor',
    'toString',
    'hasOwnProperty',
    'motion.json',
    'mo tion',
    'a'.repeat(65),
  ])('treats %j as unknown', (request) => {
    expect(resolveSkillFileName(request)).toBeUndefined();
    const result = getSkillFile(request, canonical);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.available).toEqual(SKILL_FILE_NAMES);
      expect(result.requested.length).toBeLessThanOrEqual(64);
      expect(result.requested).toMatch(/^[\x20-\x7e]*$/);
    }
  });
});

describe('getSkillFile', () => {
  it('uses the canonical skill folder in this repository', () => {
    expect(defaultSkillRoot()).toBe(canonical);
  });

  it('returns each file byte for byte, with the skill version', () => {
    const version = readSkillVersion(canonical);
    expect(version).toMatch(/^\d+\.\d+\.\d+$/);
    for (const name of SKILL_FILE_NAMES) {
      const result = getSkillFile(name, canonical);
      expect(result).toMatchObject({ ok: true, name, path: SKILL_FILES[name]?.path, version });
      if (result.ok) {
        expect(result.content).toBe(readFileSync(path.join(canonical, result.path), 'utf8'));
      }
    }
  });

  it('serves exactly the files the installed skill has, and nothing else', () => {
    const served = SKILL_FILE_NAMES.map((name) => SKILL_FILES[name]?.path);
    expect(new Set(served).size).toBe(served.length);
    expect(listFiles(canonical).sort()).toEqual([...served, ...SKILL_EXTRA_FILES].sort());
  });

  it('refuses a symbolic link planted at an allowlisted path', () => {
    const root = tempDir();
    packageSkill(canonical, root);
    const outside = path.join(tempDir(), 'secret.md');
    writeFileSync(outside, 'secret');
    rmSync(path.join(root, 'references/motion.md'));
    symlinkSync(outside, path.join(root, 'references/motion.md'));
    expect(() => getSkillFile('motion', root)).toThrow(/symbolic link/);
  });

  it('fails loudly when the entry point has no version', () => {
    const root = tempDir();
    packageSkill(canonical, root);
    writeFileSync(path.join(root, 'SKILL.md'), '---\nname: swipeui-design\ndescription: x\n---\n');
    expect(() => getSkillFile(undefined, root)).toThrow(/metadata\.version/);
  });
});

describe('packageSkill', () => {
  it('produces a copy that is identical to the installed skill, file for file', () => {
    const root = tempDir();
    const files = packageSkill(canonical, root);
    expect(listFiles(root).sort()).toEqual(listFiles(canonical).sort());
    for (const relative of files) {
      expect(sha(path.join(root, relative))).toBe(sha(path.join(canonical, relative)));
    }
    expect(readSkillVersion(root)).toBe(readSkillVersion(canonical));
    for (const name of SKILL_FILE_NAMES) {
      expect(getSkillFile(name, root)).toEqual(getSkillFile(name, canonical));
    }
  });

  it('leaves out anything that is not allowlisted', () => {
    const source = tempDir();
    packageSkill(canonical, source);
    writeFileSync(path.join(source, 'references/internal-notes.md'), 'not for customers');
    writeFileSync(path.join(source, '.env'), 'SECRET=1');
    const out = tempDir();
    packageSkill(source, out);
    expect(listFiles(out)).not.toContain('references/internal-notes.md');
    expect(listFiles(out)).not.toContain('.env');
  });
});

describe('every skill', () => {
  it.each(SKILL_NAMES)('%s: serves exactly the files its folder has, byte for byte', (skill) => {
    const root = skillRootOf(skill);
    const table = skillTable(skill, root);
    const served = Object.values(table).map((file) => file.path);
    expect(new Set(served).size).toBe(served.length);
    expect(listFiles(root).sort()).toEqual([...served, ...SKILL_EXTRA_FILES].sort());
    for (const name of Object.keys(table)) {
      const result = getSkillFile(name, root, skill);
      expect(result.ok, name).toBe(true);
      if (result.ok)
        expect(result.content).toBe(readFileSync(path.join(root, result.path), 'utf8'));
    }
  });

  it('allowlists every kit recipe that ships, by family, and nothing else', () => {
    const root = tempDir();
    packageSkill(canonical, root);
    writeFileSync(path.join(root, 'references/kit-fitness.md'), '# Fitness');
    writeFileSync(path.join(root, 'references/kit-unknown.md'), '# Not a family');
    expect(resolveSkillFileName('kit-fitness', 'design', root)).toBe('kit-fitness');
    expect(resolveSkillFileName('kit-unknown', 'design', root)).toBeUndefined();
    expect(getSkillFile('kit-fitness', root)).toMatchObject({ ok: true, content: '# Fitness' });
  });

  it('serves the architecture skill by name, with its aliases and example', () => {
    const root = skillRootOf('architecture');
    expect(resolveSkillFileName('mvvm', 'architecture')).toBe('mvvm');
    expect(resolveSkillFileName('examples/profile-feature.md', 'architecture')).toBe(
      'profile-feature',
    );
    expect(resolveSkillFileName('example', 'architecture')).toBe('profile-feature');
    expect(resolveSkillFileName('mvvm', 'design')).toBeUndefined();
    expect(getSkillFile('state', root, 'architecture')).toMatchObject({
      ok: true,
      path: 'references/state.md',
    });
  });

  it('packages both skills side by side', () => {
    const out = tempDir();
    packageSkills(defaultSkillsRoot(), out);
    for (const skill of SKILL_NAMES) {
      expect(listFiles(skillRootOf(skill, out)).sort()).toEqual(
        listFiles(skillRootOf(skill)).sort(),
      );
    }
  });
});
