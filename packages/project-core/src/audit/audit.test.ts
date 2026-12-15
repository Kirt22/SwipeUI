import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { isListed } from '@repo/registry-core';
import { describe, expect, it } from 'vitest';
import {
  SWIPEUI_EQUIVALENTS,
  SWIPEUI_PACKAGE_EQUIVALENTS,
  auditProjectFile,
  classifyFile,
} from './index.ts';
import type { ProjectAuditContext } from './index.ts';
import { RADIUS_SCALE, auditTokens } from './token-rules.ts';

const rules = (file: string, content: string, context: ProjectAuditContext = {}) =>
  auditProjectFile(ts, file, content, context).findings.map((finding) => finding.rule);

describe('classifyFile', () => {
  it('reads roles from paths', () => {
    expect(classifyFile('src/app/_layout.tsx')).toBe('layout');
    expect(classifyFile('app/(tabs)/profile.tsx')).toBe('route');
    expect(classifyFile('src/features/profile/screens/profile-screen.tsx')).toBe('screen');
    expect(classifyFile('src/features/profile/hooks/use-profile-screen.ts')).toBe('hook');
    expect(classifyFile('src/features/session/session.store.ts')).toBe('store');
    expect(classifyFile('src/features/profile/services/profile.service.ts')).toBe('service');
    expect(classifyFile('src/shared/api/repositories.tsx')).toBe('service');
    expect(classifyFile('src/features/profile/components/avatar-row.tsx')).toBe('component');
    expect(classifyFile('src/shared/lib/format.ts')).toBe('module');
    expect(classifyFile('components/swipeui/ui/button.tsx')).toBe('swipeui');
    expect(classifyFile('src/components/swipeui/settings/settings-grouped.tsx')).toBe('swipeui');
    expect(classifyFile('src/features/profile/profile-screen.test.tsx')).toBe('test');
    // Only the root routes folder holds routes.
    expect(classifyFile('src/features/app/home.tsx')).toBe('component');
  });
});

describe('swipeui-first', () => {
  it('flags React Native primitives and packages that have a SwipeUI item', () => {
    const content = `
      import { Switch, TextInput, View } from 'react-native';
      import BottomSheet from '@gorhom/bottom-sheet';
      export function Row() { return <View />; }
    `;
    expect(rules('src/features/x/row.tsx', content)).toEqual([
      'swipeui-first',
      'swipeui-first',
      'swipeui-first',
    ]);
  });

  it('says when the SwipeUI item is already installed', () => {
    const [finding] = auditProjectFile(
      ts,
      'src/features/x/row.tsx',
      `import { Switch } from 'react-native';`,
      { installed: new Set(['switch']) },
    ).findings;
    expect(finding?.message).toContain('switch (installed)');
    expect(finding?.fix).toContain('Use the installed SwipeUI switch');
    const [fresh] = auditProjectFile(
      ts,
      'src/features/x/row.tsx',
      `import { Switch } from 'react-native';`,
    ).findings;
    expect(fresh?.fix).toContain('npx @swipeui/cli add switch');
  });

  it('flags Alert.alert but not other Alert use or type imports', () => {
    expect(
      rules(
        'src/features/x/row.tsx',
        `import { Alert } from 'react-native'; Alert.alert('Delete?');`,
      ),
    ).toEqual(['swipeui-first']);
    expect(
      rules(
        'src/features/x/row.tsx',
        `import { Alert as A } from 'react-native'; A.prompt('Name');`,
      ),
    ).toEqual(['swipeui-first']);
    expect(
      rules('src/features/x/row.tsx', `import type { TextInputProps } from 'react-native';`),
    ).toEqual([]);
  });

  it("never audits SwipeUI's installed source or tests", () => {
    const content = `import { Pressable, Text } from 'react-native';`;
    expect(rules('components/swipeui/ui/button.tsx', content)).toEqual([]);
    expect(rules('src/features/x/row.test.tsx', content)).toEqual([]);
  });

  // Every item's metadata lives in the private repository; the public one carries only the free
  // source, so this check runs there.
  const registryRoot = fileURLToPath(new URL('../../../../registry', import.meta.url));
  it.skipIf(!existsSync(path.join(registryRoot, 'pro')))(
    'names only items that exist in the registry',
    () => {
      const root = registryRoot;
      const names = new Set<string>();
      for (const tier of ['free', 'pro']) {
        for (const family of readdirSync(path.join(root, tier))) {
          for (const item of readdirSync(path.join(root, tier, family))) {
            if (existsSync(path.join(root, tier, family, item, 'item.json'))) names.add(item);
          }
        }
      }
      const mapped = [
        ...Object.values(SWIPEUI_EQUIVALENTS).flat(),
        ...Object.values(SWIPEUI_PACKAGE_EQUIVALENTS).flat(),
        'dialog',
        'toast',
      ];
      for (const item of mapped) {
        expect(names, item).toContain(item);
        // Agents are only ever pointed at items people can browse.
        expect(isListed(item), `${item} is unlisted`).toBe(true);
      }
    },
  );
});

