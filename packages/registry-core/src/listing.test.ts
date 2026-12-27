import { describe, expect, it } from 'vitest';
import { UNLISTED_ITEMS, isListed } from './listing.ts';

describe('listing', () => {
  it('hides unlisted items by name or entry', () => {
    expect(isListed('ticket-card')).toBe(false);
    expect(isListed('toast-stack')).toBe(false);
    expect(isListed('toast')).toBe(true);
    expect(isListed('image-compare')).toBe(false);
    expect(isListed({ name: 'image-compare' })).toBe(false);
    expect(isListed({ name: 'profile-card' })).toBe(false);
  });
  it('keeps the rebuilt cards and button lineup listed', () => {
    for (const name of [
      'expandable-card',
      'metric-card',
      'flip-card',
      'card-stack',
      'button',
      'like-button',
      'shine-button',
      'theme-switch',
    ])
      expect(isListed(name)).toBe(true);
  });
  it('unlists the selected items while preserving their explicit lookup names', () => {
    for (const name of [
      'card',
      'reactions',
      'swipe-actions',
      'pressable',
      'glass-surface',
      'spotlight-tour',
    ]) {
      expect(isListed(name)).toBe(false);
      expect(isListed({ name })).toBe(false);
    }
    expect(UNLISTED_ITEMS.size).toBe(49);
  });
  it('keeps kit libraries out of browsing; buyers get them through their screens', () => {
    expect(isListed('screen-core')).toBe(false);
    expect(isListed('settings-core')).toBe(false);
    expect(isListed('chat-core')).toBe(false);
    expect(isListed('shop-core')).toBe(false);
    expect(isListed('water-core')).toBe(false);
    for (const name of ['settings-grouped', 'shop-home', 'water-today'])
      expect(isListed(name)).toBe(true);
  });
  it('unlists the Glass component group but keeps the shared surface installable', () => {
    for (const name of [
      'glass-button',
      'glass-card',
      'glass-cta',
      'glass-icon-button',
      'glass-menu',
      'glass-search-bar',
      'glass-segmented',
      'glass-toolbar',
      'glass-surface',
    ])
      expect(isListed(name)).toBe(false);
    for (const name of ['header-search', 'bottom-accessory', 'tab-bar-glass-action'])
      expect(isListed(name)).toBe(true);
  });
  it('unlists the seven retired tab bars and keeps the native-first navigation group listed', () => {
    for (const name of [
      'tab-bar-liquid-lens',
      'tab-bar-glass',
      'tab-bar-dock',
      'tab-bar-floating-pill',
      'tab-bar-sliding-indicator',
      'tab-bar-center-action',
      'tab-bar-minimize-on-scroll',
    ])
      expect(isListed(name)).toBe(false);
    for (const name of [
      'native-tabs-preset',
      'native-tabs-action',
      'tab-bar-glass-action',
      'tab-bar-notch',
      'tab-bar-action-morph',
      'tab-bar-basic',
      'top-tabs',
      'bottom-accessory',
    ])
      expect(isListed(name)).toBe(true);
  });
  it('lists only kebab-case item names', () => {
    for (const name of UNLISTED_ITEMS) expect(name).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  });
});
