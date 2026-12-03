import { describe, expect, it } from 'vitest';
import { dependencyName, findSpecifiers, packageName, rewriteSpecifiers } from './imports.ts';

describe('imports', () => {
  it('finds and rewrites specifiers, keeping quotes', () => {
    const source = `import { cn } from '@/components/swipeui/lib/cn';\nimport "./x";\nrequire('expo-haptics');\n`;
    expect(findSpecifiers(source)).toEqual(['@/components/swipeui/lib/cn', './x', 'expo-haptics']);
    expect(rewriteSpecifiers(source, (s) => s.replace('@/', '~/'))).toContain(
      `from '~/components/swipeui/lib/cn'`,
    );
  });

  it('reads package names from specifiers and dependency specs', () => {
    expect(packageName('@scope/pkg/sub')).toBe('@scope/pkg');
    expect(packageName('react-native-reanimated/lib')).toBe('react-native-reanimated');
    expect(dependencyName('@scope/pkg@^1.0.0')).toBe('@scope/pkg');
    expect(dependencyName('clsx')).toBe('clsx');
  });
});