describe('accessibility', () => {
  it('flags small pressables without hitSlop', () => {
    const small = `<Pressable className="size-8 items-center" onPress={go}><Icon /></Pressable>;`;
    expect(rules('src/x/row.tsx', small)).toContain('touch-target');
    const styled = `<TouchableOpacity style={{ height: 30, width: 120 }} onPress={go}><Text>Go</Text></TouchableOpacity>;`;
    expect(rules('src/x/row.tsx', styled)).toContain('touch-target');
    const slop = `<Pressable className="size-8" hitSlop={6} accessibilityLabel="Close" onPress={go}><Icon /></Pressable>;`;
    expect(rules('src/x/row.tsx', slop)).not.toContain('touch-target');
    const large = `<Pressable className="h-12 px-4" onPress={go}><Text>Continue</Text></Pressable>;`;
    expect(rules('src/x/row.tsx', large)).not.toContain('touch-target');
  });

  it('flags icon-only pressables without a label', () => {
    expect(rules('src/x/row.tsx', `<Pressable onPress={go}><CloseIcon /></Pressable>;`)).toContain(
      'icon-label',
    );
    for (const ok of [
      `<Pressable onPress={go} accessibilityLabel="Close"><CloseIcon /></Pressable>;`,
      `<Pressable onPress={go}><Text>Close</Text></Pressable>;`,
      `<Pressable onPress={go}>Close</Pressable>;`,
      `<Pressable onPress={go}>{label}</Pressable>;`,
      `<Pressable onPress={go}><View><ThemedText>Close</ThemedText></View></Pressable>;`,
      `<Pressable onPress={close} accessible={false}><Backdrop /></Pressable>;`,
      `<Pressable onPress={close} />;`,
    ])
      expect(rules('src/x/row.tsx', ok), ok).not.toContain('icon-label');
  });
});

