import { describe, expect, it } from 'vitest';
import { catalogueSchema } from './catalogue.ts';

describe('catalogueSchema', () => {
  const item = {
    name: 'tab-bar-floating-pill',
    title: 'Floating pill tab bar',
    description: 'A floating tab bar.',
    family: 'tab-bar',
    tier: 'pro',
    version: '1.0.0',
    releasedAt: '2026-12-14',
    platforms: ['ios', 'android'],
    docs: 'https://example.com/blocks/tab-bar/tab-bar-floating-pill',
  };

  it('accepts the documented shape', () => {
    expect(
      catalogueSchema.parse({ generatedAt: '2026-12-14T10:00:00Z', items: [item] }).items,
    ).toHaveLength(1);
  });

  it('never carries source', () => {
    const withSource = { ...item, files: [{ content: 'secret' }] };
    expect(
      catalogueSchema.safeParse({ generatedAt: '2026-12-14T10:00:00Z', items: [withSource] })
        .success,
    ).toBe(false);
  });
});
