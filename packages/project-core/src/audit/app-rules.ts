import type * as TS from 'typescript';
import { IO_MODULE, VIEW_ROLES, isNetworkCall } from './classify.ts';
import type { FileRole } from './classify.ts';
import {
  attributeObject,
  attributeString,
  calleeName,
  containsCall,
  valueImports,
} from './source.ts';
import type { JsxElementInfo, ParsedSource } from './source.ts';

/**
 * Rules for a buyer's app code (never SwipeUI's own files): use SwipeUI
 * components first, keep touch targets and labels, and keep the MVVM split the
 * architecture skill teaches. Each rule is scoped to the file roles it is about.
 */
export type RuleGroup = 'design' | 'swipeui-first' | 'accessibility' | 'architecture';

/** `violation` can be proven from the code; `check` needs a look before acting on it. */
export type Severity = 'violation' | 'check';

export type AppFinding = {
  file: string;
  line: number;
  rule: string;
  group: RuleGroup;
  severity: Severity;
  message: string;
  fix: string;
};

export type AppRuleContext = {
  /** The project's dependencies (package.json), to word fixes for the libraries it has. */
  dependencies?: Readonly<Record<string, string>>;
  /** SwipeUI items installed in `components/swipeui/`, to say "already installed". */
  installed?: ReadonlySet<string>;
};

/**
 * React Native primitives that have a SwipeUI item for the same job. The item
 * names are checked against the registry by a test, so the map can't drift.
 */
export const SWIPEUI_EQUIVALENTS: Readonly<Record<string, readonly string[]>> = {
  Switch: ['switch'],
  TextInput: [
    'text-field',
    'textarea',
    'search-field',
    'password-field',
    'number-field',
    'otp-input',
  ],
  Button: ['button'],
  Pressable: ['button', 'icon-button'],
  TouchableOpacity: ['button', 'icon-button'],
  TouchableHighlight: ['button', 'icon-button'],
  Modal: ['sheet', 'dialog'],
  ActivityIndicator: ['spinner', 'skeleton'],
  ActionSheetIOS: ['menu', 'sheet'],
  Text: ['text'],
};

/** Third-party packages that do a job a SwipeUI item does. */
export const SWIPEUI_PACKAGE_EQUIVALENTS: Readonly<Record<string, readonly string[]>> = {
  '@gorhom/bottom-sheet': ['sheet'],
  'react-native-modal': ['sheet', 'dialog'],
  'react-native-actions-sheet': ['sheet'],
  '@expo/react-native-action-sheet': ['menu'],
  'react-native-toast-message': ['toast'],
  'react-native-root-toast': ['toast'],
  'sonner-native': ['toast'],
  burnt: ['toast'],
  '@react-native-community/slider': ['slider'],
  '@react-native-community/datetimepicker': ['date-picker', 'time-picker'],
  'react-native-modal-datetime-picker': ['date-picker', 'time-picker'],
  'react-native-date-picker': ['date-picker', 'time-picker'],
};

/** Alert's methods that a SwipeUI dialog or toast replaces. */
const ALERT_EQUIVALENTS = ['dialog', 'toast'] as const;

const PRESSABLE_TAGS = new Set([
  'Pressable',
  'TouchableOpacity',
  'TouchableHighlight',
  'TouchableWithoutFeedback',
]);

/** Host components a view-model hook has no reason to import. */
const RN_UI = new Set([
  ...Object.keys(SWIPEUI_EQUIVALENTS),
  'View',
  'ScrollView',
  'FlatList',
  'SectionList',
  'Image',
  'ImageBackground',
  'KeyboardAvoidingView',
  'SafeAreaView',
  'RefreshControl',
  'StatusBar',
]);

/** Component modules: any `components/` path except SwipeUI's lib and hooks helpers. */
const COMPONENT_MODULE = /(^|\/)components\/(?!swipeui\/(lib|hooks)\/)/;

function itemList(items: readonly string[], installed: ReadonlySet<string> | undefined) {
  const named = items.map((item) => (installed?.has(item) ? `${item} (installed)` : item));
  const last = named.pop() ?? '';
  return named.length === 0 ? last : `${named.join(', ')} or ${last}`;
}

