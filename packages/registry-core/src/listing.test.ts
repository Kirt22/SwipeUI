import { describe, expect, it } from 'vitest';
import { HELD_ITEMS, UNLISTED_ITEMS, isHeld, isListed, isListedInRegistry } from './listing.ts';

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
    expect(UNLISTED_ITEMS.size).toBe(48);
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
  it('unlists the six retired tab bars and keeps the native-first navigation group listed', () => {
    for (const name of [
      'tab-bar-liquid-lens',
      'tab-bar-glass',
      'tab-bar-dock',
      'tab-bar-sliding-indicator',
      'tab-bar-center-action',
      'tab-bar-minimize-on-scroll',
    ])
      expect(isListed(name)).toBe(false);
    for (const name of [
      'native-tabs-preset',
      'native-tabs-action',
      'tab-bar-glass-action',
      'tab-bar-floating-pill',
      'tab-bar-notch',
      'tab-bar-action-morph',
      'tab-bar-basic',
      'top-tabs',
      'bottom-accessory',
    ])
      expect(isListed(name)).toBe(true);
  });
  it('lists the Icon effects, the free item and one Pro item for each icon', () => {
    for (const name of [
      'icon-effect',
      'like-effects',
      'star-effects',
      'bookmark-effects',
      'thumb-effects',
      'upvote-effects',
      'repost-effects',
      'send-effects',
      'download-effects',
      'bag-effects',
      'bin-effects',
      'lock-effects',
      'eye-effects',
      'streak-effects',
      'gift-effects',
      'bell-effects',
      'comment-effects',
      'follow-effects',
      'place-effects',
      'mic-effects',
      'camera-effects',
      'check-effects',
      'dark-mode-effects',
      'speaker-effects',
      'play-effects',
      'copy-effects',
      'calendar-effects',
    ])
      expect(isListed(name)).toBe(true);
  });
  it('lists the Island group: the free item, the thirteen Pro ones and both libraries', () => {
    for (const name of [
      'island-progress',
      'island-toast',
      'island-refresh',
      'island-tuck',
      'island-timer',
      'island-player',
      'island-avatar',
      'island-actions',
      'island-record',
      'island-confirm',
      'island-tracker',
      'island-bag',
      'island-assistant',
      'island-search',
      'island-core',
      'island-fluid',
    ])
      expect(isListed(name)).toBe(true);
  });
  it('lists Pixel wave, the first effect between two tabs', () => {
    expect(isListed('pixel-wave')).toBe(true);
  });
  it('lists the two holidays’ transitions', () => {
    for (const name of ['season-transition', 'new-year-transition'])
      expect(isListed(name)).toBe(true);
  });
  it('lists only kebab-case item names', () => {
    for (const name of UNLISTED_ITEMS) expect(name).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  });
});

describe('held items', () => {
  it('are unlisted as well: what is not published is never shown', () => {
    for (const name of HELD_ITEMS) {
      expect(UNLISTED_ITEMS.has(name), name).toBe(true);
      expect(isListed(name), name).toBe(false);
    }
  });
  it('are only what is not released, so a kit library stays installable', () => {
    // The whole list, name by name, is in scripts/registry-build/held.test.ts.
    for (const name of [
      'new-year-transition',
      'pixel-wave',
      'island-core',
      'shop-core',
      'glass-surface',
      'button',
    ])
      expect(isHeld(name)).toBe(false);
  });
  it('are listed for a tool that finds them in a registry: they have been released since', () => {
    // A made-up item, held for this test alone: the list itself may be empty.
    const lists = [HELD_ITEMS, UNLISTED_ITEMS] as Set<string>[];
    for (const list of lists) list.add('made-up-item');
    try {
      expect(isHeld('made-up-item')).toBe(true);
      expect(isListed('made-up-item')).toBe(false);
      for (const name of HELD_ITEMS) expect(isListedInRegistry(name), name).toBe(true);
    } finally {
      for (const list of lists) list.delete('made-up-item');
    }
    expect(isListedInRegistry({ name: 'button' })).toBe(true);
    for (const name of ['shop-core', 'ticket-card', 'theme-default'])
      expect(isListedInRegistry({ name }), name).toBe(false);
  });
});
