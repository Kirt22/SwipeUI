import { describe, expect, it } from 'vitest';
import { clipName, mediaUrls } from './media.ts';

describe('clipName', () => {
  it('leaves the default variant out', () => {
    expect(clipName('tab-bar-basic', 'default', 'light')).toBe('tab-bar-basic-light');
    expect(clipName('sheet', undefined, 'dark')).toBe('sheet-dark');
    expect(clipName('tab-bar-glass', 'blur', 'dark')).toBe('tab-bar-glass-blur-dark');
  });
});

describe('mediaUrls', () => {
  it('finds every variant and theme next to meta.video', () => {
    const meta = {
      video: 'https://media.example.com/media/tab-bar-glass/tab-bar-glass-glass-dark-16x9.mp4',
    };
    expect(mediaUrls(meta, 'tab-bar-glass', 'opaque', 'light')).toEqual({
      video: 'https://media.example.com/media/tab-bar-glass/tab-bar-glass-opaque-light-16x9.mp4',
      poster: 'https://media.example.com/media/tab-bar-glass/tab-bar-glass-opaque-light-poster.jpg',
    });
  });

  it('is undefined before an item is recorded', () => {
    expect(mediaUrls({}, 'sheet', 'native', 'dark')).toBeUndefined();
  });
});