function swipeuiFirst(
  parsed: ParsedSource,
  context: AppRuleContext,
  components: boolean,
): AppFinding[] {
  const findings: AppFinding[] = [];
  const add = (line: number, what: string, items: readonly string[]) => {
    const installed = items.find((item) => context.installed?.has(item));
    const use = installed
      ? `Use the installed SwipeUI ${installed} from components/swipeui/`
      : `Use the SwipeUI item (install it with \`npx @swipeui/cli add ${items[0] ?? ''}\`)`;
    findings.push({
      file: parsed.file,
      line,
      rule: 'swipeui-first',
      group: 'swipeui-first',
      severity: 'violation',
      message: `${what} has a SwipeUI equivalent: ${itemList(items, context.installed)}.`,
      fix: `${use} and configure it through its props, variants and tokens. Edit its installed source if props aren't enough. Keep ${what} only if no SwipeUI item can do the job, and say why.`,
    });
  };
  const native = valueImports(parsed, 'react-native');
  if (components) {
    for (const binding of native) {
      const items = SWIPEUI_EQUIVALENTS[binding.imported];
      if (items) add(binding.info.line, `React Native's ${binding.imported}`, items);
    }
    for (const info of parsed.imports) {
      const items = SWIPEUI_PACKAGE_EQUIVALENTS[info.module];
      if (items && !info.typeOnly) add(info.line, `\`${info.module}\``, items);
    }
  }
  const alert = native.find((binding) => binding.imported === 'Alert');
  if (alert) {
    const methods = new Set([`${alert.local}.alert`, `${alert.local}.prompt`]);
    const call = parsed.calls.find((c) => methods.has(calleeName(parsed, c) ?? ''));
    if (call) add(parsed.lineOf(call), "React Native's Alert", ALERT_EQUIVALENTS);
  }
  return findings;
}

/** The smallest size a class list or a style object fixes, in points; `undefined` when it sets none. */
function fixedSize(parsed: ParsedSource, element: JsxElementInfo) {
  const sizes: number[] = [];
  const classes = attributeString(parsed, element.attributes.get('className')) ?? '';
  const pick = (axis: 'h' | 'w') => {
    let value: number | undefined;
    for (const token of classes.split(/\s+/)) {
      const match = new RegExp(`^(?:min-${axis}|${axis}|size)-(\\d+(?:\\.\\d+)?)$`).exec(token);
      if (match) value = Math.max(value ?? 0, Number(match[1]) * 4);
    }
    return value;
  };
  const style = attributeObject(parsed, element.attributes.get('style'));
  const fromStyle = (keys: readonly string[]) => {
    let value: number | undefined;
    for (const property of style?.properties ?? []) {
      if (
        parsed.ts.isPropertyAssignment(property) &&
        parsed.ts.isIdentifier(property.name) &&
        keys.includes(property.name.text) &&
        parsed.ts.isNumericLiteral(property.initializer)
      )
        value = Math.max(value ?? 0, Number(property.initializer.text));
    }
    return value;
  };
  const height = Math.max(pick('h') ?? 0, fromStyle(['height', 'minHeight']) ?? 0) || undefined;
  const width = Math.max(pick('w') ?? 0, fromStyle(['width', 'minWidth']) ?? 0) || undefined;
  if (height !== undefined) sizes.push(height);
  if (width !== undefined) sizes.push(width);
  return sizes.length > 0 ? Math.min(...sizes) : undefined;
}

/** True when the element's children include text a screen reader would read. */
function hasText(parsed: ParsedSource, children: readonly TS.JsxChild[]): boolean {
  const { ts } = parsed;
  return children.some((child) => {
    if (ts.isJsxText(child)) return child.text.trim().length > 0;
    if (ts.isJsxExpression(child)) return child.expression !== undefined; // {label}: assume text
    if (ts.isJsxElement(child)) {
      const tag = child.openingElement.tagName.getText(parsed.source);
      return /Text$/.test(tag) || hasText(parsed, child.children);
    }
    if (ts.isJsxSelfClosingElement(child))
      return /Text$/.test(child.tagName.getText(parsed.source));
    return ts.isJsxFragment(child) && hasText(parsed, child.children);
  });
}

