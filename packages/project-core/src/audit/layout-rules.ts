import type * as TS from 'typescript';
import {
  attributeObject,
  attributeString,
  calleeName,
  parseSource,
  valueImports,
} from './source.ts';
import type { JsxElementInfo, ParsedSource } from './source.ts';
import type { Finding, TypeScript } from './types.ts';

/**
 * The layout audit: text stops growing at the text limit, layout maths use the
 * same limited scale, and text inside a box that can't grow has a line limit.
 * Together they keep a screen whole on a phone set to a large text size.
 */

/** React Native's own text and input components, by the name they are exported under. */
const RAW_TEXT = new Set(['Text', 'TextInput']);
/** Inputs from other libraries that render a React Native `TextInput`. */
const RAW_TEXT_FROM: Readonly<Record<string, readonly string[]>> = {
  '@gorhom/bottom-sheet': ['BottomSheetTextInput'],
};
/** Containers whose content scrolls, so a fixed height doesn't clip the text inside. */
const SCROLLS = /(?:ScrollView|FlatList|SectionList|FlashList|LegendList|Carousel|Pager)$/;
/** A height that can't grow: `h-11`, `size-8`, `h-[52px]`, with any variant prefix. */
const FIXED_HEIGHT = /^(?:[a-z0-9-]+:)*(?:h|size)-(?:\d+(?:\.\d+)?|\[[^\]]+\])$/;

/** The local names a file gives React Native's raw text and input components. */
function rawTextTags(parsed: ParsedSource): Set<string> {
  const { ts } = parsed;
  const tags = new Set<string>();
  for (const binding of valueImports(parsed, 'react-native')) {
    if (RAW_TEXT.has(binding.imported)) tags.add(binding.local);
    // `Animated.Text` from React Native's own Animated.
    if (binding.imported === 'Animated') tags.add(`${binding.local}.Text`);
  }
  for (const binding of valueImports(parsed, 'react-native-reanimated')) {
    if (binding.imported === 'default') tags.add(`${binding.local}.Text`);
  }
  for (const [module, names] of Object.entries(RAW_TEXT_FROM)) {
    for (const binding of valueImports(parsed, module))
      if (names.includes(binding.imported)) tags.add(binding.local);
  }
  // `const AnimatedInput = Animated.createAnimatedComponent(TextInput)`.
  for (const call of parsed.calls) {
    const name = calleeName(parsed, call);
    if (!name || !/(?:^|\.)createAnimatedComponent$/.test(name)) continue;
    const wrapped = call.arguments[0];
    const parent = call.parent;
    if (
      wrapped &&
      tags.has(wrapped.getText(parsed.source)) &&
      ts.isVariableDeclaration(parent) &&
      ts.isIdentifier(parent.name)
    )
      tags.add(parent.name.text);
  }
  return tags;
}

/** The number an attribute holds directly: `a={1.2}`. */
function attributeNumber(parsed: ParsedSource, element: JsxElementInfo, name: string) {
  const { ts } = parsed;
  const initializer = element.attributes.get(name)?.node.initializer;
  if (!initializer || !ts.isJsxExpression(initializer) || !initializer.expression) return undefined;
  return ts.isNumericLiteral(initializer.expression)
    ? Number(initializer.expression.text)
    : undefined;
}

/** `a={false}`. */
function attributeIsFalse(parsed: ParsedSource, element: JsxElementInfo, name: string) {
  const { ts } = parsed;
  const initializer = element.attributes.get(name)?.node.initializer;
  return Boolean(
    initializer &&
    ts.isJsxExpression(initializer) &&
    initializer.expression?.kind === ts.SyntaxKind.FalseKeyword,
  );
}