describe('architecture', () => {
  it('keeps I/O out of views', () => {
    expect(
      rules(
        'src/features/profile/screens/profile-screen.tsx',
        `import { getProfile } from '../services/profile.service';\nexport function ProfileScreen() { return null; }`,
      ),
    ).toEqual(['view-io']);
    expect(
      rules(
        'app/profile.tsx',
        `export default function Profile() { const load = () => fetch('/me'); return null; }`,
      ),
    ).toEqual(['view-io']);
    expect(rules('src/x/row.tsx', `import axios from 'axios';`)).toEqual(['view-io']);
    // The root layout mounts the data layer's provider: wiring, not I/O (the architecture skill's example).
    expect(
      rules(
        'src/app/_layout.tsx',
        `import { RepositoryProvider } from '@/shared/api/repositories';\nexport default function Root() { return <RepositoryProvider>{null}</RepositoryProvider>; }`,
      ),
    ).toEqual([]);
    // A layout that also takes a service function still does I/O itself.
    expect(
      rules(
        'src/app/_layout.tsx',
        `import { RepositoryProvider, loadSession } from '@/shared/api/repositories';\nexport default function Root() { loadSession(); return <RepositoryProvider>{null}</RepositoryProvider>; }`,
      ),
    ).toEqual(['view-io']);
    // Types from a service are fine in a view, and services may fetch.
    expect(
      rules('src/x/row.tsx', `import type { Profile } from '../services/profile.service';`),
    ).toEqual([]);
    expect(
      rules(
        'src/features/profile/services/profile.service.ts',
        `export const get = () => fetch('/me');`,
      ),
    ).toEqual([]);
  });

  it('flags server data loaded in effects, in views and view-models', () => {
    const hook = `
      import { useEffect, useState } from 'react';
      export function useProfileScreen() {
        const [p, setP] = useState();
        useEffect(() => { fetch('/me').then((r) => r.json()).then(setP); }, []);
        return p;
      }`;
    expect(rules('src/features/profile/hooks/use-profile-screen.ts', hook)).toEqual([
      'effect-fetch',
    ]);
    const viaService = `
      import { getProfile } from '../services/profile.service';
      export function useProfileScreen() { React.useEffect(() => { void getProfile(); }, []); }`;
    expect(rules('src/features/profile/hooks/use-profile-screen.ts', viaService)).toEqual([
      'effect-fetch',
    ]);
    const local = `export function useTimer() { useEffect(() => { const id = setInterval(tick, 1000); return () => clearInterval(id); }, []); }`;
    expect(rules('src/features/x/hooks/use-timer.ts', local)).toEqual([]);
  });

  it('words the fix for the data library the project has', () => {
    const content = `export function useX() { useEffect(() => { void fetch('/x'); }, []); }`;
    const [withQuery] = auditProjectFile(ts, 'src/f/hooks/use-x.ts', content, {
      dependencies: { '@tanstack/react-query': '^5.0.0' },
    }).findings;
    expect(withQuery?.fix).toContain('a TanStack Query hook');
    const [without] = auditProjectFile(ts, 'src/f/hooks/use-x.ts', content).findings;
    expect(without?.fix).toContain('the data library the project already uses');
  });

  it('keeps UI out of view-model hooks', () => {
    expect(
      rules(
        'src/features/x/hooks/use-x-screen.ts',
        `import { View, Platform } from 'react-native';\nimport { Button } from '@/components/swipeui/ui/button';\nimport { cn } from '@/components/swipeui/lib/cn';`,
      ),
    ).toEqual(['view-model-ui', 'view-model-ui']);
    expect(
      rules(
        'src/features/x/hooks/use-x-screen.ts',
        `import { AppState, Platform } from 'react-native';\nimport type { ViewStyle } from 'react-native';`,
      ),
    ).toEqual([]);
  });

  it('keeps server data out of Zustand stores', () => {
    const store = `
      import { create } from 'zustand';
      export const useSessionStore = create((set) => ({
        user: null,
        load: async () => set({ user: await (await fetch('/me')).json() }),
      }));`;
    expect(rules('src/features/session/session.store.ts', store)).toEqual(['store-io']);
    const clean = `import { create } from 'zustand';\nexport const useSessionStore = create((set) => ({ user: null, signOut: () => set({ user: null }) }));`;
    expect(rules('src/features/session/session.store.ts', clean)).toEqual([]);
  });

  it('asks for a selector on Zustand hooks', () => {
    const content = `
      import { useSessionStore } from '../session.store';
      export function Name() {
        const all = useSessionStore();
        const user = useSessionStore((s) => s.user);
        return null;
      }`;
    expect(rules('src/x/name.tsx', content, { dependencies: { zustand: '^5.1.0' } })).toEqual([
      'store-selector',
    ]);
    expect(rules('src/x/name.tsx', content)).toEqual([]);
  });

  it('asks to check safe areas on screens that handle none', () => {
    const bare = `export default function Home() { return <ScrollView><Text>Hi</Text></ScrollView>; }`;
    const findings = auditProjectFile(ts, 'app/index.tsx', bare).findings;
    expect(findings.map((f) => [f.rule, f.severity])).toContainEqual(['safe-area', 'check']);
    for (const ok of [
      `export default function Home() { return <ScrollView contentInsetAdjustmentBehavior="automatic" />; }`,
      `export default function Home() { const insets = useSafeAreaInsets(); return <View style={{ paddingTop: insets.top }} />; }`,
      `export default function Home() { return <HomeScreen />; }`,
    ])
      expect(rules('app/index.tsx', ok), ok).not.toContain('safe-area');
    expect(rules('src/x/card.tsx', bare)).not.toContain('safe-area');
  });
});