function accessibility(parsed: ParsedSource): AppFinding[] {
  const findings: AppFinding[] = [];
  for (const element of parsed.elements) {
    if (!PRESSABLE_TAGS.has(element.tag)) continue;
    const attributes = element.attributes;
    const size = fixedSize(parsed, element);
    if (size !== undefined && size < 44 && !attributes.has('hitSlop')) {
      findings.push({
        file: parsed.file,
        line: element.line,
        rule: 'touch-target',
        group: 'accessibility',
        severity: 'violation',
        message: `${element.tag} is ${size}pt with no hitSlop; touch targets need 44pt.`,
        fix: 'Add hitSlop to reach 44pt, or use SwipeUI Icon Button or Button, which keep a 44pt target at any visible size.',
      });
    }
    const hidden =
      attributeString(parsed, attributes.get('importantForAccessibility')) ===
        'no-hide-descendants' ||
      attributes.get('accessible')?.node.initializer?.getText(parsed.source) === '{false}';
    const labelled = [
      'accessibilityLabel',
      'aria-label',
      'accessibilityLabelledBy',
      'aria-labelledby',
    ].some((name) => attributes.has(name));
    if (!hidden && !labelled && element.children && element.children.length > 0) {
      if (!hasText(parsed, element.children)) {
        findings.push({
          file: parsed.file,
          line: element.line,
          rule: 'icon-label',
          group: 'accessibility',
          severity: 'violation',
          message: `${element.tag} has no text and no accessibility label.`,
          fix: 'Add accessibilityLabel naming what it does ("Close", "Add to cart"), or use SwipeUI Icon Button, which requires one.',
        });
      }
    }
  }
  return findings;
}

/** Effect calls (`useEffect`, `React.useLayoutEffect`) and their callbacks. */
function effects(parsed: ParsedSource) {
  return parsed.calls.filter((call) =>
    /^(React\.)?use(Layout)?Effect$/.test(calleeName(parsed, call) ?? ''),
  );
}

