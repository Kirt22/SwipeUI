import { auditAppSource } from './app-rules.ts';
import type { AppFinding, AppRuleContext } from './app-rules.ts';
import { classifyFile } from './classify.ts';
import type { FileRole } from './classify.ts';
import { auditLayout } from './layout-rules.ts';
import { auditMotion } from './motion-rules.ts';
import { parseSource } from './source.ts';
import { auditTokens } from './token-rules.ts';
import type { TokenScale } from './token-rules.ts';
import type { Finding, TypeScript } from './types.ts';

export type { AppFinding, AppRuleContext, RuleGroup, Severity } from './app-rules.ts';
export { SWIPEUI_EQUIVALENTS, SWIPEUI_PACKAGE_EQUIVALENTS } from './app-rules.ts';
export { classifyFile } from './classify.ts';
export type { FileRole } from './classify.ts';
export type { TokenScale } from './token-rules.ts';
export type { Finding, TypeScript } from './types.ts';

/** Where SwipeUI's motion library sits in a buyer's project; it owns the tables. */
export const INSTALLED_MOTION_LIBRARY = 'components/swipeui/lib/motion/';

export type ProjectAuditContext = AppRuleContext & {
  /**
   * The project's token scale, read from its theme file. Without it the token
   * rules don't run, because the project hasn't adopted SwipeUI's tokens.
   */
  tokens?: TokenScale;
  /** Run the motion rules: the project has SwipeUI's motion library installed. */
  motion?: boolean;
  /** Run the layout rules: the project has SwipeUI's text or tokens, so it has a text limit. */
  layout?: boolean;
};

export type FileAudit = { file: string; role: FileRole; findings: AppFinding[] };

const FIXES: Record<string, string> = {
  'raw-color': 'Use a colour token class (bg-primary, text-foreground) from the theme file.',
  'style-color': 'Style the colour with a token class instead of a style value.',
  'palette-color':
    'Use a colour token class (bg-primary, text-muted-foreground) instead of a palette colour.',
  'arbitrary-value': 'Use a token or a step on the scale instead of an arbitrary value.',
  'radius-scale':
    "Use the project's radius role for a control, field, card or sheet; leave intrinsic shapes as they are.",
  'spacing-scale': 'Use a step on the spacing scale.',
  'font-family': 'Use a font token from the theme file.',
  'motion-role':
    'Ask useMotion(role) for the spring or duration and pass the result to the animation.',
  'text-cap':
    "Use SwipeUI's Text, or pass maxFontSizeMultiplier={MAX_FONT_SIZE_MULTIPLIER.text} from the tokens file, so text stops at the text limit. Pass 1 to hold a glyph.",
  'font-scale':
    'Wrap the font scale in textScale() from the tokens file, so a box grows only as far as its text does.',
  'fixed-text-box':
    'Give the text numberOfLines, or let the box grow with a minimum height instead of a fixed one.',
};

/** Rules that ask for a look: the code alone can't prove the screen is wrong. */
const CHECKS = new Set(['radius-scale', 'text-cap', 'font-scale', 'fixed-text-box']);

function design(findings: readonly Finding[]): AppFinding[] {
  return findings.map((finding) => ({
    ...finding,
    group: 'design',
    // A buyer may round something decorative, or hold a glyph's size, on purpose.
    severity: CHECKS.has(finding.rule) ? 'check' : 'violation',
    fix: FIXES[finding.rule] ?? finding.message,
  }));
}

/** A finding a file repeats on every text is reported once, with the count: one fix covers them all. */
function collapse(findings: readonly Finding[]): Finding[] {
  const seen = new Map<string, { first: Finding; more: number }>();
  for (const finding of findings) {
    const key = `${finding.rule}\n${finding.message}`;
    const entry = seen.get(key);
    if (entry) entry.more += 1;
    else seen.set(key, { first: finding, more: 0 });
  }
  return [...seen.values()].map(({ first, more }) =>
    more === 0 ? first : { ...first, message: `${first.message} ${more} more in this file.` },
  );
}

/**
 * Audits one file of a buyer's app: SwipeUI first, accessibility, architecture
 * and, when the project uses SwipeUI's tokens, motion and text, the design rules.
 * `file` is relative to the project root. SwipeUI's installed files and tests
 * come back with no findings.
 */
export function auditProjectFile(
  ts: TypeScript,
  file: string,
  content: string,
  context: ProjectAuditContext = {},
): FileAudit {
  const role = classifyFile(file);
  if (role === 'swipeui' || role === 'test') return { file, role, findings: [] };
  const findings = auditAppSource(parseSource(ts, file, content), role, context);
  if (context.tokens) findings.push(...design(auditTokens(ts, file, content, context.tokens)));
  if (context.motion)
    findings.push(...design(auditMotion(ts, file, content, INSTALLED_MOTION_LIBRARY)));
  if (context.layout) findings.push(...design(collapse(auditLayout(ts, file, content))));
  findings.sort((a, b) => a.line - b.line || a.rule.localeCompare(b.rule));
  return { file, role, findings };
}
