import { dependencyName, parseRegistryDependency } from '@repo/registry-core';
import type { RichCatalogueItem } from '@repo/registry-core';
import { looksNative } from '@repo/project-core/items';
import { itemKind } from './catalogue.ts';

/** The rule every SwipeUI answer repeats: configure and edit SwipeUI items, don't replace them. */
export const SWIPEUI_FIRST =
  "SwipeUI first: configure this item through its props and variants and restyle it with tokens. If that isn't enough, edit its installed source (keep the `// swipeui:` stamp line). Write new UI only when no item does the job, and say so.";

/** The items an item installs with it, as plain names. */
export function dependencyNames(item: RichCatalogueItem) {
  return item.registryDependencies.map((dependency) => parseRegistryDependency(dependency).name);
}

/** The native npm packages an item installs (they need a rebuilt development client). */
export function nativePackages(item: RichCatalogueItem) {
  return item.dependencies.map(dependencyName).filter(looksNative);
}

/** `aiNotes` lines that say where a provider or host must be mounted. */
export function providerNotes(item: RichCatalogueItem) {
  return item.meta.aiNotes.filter((note) => /provider|root layout|app root|host\b/i.test(note));
}

/** The header every component answer starts with: identity, install and what comes with it. */
export function itemHeader(item: RichCatalogueItem) {
  const lines = [
    `${item.name} · ${item.title} · ${item.tier} · ${itemKind(item)} · ${item.meta.category} · v${item.version}`,
    `Install: ${item.install}`,
    `Docs: ${item.docs}`,
  ];
  const deps = dependencyNames(item);
  if (deps.length > 0) lines.push(`Installs with it: ${deps.join(', ')}`);
  const native = nativePackages(item);
  if (native.length > 0)
    lines.push(`Native packages (installed with npx expo install): ${native.join(', ')}`);
  if (item.meta.needsDevBuild) lines.push("Needs a development build; it doesn't run in Expo Go.");
  if (item.tier === 'pro')
    lines.push(
      'Pro: installing needs SWIPEUI_LICENSE_KEY in the environment or .env.local. Never paste the key into a chat or commit it.',
    );
  return lines.join('\n');
}

const section = (title: string, notes: readonly string[]) =>
  notes.length > 0 ? `## ${title}\n${notes.map((note) => `- ${note}`).join('\n')}` : undefined;

/**
 * The item's guidance from its catalogue metadata, for when its page can't be
 * fetched (a local registry). The page has the props table; this has the rest.
 */
export function guideFromMeta(item: RichCatalogueItem) {
  const meta = item.meta;
  const examples = meta.examples.map(
    (example) => `### ${example.title}\n\n\`\`\`tsx\n${example.code}\n\`\`\``,
  );
  return [
    `# ${item.title}\n\n${item.description}`,
    section('When to use it', meta.whenToUse),
    section('When not to use it', meta.whenNotToUse),
    section('Interactions', meta.interactions),
    section('Accessibility', meta.accessibility),
    section('Motion', [
      ...(meta.motion.roles.length > 0 ? [`Roles: ${meta.motion.roles.join(', ')}`] : []),
      ...meta.motion.notes,
    ]),
    section('Layout', meta.layout),
    section('Performance', meta.performance),
    section('Notes for AI', meta.aiNotes),
    section('Exports', meta.exports),
    examples.length > 0 ? `## Examples\n\n${examples.join('\n\n')}` : undefined,
    section('Related items', meta.related),
    '## Props\nThe props table is on the item page. After installing, the exported props type and its doc comments in the installed file are the API.',
  ]
    .filter((part): part is string => part !== undefined)
    .join('\n\n');
}