function architecture(parsed: ParsedSource, role: FileRole, context: AppRuleContext): AppFinding[] {
  const findings: AppFinding[] = [];
  const add = (line: number, rule: string, severity: Severity, message: string, fix: string) =>
    findings.push({ file: parsed.file, line, rule, group: 'architecture', severity, message, fix });
  const deps = context.dependencies ?? {};
  const query = '@tanstack/react-query' in deps;
  const dataLayer = query
    ? 'a TanStack Query hook'
    : 'TanStack Query (or the data library the project already uses)';
  const ioImports = parsed.imports.filter(
    (info) => IO_MODULE.test(info.module) && info.bindings.some((b) => !b.typeOnly),
  );
  const networkCalls = parsed.calls.filter((call) => isNetworkCall(calleeName(parsed, call) ?? ''));
  const ioNames = new Set(
    ioImports.flatMap((info) => info.bindings.filter((b) => !b.typeOnly).map((b) => b.local)),
  );
  const isIoCall = (name: string) => isNetworkCall(name) || ioNames.has(name.split('.')[0] ?? name);

  if (VIEW_ROLES.has(role)) {
    // A provider from the data layer mounted as an element (`<RepositoryProvider>` in the root
    // layout) wires data in for the screens below; the view itself does no I/O.
    const mounted = new Set(parsed.elements.map((element) => element.tag));
    const wiresOnly = (info: (typeof ioImports)[number]) =>
      info.bindings.every((b) => b.typeOnly || (/Provider$/.test(b.local) && mounted.has(b.local)));
    for (const info of ioImports) {
      if (wiresOnly(info)) continue;
      add(
        info.line,
        'view-io',
        'violation',
        `This view imports \`${info.module}\`, so it does I/O itself.`,
        `Views render state and pass events on. Call the service from the screen's view-model hook (\`use-<screen>.ts\`) through ${dataLayer}, and give the view the result.`,
      );
    }
    const first = networkCalls[0];
    if (first) {
      add(
        parsed.lineOf(first),
        'view-io',
        'violation',
        'This view calls the network directly.',
        `Move the request into a service or repository, and load it in the view-model hook through ${dataLayer}.`,
      );
    }
  }

  if (VIEW_ROLES.has(role) || role === 'hook') {
    for (const effect of effects(parsed)) {
      const callback = effect.arguments[0];
      if (callback && containsCall(parsed, callback, isIoCall)) {
        add(
          parsed.lineOf(effect),
          'effect-fetch',
          'violation',
          'Server data is loaded inside an effect.',
          `Load it with ${dataLayer}: it caches, retries, dedupes and cancels, and the effect's race conditions go away.`,
        );
      }
    }
  }

  if (role === 'hook') {
    const rn = valueImports(parsed, 'react-native').filter((b) => RN_UI.has(b.imported));
    const ui = parsed.imports.filter(
      (info) => COMPONENT_MODULE.test(info.module) && info.bindings.some((b) => !b.typeOnly),
    );
    for (const binding of rn) {
      add(
        binding.info.line,
        'view-model-ui',
        'violation',
        `This hook imports the ${binding.imported} component.`,
        'A view-model hook returns state, derived values and handlers; the view decides what to render. Move the component to the view.',
      );
    }
    for (const info of ui) {
      add(
        info.line,
        'view-model-ui',
        'violation',
        `This hook imports \`${info.module}\`, a UI component.`,
        'A view-model hook returns state, derived values and handlers; the view decides what to render. Move the component to the view.',
      );
    }
  }

  const zustand = parsed.imports.some(
    (info) => /^zustand(\/vanilla)?$/.test(info.module) && !info.typeOnly,
  );
  const firstNetwork = networkCalls[0];
  const storeIoLine = ioImports[0]?.line ?? (firstNetwork && parsed.lineOf(firstNetwork));
  if (zustand && role !== 'service' && storeIoLine !== undefined) {
    add(
      storeIoLine,
      'store-io',
      'violation',
      'This Zustand store does I/O.',
      `A store holds client state (the session, preferences, a draft). Load server data with ${dataLayer}, and keep only ids or UI state in the store.`,
    );
  }

  if (zustand || 'zustand' in deps) {
    for (const call of parsed.calls) {
      const name = calleeName(parsed, call) ?? '';
      if (/^use[A-Z][A-Za-z0-9]*Store$/.test(name) && call.arguments.length === 0) {
        add(
          parsed.lineOf(call),
          'store-selector',
          'violation',
          `${name}() subscribes to the whole store, so every change re-renders this component.`,
          `Select what you need: \`${name}((s) => s.user)\`, or several fields with \`useShallow\`.`,
        );
      }
    }
  }

  if (role === 'screen' || role === 'route') {
    const text = parsed.source.text;
    const handled =
      /SafeAreaView|useSafeAreaInsets|useSafeAreaFrame|SafeAreaInsetsContext|contentInsetAdjustmentBehavior|automaticallyAdjustContentInsets|\binsets\b|headerShown|Stack\.Screen|Tabs\.Screen|NativeTabs|Header(Search|LargeTitle|Collapsing)|ScreenFrame/.test(
        text,
      );
    const hostRoot = parsed.elements.find((element) =>
      /^(View|ScrollView|FlatList|SectionList|KeyboardAvoidingView)$/.test(element.tag),
    );
    if (!handled && hostRoot) {
      add(
        hostRoot.line,
        'safe-area',
        'check',
        'No safe-area handling found in this screen.',
        'If no navigator header or tab bar pads it, pad the screen root once (`useSafeAreaInsets`, or `contentInsetAdjustmentBehavior="automatic"` on its scroll view). Components inside never add their own.',
      );
    }
  }
  return findings;
}

/** Runs every app rule that applies to `role`. SwipeUI's own files and tests are never audited. */
export function auditAppSource(
  parsed: ParsedSource,
  role: FileRole,
  context: AppRuleContext = {},
): AppFinding[] {
  if (role === 'swipeui' || role === 'test') return [];
  const jsx = parsed.file.endsWith('x');
  return [
    // A hook's UI imports are reported once, by view-model-ui.
    ...swipeuiFirst(parsed, context, role !== 'hook'),
    ...(jsx ? accessibility(parsed) : []),
    ...architecture(parsed, role, context),
  ].sort((a, b) => a.line - b.line || a.rule.localeCompare(b.rule));
}