function textCap(parsed: ParsedSource, findings: Finding[]) {
  const raw = rawTextTags(parsed);
  for (const element of parsed.elements) {
    if (attributeIsFalse(parsed, element, 'allowFontScaling')) {
      findings.push({
        file: parsed.file,
        line: element.line,
        rule: 'text-cap',
        message: `<${element.tag}> switches text scaling off; keep it on and limit it with maxFontSizeMultiplier (1 holds a glyph at its drawn size).`,
      });
      continue;
    }
    if (attributeNumber(parsed, element, 'maxFontSizeMultiplier') === 0) {
      findings.push({
        file: parsed.file,
        line: element.line,
        rule: 'text-cap',
        message: `<${element.tag}> lifts the text limit with maxFontSizeMultiplier={0}; its box must be able to grow without end.`,
      });
      continue;
    }
    if (raw.has(element.tag) && !element.attributes.has('maxFontSizeMultiplier')) {
      findings.push({
        file: parsed.file,
        line: element.line,
        rule: 'text-cap',
        message: `<${element.tag}> is a raw React Native text without the text limit; pass maxFontSizeMultiplier.`,
      });
    }
  }
}

/** True when `node` sits inside a `textScale(…)` call. */
function insideTextScale(parsed: ParsedSource, node: TS.Node) {
  const { ts } = parsed;
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (ts.isCallExpression(parent) && calleeName(parsed, parent)?.endsWith('textScale'))
      return true;
  }
  return false;
}

