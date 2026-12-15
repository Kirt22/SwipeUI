import { auditProjectFile } from '@repo/project-core/audit/index';
import type { AppFinding, ProjectAuditContext, RuleGroup } from '@repo/project-core/audit/index';
import { FONT_TOKENS } from '@repo/project-core/audit/token-rules';
import * as z from 'zod';
import { installedItems, listSourceFiles, readConfined } from '../core/project.ts';
import { openProject, projectInput, readTheme } from '../core/project-tools.ts';
import { failure, text } from '../core/results.ts';
import { READ_ONLY_LOCAL, defineTool } from '../core/tool.ts';

/** A folder audit stops here, so one call stays fast and its answer readable. */
export const MAX_AUDIT_FILES = 50;

const GROUP_TITLES: Record<RuleGroup, string> = {
  'swipeui-first': 'SwipeUI first',
  architecture: 'Architecture',
  accessibility: 'Accessibility',
  design: 'Design tokens and motion',
};

function line(finding: AppFinding) {
  return `- ${finding.file}:${finding.line}  ${finding.rule}  ${finding.message}\n  Fix: ${finding.fix}`;
}

export const auditScreen = defineTool({
  name: 'audit_screen',
  title: 'Audit a screen or feature',
  description: [
    "Checks a file or folder of the app against SwipeUI's rules and returns provable violations with file, line and fix:",
    'SwipeUI first (React Native primitives or packages a SwipeUI item replaces), accessibility (touch targets, unlabelled icon buttons), architecture (I/O in views, server data in effects or stores, UI in view-model hooks, whole-store subscriptions) and, when the project uses SwipeUI tokens, motion and text, raw colours, off-scale values, literal animations and text that can outgrow its box (no text limit, the raw font scale, no line limit in a fixed height).',
    'Run it before calling a screen finished, fix what it reports, and run it again. "check" findings need a look before acting.',
    "It can't see the rendered screen: look at it too, or say you couldn't.",
  ].join(' '),
  inputSchema: z.object({
    path: z
      .string()
      .min(1)
      .max(300)
      .describe(
        'A file or folder relative to the project, such as src/features/profile or app/settings.tsx.',
      ),
    project: projectInput,
  }),
  annotations: READ_ONLY_LOCAL,
  run(input, context) {
    const opened = openProject(input.project, context);
    if (!opened.ok) return opened.result;
    const { files } = opened;
    const ts = context.loadTypeScript(files.root);
    if (!ts) {
      return failure(
        "The audit reads code with the project's own TypeScript compiler, and the project doesn't have one.",
        'Install it as a dev dependency (npx expo install typescript --dev, or npm i -D typescript), then run the audit again.',
      );
    }
    const listing = listSourceFiles(files.root, input.path, MAX_AUDIT_FILES);
    if (!listing || listing.files.length === 0) {
      return failure(
        `No .ts or .tsx files at "${input.path}" in the project.`,
        'Pass a path relative to the project root, such as src/features/profile or app/(tabs)/index.tsx.',
      );
    }
    const installed = installedItems(files.root);
    const reading = readTheme(files);
    const notChecked = [
      'The rendered screen: open it on a device or simulator, in light and dark, at a small phone width and with the phone set to its largest text size.',
      'Native behaviour: gestures, haptics, keyboard, screen reader order and performance need a device.',
    ];
    const auditContext: ProjectAuditContext = {
      dependencies: files.project?.dependencies ?? {},
      installed,
      motion: installed.has('motion'),
      layout: installed.has('text') || installed.has('tokens'),
    };
    if (reading.ok) {
      const tokens = Object.keys(reading.theme.statics);
      // Roles (control, field, card, sheet) only: the raw sm–xl scale is what roles point at.
      const radii = tokens
        .filter((t) => t.startsWith('radius-'))
        .map((t) => t.slice('radius-'.length))
        .filter((name) => !/^(?:xs|sm|md|lg|\d*xl)$/.test(name));
      const fonts = tokens.filter((t) => t.startsWith('font-')).map((t) => t.slice('font-'.length));
      auditContext.tokens = {
        ...(radii.length > 0 ? { radiusRoles: new Set(['full', 'none', ...radii]) } : {}),
        fontTokens: new Set([...FONT_TOKENS, ...fonts]),
      };
    } else notChecked.push(`Design tokens: ${reading.reason}`);
    if (!auditContext.motion)
      notChecked.push(
        "Motion literals: SwipeUI's motion library isn't installed, so there are no roles to ask for.",
      );
    if (!auditContext.layout)
      notChecked.push(
        "Text size safety: SwipeUI's text and tokens aren't installed, so there is no text limit to check for.",
      );

    const findings: AppFinding[] = [];
    let audited = 0;
    for (const file of listing.files) {
      const content = readConfined(files.root, file);
      if (content === undefined) continue;
      const result = auditProjectFile(ts, file, content, auditContext);
      if (result.role !== 'swipeui' && result.role !== 'test') audited += 1;
      findings.push(...result.findings);
    }
    if (listing.truncated)
      notChecked.push(
        `Files after the first ${MAX_AUDIT_FILES}: audit a narrower folder to see them.`,
      );

    const violations = findings.filter((f) => f.severity === 'violation');
    const checks = findings.filter((f) => f.severity === 'check');
    const summary = `Audited ${audited} file${audited === 1 ? '' : 's'} at ${input.path}: ${violations.length} violation${violations.length === 1 ? '' : 's'}, ${checks.length} check${checks.length === 1 ? '' : 's'}.`;
    const sections: string[] = [summary];
    for (const group of ['swipeui-first', 'architecture', 'accessibility', 'design'] as const) {
      const inGroup = violations.filter((f) => f.group === group);
      if (inGroup.length > 0)
        sections.push(`## ${GROUP_TITLES[group]}\n${inGroup.map(line).join('\n')}`);
    }
    if (checks.length > 0)
      sections.push(`## Checks (look before acting)\n${checks.map(line).join('\n')}`);
    if (findings.length === 0) sections.push('No violations found by the rules.');
    sections.push(`## Not checked\n${notChecked.map((note) => `- ${note}`).join('\n')}`);
    return text(sections.join('\n\n'));
  },
});
