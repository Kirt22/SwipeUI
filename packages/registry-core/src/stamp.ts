/**
 * Every shipped file starts with `// swipeui:<item>@<version>`. The CLI's
 * `outdated` and `diff` commands read it back from the buyer's copy.
 */
const STAMP = /^\/\/ swipeui:([a-z][a-z0-9]*(?:-[a-z0-9]+)*)@(\d+\.\d+\.\d+)[ \t]*$/;

export type Stamp = { name: string; version: string };

export function formatStamp({ name, version }: Stamp) {
  return `// swipeui:${name}@${version}`;
}

/** Reads the stamp from the first line, or returns undefined when there is none. */
export function parseStamp(content: string): Stamp | undefined {
  const firstLine = content.split(/\r?\n/, 1)[0] ?? '';
  const [, name, version] = STAMP.exec(firstLine) ?? [];
  return name && version ? { name, version } : undefined;
}

/** Puts the stamp on the first line, replacing an existing one so stamping twice is safe. */
export function addStamp(content: string, stamp: Stamp) {
  const body = parseStamp(content) ? content.replace(/^[^\n]*\n?/, '') : content;
  return `${formatStamp(stamp)}\n${body}`;
}
