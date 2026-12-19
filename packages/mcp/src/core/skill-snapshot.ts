import { echoSkillRequest, normaliseSkillRequest } from './skill-names.ts';
import type { SkillNameLiteral } from './skill-names.ts';
import type { SkillSource } from './skill-tool.ts';

export type SkillSnapshotFile = { path: string; summary: string; content: string };

export type SkillSnapshotEntry = {
  folder: string;
  version: string;
  /** Other names agents use for a file, such as `entry` for `skill`. */
  aliases: Readonly<Record<string, string>>;
  /** The skill's allowlist, in order, with each file's contents. */
  files: Readonly<Record<string, SkillSnapshotFile>>;
};

/**
 * Both skills, read once at build time (`buildSkillSnapshot`), for a server with no disk to
 * read: the hosted endpoint. It holds only the allowlisted files.
 */
export type SkillSnapshot = Readonly<Record<SkillNameLiteral, SkillSnapshotEntry>>;

/** `get_skill` over a snapshot; it resolves requests the same way the npm server does. */
export function snapshotSkillSource(snapshot: SkillSnapshot): SkillSource {
  return {
    read(skill, request) {
      const entry = snapshot[skill];
      const asked = normaliseSkillRequest(request);
      const name =
        asked === undefined
          ? undefined
          : Object.hasOwn(entry.files, asked)
            ? asked
            : Object.hasOwn(entry.aliases, asked)
              ? entry.aliases[asked]
              : undefined;
      const file =
        name !== undefined && Object.hasOwn(entry.files, name) ? entry.files[name] : undefined;
      if (!file)
        return {
          ok: false,
          requested: echoSkillRequest(request),
          available: Object.keys(entry.files),
        };
      return {
        ok: true,
        folder: entry.folder,
        version: entry.version,
        path: file.path,
        content: file.content,
      };
    },
    names: (skill) => Object.keys(snapshot[skill].files),
  };
}
