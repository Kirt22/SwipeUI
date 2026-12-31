import { describe, expect, it } from 'vitest';
import { isReleaseBuild } from './release.ts';

describe('isReleaseBuild', () => {
  it('is on for 1 only, and off when nothing is set', () => {
    expect(isReleaseBuild({ SWIPEUI_RELEASE: '1' })).toBe(true);
    expect(isReleaseBuild({})).toBe(false);
    expect(isReleaseBuild({ SWIPEUI_RELEASE: '' })).toBe(false);
  });
  it('refuses any other value, so a mistyped one never publishes what is held', () => {
    for (const value of ['true', 'yes', '0', ' 1'])
      expect(() => isReleaseBuild({ SWIPEUI_RELEASE: value })).toThrow('SWIPEUI_RELEASE');
  });
});