function fontScale(parsed: ParsedSource, findings: Finding[]) {
  const { ts, source } = parsed;
  const report = (node: TS.Node) =>
    findings.push({
      file: parsed.file,
      line: parsed.lineOf(node),
      rule: 'font-scale',
      message:
        'Reads the raw font scale; wrap it in textScale() so a box grows only as far as its text does.',
    });
  /** Names bound to the system font scale by destructuring, with where they were bound. */
  const bound = new Map<string, TS.BindingElement>();
  const collect = (node: TS.Node) => {
    if (ts.isBindingElement(node) && ts.isIdentifier(node.name)) {
      const property = node.propertyName ?? node.name;
      if (ts.isIdentifier(property) && property.text === 'fontScale')
        bound.set(node.name.text, node);
    }
    ts.forEachChild(node, collect);
  };
  collect(source);
  const reported = new Set<TS.Node>();
  const visit = (node: TS.Node) => {
    if (
      ts.isPropertyAccessExpression(node) &&
      node.name.text === 'fontScale' &&
      !insideTextScale(parsed, node)
    )
      report(node);
    if (
      ts.isCallExpression(node) &&
      calleeName(parsed, node)?.endsWith('getFontScale') &&
      !insideTextScale(parsed, node)
    )
      report(node);
    if (ts.isIdentifier(node) && bound.has(node.text)) {
      const binding = bound.get(node.text);
      const parent = node.parent;
      const declares = parent === binding;
      // `{ fontScale }` in an object literal passes the raw value on; a property name does not.
      const isKey =
        (ts.isPropertyAssignment(parent) && parent.name === node) ||
        (ts.isPropertyAccessExpression(parent) && parent.name === node) ||
        (ts.isBindingElement(parent) && parent.propertyName === node);
      if (
        !declares &&
        !isKey &&
        !insideTextScale(parsed, node) &&
        binding &&
        !reported.has(binding)
      ) {
        reported.add(binding);
        report(binding);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
}

/** The static class names on an element, from a plain string or the strings inside `cn(…)`. */
function classTokens(parsed: ParsedSource, element: JsxElementInfo): string[] {
  const { ts } = parsed;
  const attribute = element.attributes.get('className');
  const direct = attributeString(parsed, attribute);
  if (direct !== undefined) return direct.split(/\s+/).filter(Boolean);
  const initializer = attribute?.node.initializer;
  if (!initializer || !ts.isJsxExpression(initializer) || !initializer.expression) return [];
  const tokens: string[] = [];
  const visit = (node: TS.Node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
      tokens.push(...node.text.split(/\s+/).filter(Boolean));
    ts.forEachChild(node, visit);
  };
  visit(initializer.expression);
  return tokens;
}

/** True when the element can't grow taller: a fixed height class, or a numeric `height` style. */
function hasFixedHeight(parsed: ParsedSource, element: JsxElementInfo) {
  const { ts } = parsed;
  const tokens = classTokens(parsed, element);
  if (tokens.some((token) => /^(?:[a-z0-9-]+:)*min-h-/.test(token))) return false;
  if (tokens.some((token) => FIXED_HEIGHT.test(token))) return true;
  const style = attributeObject(parsed, element.attributes.get('style'));
  return Boolean(
    style?.properties.some(
      (property) =>
        ts.isPropertyAssignment(property) &&
        ts.isIdentifier(property.name) &&
        property.name.text === 'height' &&
        ts.isNumericLiteral(property.initializer),
    ),
  );
}

/** Text that can't wrap: nothing, or one short literal word such as "+" or "Save". */
function cannotWrap(parsed: ParsedSource, children: readonly TS.JsxChild[]) {
  const { ts } = parsed;
  let text = '';
  for (const child of children) {
    if (ts.isJsxText(child)) text += child.text;
    else if (
      ts.isJsxExpression(child) &&
      child.expression &&
      (ts.isStringLiteral(child.expression) || ts.isNoSubstitutionTemplateLiteral(child.expression))
    )
      text += child.expression.text;
    else if (ts.isJsxExpression(child) && !child.expression) continue;
    else return false;
  }
  return !/\s/.test(text.trim());
}

function fixedTextBox(parsed: ParsedSource, findings: Finding[]) {
  const { ts, source } = parsed;
  const info = (node: TS.JsxElement | TS.JsxSelfClosingElement): JsxElementInfo => {
    const opening = ts.isJsxElement(node) ? node.openingElement : node;
    const attributes = new Map<string, { name: string; node: TS.JsxAttribute }>();
    for (const property of opening.attributes.properties) {
      if (ts.isJsxAttribute(property)) {
        const name = property.name.getText(source);
        attributes.set(name, { name, node: property });
      }
    }
    return {
      tag: opening.tagName.getText(source),
      line: parsed.lineOf(node),
      attributes,
      children: ts.isJsxElement(node) ? node.children : undefined,
    };
  };
  const reported = new Set<number>();
  /** Walks the JSX under a fixed-height box, reporting text without a line limit. */
  const walk = (node: TS.Node, box: JsxElementInfo) => {
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const element = info(node);
      if (SCROLLS.test(element.tag)) return;
      const isText = /(?:^|\.)Text$/.test(element.tag) || /Text$/.test(element.tag);
      if (isText) {
        const limited =
          element.attributes.has('numberOfLines') || element.attributes.has('adjustsFontSizeToFit');
        if (
          !limited &&
          !cannotWrap(parsed, element.children ?? []) &&
          !reported.has(element.line)
        ) {
          reported.add(element.line);
          findings.push({
            file: parsed.file,
            line: element.line,
            rule: 'fixed-text-box',
            message: `<${element.tag}> has no numberOfLines inside the fixed-height <${box.tag}> on line ${box.line}; larger text or a longer string is clipped.`,
          });
        }
        return;
      }
    }
    ts.forEachChild(node, (child) => walk(child, box));
  };
  const visit = (node: TS.Node) => {
    if (ts.isJsxElement(node)) {
      const element = info(node);
      if (!SCROLLS.test(element.tag) && hasFixedHeight(parsed, element)) {
        for (const child of node.children) walk(child, element);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
}

/**
 * Audits one file against the layout rules:
 *
 * - `text-cap`: a raw React Native `Text`, `Animated.Text` or `TextInput` passes
 *   `maxFontSizeMultiplier`, and nothing switches font scaling off or lifts the limit.
 * - `font-scale`: layout maths read the font scale through `textScale()`.
 * - `fixed-text-box`: text inside a box with a fixed height has `numberOfLines`.
 */
export function auditLayout(ts: TypeScript, file: string, content: string): Finding[] {
  const parsed = parseSource(ts, file, content);
  const findings: Finding[] = [];
  textCap(parsed, findings);
  fontScale(parsed, findings);
  fixedTextBox(parsed, findings);
  return findings.sort((a, b) => a.line - b.line || a.rule.localeCompare(b.rule));
}
