import type * as TS from 'typescript';
import type { Finding, TypeScript } from './types.ts';

export type { Finding, TypeScript } from './types.ts';

/**
 * The token audit: code styles itself with tokens only. It reads each file's
 * string literals with the TypeScript parser and flags raw colours, Tailwind
 * palette colours, arbitrary `[…]` values, radii and spacing off the scale,
 * and fonts that aren't tokens.
 *
 * The TypeScript module is passed in, so a caller can use the compiler its
 * project already has (the MCP server reads a buyer's own `typescript`).
 */

const RAW_COLOR =
  /#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})\b|\b(?:rgba?|hsla?|hwb|oklch|oklab|lab|lch)\(/i;

const PALETTE =
  /^(?:[a-z-]+:)*(?:bg|text|border(?:-[trblxyse])?|ring|ring-offset|outline|fill|stroke|divide|placeholder|caret|accent|shadow|decoration|from|via|to)-(?:white|black|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|mauve|olive|mist|taupe)-\d{2,3})(?:\/\d+)?$/;

const ARBITRARY = /-\[[^\]]*\]|^\[[^\]]*\]$/;

const RADIUS =
  /^(?:[a-z-]+:)*rounded(?:-(?:t|r|b|l|s|e|tl|tr|bl|br|ss|se|es|ee))?(?:-([a-z0-9]+(?:-[a-z0-9]+)*))?$/;
/** SwipeUI's radius roles, plus intrinsic full and none geometry. */
export const RADIUS_SCALE: ReadonlySet<string> = new Set([
  'full',
  'none',
  'control',
  'demo-action',
  'field',
  'card',
  'sheet',
]);

const SPACING =
  /^(?:[a-z-]+:)*-?(?:p[trblxyse]?|m[trblxyse]?|gap(?:-[xy])?|space-[xy]|inset(?:-[xy])?|top|right|bottom|left|start|end|[wh]|size|min-[wh]|max-[wh]|translate-[xy]|basis)-(\d+(?:\.\d+)?)$/;

const FONT_FAMILY = /^(?:[a-z-]+:)*font-([a-z][a-z0-9-]*)$/;
/** SwipeUI's font family tokens and the weight utilities. */
export const FONT_TOKENS: ReadonlySet<string> = new Set([
  'sans',
  'display',
  'mono',
  'thin',
  'extralight',
  'light',
  'normal',
  'medium',
  'semibold',
  'bold',
  'extrabold',
  'black',
]);

const STYLE_COLOR_KEY = /(?:^c|C)olor$/;

/** Spacing on the scale: whole steps, or the half steps Tailwind has always had below 4. */
function onSpacingScale(value: string) {
  const number = Number(value);
  return Number.isInteger(number) || (number < 4 && Number.isInteger(number * 2));
}

/** What a project's scale allows. Defaults are SwipeUI's own tokens. */
export type TokenScale = {
  /** Radius names allowed after `rounded-`. @default RADIUS_SCALE */
  radiusRoles?: ReadonlySet<string>;
  /** Font names allowed after `font-`. @default FONT_TOKENS */
  fontTokens?: ReadonlySet<string>;
};

function checkClass(
  token: string,
  radiusRoles: ReadonlySet<string>,
  fontTokens: ReadonlySet<string>,
): { rule: string; message: string } | undefined {
  if (ARBITRARY.test(token)) {
    return {
      rule: 'arbitrary-value',
      message: `"${token}" uses an arbitrary value; use a token or a scale step.`,
    };
  }
  if (PALETTE.test(token)) {
    return {
      rule: 'palette-color',
      message: `"${token}" uses a Tailwind palette colour; use a colour token such as bg-primary.`,
    };
  }
  const radius = RADIUS.exec(token);
  if (radius && !radiusRoles.has(radius[1] ?? '')) {
    const roles = [...radiusRoles].filter((role) => role !== 'full' && role !== 'none');
    return {
      rule: 'radius-scale',
      message: `"${token}" must use a radius role (${roles.join(', ')}), or intrinsic full/none geometry.`,
    };
  }
  const spacing = SPACING.exec(token);
  if (spacing && !onSpacingScale(spacing[1] ?? '')) {
    return { rule: 'spacing-scale', message: `"${token}" is off the spacing scale.` };
  }
  const font = FONT_FAMILY.exec(token);
  if (font && !fontTokens.has(font[1] ?? '')) {
    return { rule: 'font-family', message: `"${token}" sets a font that isn't a token.` };
  }
  return undefined;
}

function propertyName(ts: TypeScript, node: TS.Node) {
  const parent = node.parent;
  if (parent && ts.isPropertyAssignment(parent) && parent.initializer === node) {
    return ts.isIdentifier(parent.name) || ts.isStringLiteral(parent.name)
      ? parent.name.text
      : undefined;
  }
  return undefined;
}

/**
 * Artwork palettes (decision 2026-11-02): sky, metal and brand colours that are illustration, not
 * UI tokens. Only `.ts` files ending `-palette.ts` may hold raw colours and system font names; they
 * export typed palette objects that items take as overridable `palette` props.
 */
export function isArtworkPalette(file: string) {
  return /-palette\.ts$/.test(file);
}

export function auditTokens(
  ts: TypeScript,
  file: string,
  content: string,
  scale: TokenScale = {},
): Finding[] {
  const radiusRoles = scale.radiusRoles ?? RADIUS_SCALE;
  const fontTokens = scale.fontTokens ?? FONT_TOKENS;
  const artwork = isArtworkPalette(file);
  const source = ts.createSourceFile(
    file,
    content,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const findings: Finding[] = [];
  const report = (node: TS.Node, rule: string, message: string) => {
    findings.push({
      file,
      line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
      rule,
      message,
    });
  };

  const visit = (node: TS.Node) => {
    if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node) ||
      ts.isJsxText(node)
    ) {
      const text = node.text;
      // Palettes may hold colours and font names; class rules still apply to every file.
      if (!artwork && RAW_COLOR.test(text))
        report(
          node,
          'raw-color',
          `"${text.trim().slice(0, 60)}" contains a raw colour; use a colour token.`,
        );
      else if (!ts.isJsxText(node)) {
        const key = propertyName(ts, node);
        if (!artwork && key && STYLE_COLOR_KEY.test(key) && text !== 'transparent') {
          report(
            node,
            'style-color',
            `${key}: "${text}" is a raw colour; use a token class instead.`,
          );
        }
        if (!artwork && key === 'fontFamily')
          report(node, 'font-family', `fontFamily: "${text}" isn't a token.`);
        for (const token of text.split(/\s+/).filter(Boolean)) {
          const problem = checkClass(token, radiusRoles, fontTokens);
          if (problem) report(node, problem.rule, problem.message);
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return findings;
}

/** Files the audits cover: shipped source and stories, not tests or declarations. */
export function isAudited(file: string) {
  return /\.(?:ts|tsx)$/.test(file) && !/\.test\.tsx?$/.test(file) && !file.endsWith('.d.ts');
}
