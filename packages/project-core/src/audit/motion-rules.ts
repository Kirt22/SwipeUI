import type * as TS from 'typescript';
import type { Finding, TypeScript } from './types.ts';

const DURATION_KEYS = new Set([
  'duration',
  'transitionDuration',
  'transitionDelay',
  'animationDuration',
  'animationDelay',
]);
const SPRING_KEYS = new Set(['damping', 'dampingRatio', 'stiffness', 'mass']);
const EASING_KEYS = new Set(['easing', 'transitionTimingFunction', 'animationTimingFunction']);

/** Where the motion library lives in the repository; it owns the tables, so it is exempt. */
export const MOTION_LIBRARY = 'registry/free/lib/motion/';

/**
 * The motion audit: consumers and stories ask the motion library for every
 * spring, duration and easing (`useMotion(role)`), never a literal.
 * `library` is the folder that owns the tables, exempt except for its stories.
 */
export function auditMotion(
  ts: TypeScript,
  file: string,
  content: string,
  library: string = MOTION_LIBRARY,
): Finding[] {
  if (file.startsWith(library) && !file.includes('.stories.')) return [];
  const source = ts.createSourceFile(
    file,
    content,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const constants = new Map<string, TS.Expression>();
  const findings: Finding[] = [];
  const collect = (node: TS.Node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer)
      constants.set(node.name.text, node.initializer);
    ts.forEachChild(node, collect);
  };
  collect(source);
  function literal(node: TS.Node, easing: boolean, seen = new Set<string>()): boolean {
    if (ts.isNumericLiteral(node)) return Number(node.text) !== 0;
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
      return easing
        ? node.text.length > 0
        : /^\s*(?!0(?:ms|s)?\s*$)-?\d+(?:\.\d+)?(?:ms|s)?\s*$/.test(node.text);
    if (ts.isIdentifier(node)) {
      if (seen.has(node.text)) return false;
      const value = constants.get(node.text);
      if (!value) return false;
      return literal(value, easing, new Set([...seen, node.text]));
    }
    if (ts.isPropertyAccessExpression(node)) {
      return easing && ts.isIdentifier(node.expression) && node.expression.text === 'Easing';
    }
    let found = false;
    ts.forEachChild(node, (child) => {
      if (literal(child, easing, seen)) found = true;
    });
    return found;
  }
  function report(node: TS.Node, key: string) {
    findings.push({
      file,
      line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
      rule: 'motion-role',
      message: `${key} hard-codes motion; use useMotion(role) instead.`,
    });
  }
  const visit = (node: TS.Node) => {
    if (
      (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) &&
      !(
        ts.isPropertyAssignment(node.parent) &&
        (ts.isIdentifier(node.parent.name) || ts.isStringLiteral(node.parent.name)) &&
        EASING_KEYS.has(node.parent.name.text)
      )
    ) {
      for (const token of node.text.split(/\s+/)) {
        if (
          /^(?:[a-z-]+:)*(?:(?:duration|delay)-(?!0$)\d+|ease-(?:in|out|in-out|linear))$/.test(
            token,
          )
        )
          report(node, 'transition utility');
      }
    }
    if (
      ts.isPropertyAssignment(node) &&
      (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name))
    ) {
      const key = node.name.text;
      if (
        (DURATION_KEYS.has(key) || SPRING_KEYS.has(key) || EASING_KEYS.has(key)) &&
        literal(node.initializer, EASING_KEYS.has(key))
      )
        report(node, key);
    }
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      ['duration', 'delay', 'damping', 'dampingRatio', 'stiffness', 'mass'].includes(
        node.expression.name.text,
      )
    ) {
      const value = node.arguments[0];
      if (value && literal(value, false)) report(node, node.expression.name.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return findings;
}
