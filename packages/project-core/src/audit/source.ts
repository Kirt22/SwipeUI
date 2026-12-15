import type * as TS from 'typescript';
import type { TypeScript } from './types.ts';

/** One imported binding: `import { Switch as Toggle } from 'react-native'` is `{ imported: 'Switch', local: 'Toggle' }`. */
export type ImportBinding = { imported: string; local: string; typeOnly: boolean };

export type ImportInfo = {
  module: string;
  line: number;
  /** The whole declaration is `import type`. */
  typeOnly: boolean;
  /** `import x from` binds `default`; `import * as x` binds `*`. */
  bindings: ImportBinding[];
};

export type JsxAttribute = { name: string; node: TS.JsxAttribute };

export type JsxElementInfo = {
  tag: string;
  line: number;
  attributes: Map<string, JsxAttribute>;
  /** The element's children, or `undefined` for a self-closing element. */
  children: readonly TS.JsxChild[] | undefined;
};

/** A parsed file with the facts the rules ask about, collected in one pass. */
export type ParsedSource = {
  ts: TypeScript;
  file: string;
  source: TS.SourceFile;
  imports: ImportInfo[];
  elements: JsxElementInfo[];
  calls: TS.CallExpression[];
  lineOf(node: TS.Node): number;
};

export function parseSource(ts: TypeScript, file: string, content: string): ParsedSource {
  const source = ts.createSourceFile(
    file,
    content,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const lineOf = (node: TS.Node) =>
    source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
  const imports: ImportInfo[] = [];
  const elements: JsxElementInfo[] = [];
  const calls: TS.CallExpression[] = [];

  const attributesOf = (attributes: TS.JsxAttributes) => {
    const map = new Map<string, JsxAttribute>();
    for (const property of attributes.properties) {
      if (ts.isJsxAttribute(property)) {
        const name = property.name.getText(source);
        map.set(name, { name, node: property });
      }
    }
    return map;
  };

  const visit = (node: TS.Node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const clause = node.importClause;
      const bindings: ImportBinding[] = [];
      const typeOnly = clause?.isTypeOnly ?? false;
      if (clause?.name) bindings.push({ imported: 'default', local: clause.name.text, typeOnly });
      const named = clause?.namedBindings;
      if (named && ts.isNamespaceImport(named))
        bindings.push({ imported: '*', local: named.name.text, typeOnly });
      if (named && ts.isNamedImports(named)) {
        for (const element of named.elements) {
          bindings.push({
            imported: (element.propertyName ?? element.name).text,
            local: element.name.text,
            typeOnly: typeOnly || element.isTypeOnly,
          });
        }
      }
      imports.push({ module: node.moduleSpecifier.text, line: lineOf(node), typeOnly, bindings });
    }
    if (ts.isJsxElement(node)) {
      elements.push({
        tag: node.openingElement.tagName.getText(source),
        line: lineOf(node),
        attributes: attributesOf(node.openingElement.attributes),
        children: node.children,
      });
    } else if (ts.isJsxSelfClosingElement(node)) {
      elements.push({
        tag: node.tagName.getText(source),
        line: lineOf(node),
        attributes: attributesOf(node.attributes),
        children: undefined,
      });
    }
    if (ts.isCallExpression(node)) calls.push(node);
    ts.forEachChild(node, visit);
  };
  visit(source);
  return { ts, file, source, imports, elements, calls, lineOf };
}

/** Value (not type-only) bindings imported from `module`, by their local names. */
export function valueImports(parsed: ParsedSource, module: string | RegExp) {
  const matches = (specifier: string) =>
    typeof module === 'string' ? specifier === module : module.test(specifier);
  return parsed.imports
    .filter((info) => matches(info.module))
    .flatMap((info) =>
      info.bindings.filter((binding) => !binding.typeOnly).map((binding) => ({ ...binding, info })),
    );
}

/** The called function's name: `fetch(…)` is `fetch`, `api.get(…)` is `api.get`. */
export function calleeName(parsed: ParsedSource, call: TS.CallExpression) {
  const { ts } = parsed;
  const callee = call.expression;
  if (ts.isIdentifier(callee)) return callee.text;
  if (ts.isPropertyAccessExpression(callee)) return callee.getText(parsed.source);
  return undefined;
}

/** A string an attribute holds directly: `a="x"`, `a={'x'}` or a template without substitutions. */
export function attributeString(parsed: ParsedSource, attribute: JsxAttribute | undefined) {
  const { ts } = parsed;
  const initializer = attribute?.node.initializer;
  if (!initializer) return undefined;
  if (ts.isStringLiteral(initializer)) return initializer.text;
  if (ts.isJsxExpression(initializer) && initializer.expression) {
    const expression = initializer.expression;
    if (ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression))
      return expression.text;
  }
  return undefined;
}

/** An object literal an attribute holds directly: `style={{ height: 32 }}`. */
export function attributeObject(parsed: ParsedSource, attribute: JsxAttribute | undefined) {
  const { ts } = parsed;
  const initializer = attribute?.node.initializer;
  if (initializer && ts.isJsxExpression(initializer) && initializer.expression) {
    if (ts.isObjectLiteralExpression(initializer.expression)) return initializer.expression;
  }
  return undefined;
}

/** True when `node` contains a call to one of `names` (by callee name). */
export function containsCall(
  parsed: ParsedSource,
  node: TS.Node,
  test: (name: string) => boolean,
): TS.CallExpression | undefined {
  const { ts } = parsed;
  let found: TS.CallExpression | undefined;
  const visit = (child: TS.Node) => {
    if (found) return;
    if (ts.isCallExpression(child)) {
      const name = calleeName(parsed, child);
      if (name && test(name)) {
        found = child;
        return;
      }
    }
    ts.forEachChild(child, visit);
  };
  visit(node);
  return found;
}
