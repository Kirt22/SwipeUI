import { describe, expect, it } from 'vitest';
import { catalogue } from '../test/fixtures.ts';
import { filterCatalogue } from './catalogue.ts';

describe('filterCatalogue', () => {
  it('leaves unlisted items out of list while the catalogue still carries them', () => {
    const [first] = catalogue.items;
    if (!first) throw new Error('fixture catalogue is empty');
    const withUnlisted = {
      ...catalogue,
      items: [
        ...catalogue.items,
        ...['ticket-card', 'card', 'reactions', 'swipe-actions'].map((name) => ({
          ...first,
          name,
          family: name.includes('card') ? 'card' : 'ui',
        })),
      ],
    };
    const names = filterCatalogue(withUnlisted, {}).map((item) => item.name);
    for (const name of ['ticket-card', 'card', 'reactions', 'swipe-actions'])
      expect(names).not.toContain(name);
    expect(names).toContain(first.name);
  });
});