describe('design rules in a buyer project', () => {
  it("use the project's scale and only run when the project has SwipeUI's tokens", () => {
    const content = `<View className="rounded-xl p-4"><Text className="bg-[#fff]" /></View>;`;
    expect(rules('src/x/card.tsx', content)).toEqual([]);
    const audit = auditProjectFile(ts, 'src/x/card.tsx', content, {
      tokens: { radiusRoles: new Set(['full', 'none', 'card']) },
    });
    expect(audit.findings.map((f) => [f.rule, f.severity])).toEqual([
      ['radius-scale', 'check'],
      ['raw-color', 'violation'],
    ]);
  });

  it('keeps the default scale for the repository audit', () => {
    expect(auditTokens(ts, 'x.tsx', `<View className="rounded-card" />;`)).toEqual([]);
    expect(RADIUS_SCALE.has('demo-action')).toBe(true);
  });

  it('runs the motion rules only when asked', () => {
    const content = `withSpring(1, { damping: 12 });`;
    expect(rules('src/x/hooks/use-x.ts', content)).toEqual([]);
    expect(rules('src/x/hooks/use-x.ts', content, { motion: true })).toEqual(['motion-role']);
  });

  it('runs the layout rules only when asked, as checks, and reports a repeated one once', () => {
    const content = [
      "import { Text, View, useWindowDimensions } from 'react-native';",
      'export function Total() {',
      '  const row = 44 * useWindowDimensions().fontScale;',
      '  return (',
      '    <View className="h-11" style={{ minWidth: row }}>',
      '      <Text>Total due today</Text>',
      '      <Text numberOfLines={1}>Tax</Text>',
      '    </View>',
      '  );',
      '}',
    ].join('\n');
    const design = (context: ProjectAuditContext) =>
      auditProjectFile(ts, 'src/x/components/total.tsx', content, context).findings.filter(
        (finding) => finding.group === 'design',
      );
    expect(design({})).toEqual([]);
    const findings = design({ layout: true });
    expect(findings.map((f) => [f.rule, f.severity, f.line])).toEqual([
      ['font-scale', 'check', 3],
      ['fixed-text-box', 'check', 6],
      ['text-cap', 'check', 6],
    ]);
    const cap = findings.find((f) => f.rule === 'text-cap');
    expect(cap?.message).toMatch(/without the text limit.* 1 more in this file\.$/);
    expect(cap?.fix).toMatch(/maxFontSizeMultiplier/);
    expect(findings.find((f) => f.rule === 'font-scale')?.fix).toMatch(/textScale\(\)/);
    expect(findings.find((f) => f.rule === 'fixed-text-box')?.fix).toMatch(/numberOfLines/);
  });

  it("leaves the project's own text component alone", () => {
    const content = [
      "import { View } from 'react-native';",
      "import { Text } from '@/components/swipeui/ui/text';",
      'export const Title = () => (',
      '  <View className="min-h-11"><Text>Total due today</Text></View>',
      ');',
    ].join('\n');
    expect(rules('src/x/components/title.tsx', content, { layout: true })).toEqual([]);
  });
});
