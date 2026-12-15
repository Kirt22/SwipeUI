import { describe, expect, it } from 'vitest';
import {
  alphaOf,
  composite,
  contrast,
  ensureContrast,
  formatOklch,
  formatRgb,
  fromOklab,
  luminance,
  mix,
  parseHex,
  toHex,
  toOklab,
  withAlpha,
} from './color.ts';

describe('hex', () => {
  it('reads and writes #rrggbb, lowercase out', () => {
    expect(parseHex('#FF8000')).toEqual([1, 128 / 255, 0]);
    expect(toHex(parseHex('#9CCBFF'))).toBe('#9ccbff');
    expect(toHex([1.2, -0.1, 0.5])).toBe('#ff0080');
  });

  it('reads and writes alpha', () => {
    expect(alphaOf('#000000cc')).toBeCloseTo(0.8, 2);
    expect(alphaOf('#000000')).toBe(1);
    expect(withAlpha('#050B16', 0.8)).toBe('#050b16cc');
  });

  it('refuses anything else', () => {
    expect(() => parseHex('050B16')).toThrow(/#rrggbb/);
    expect(() => parseHex('#05B')).toThrow(/#rrggbb/);
    expect(() => alphaOf('red')).toThrow(/#rrggbb/);
  });

  it('formats rgb() and oklch()', () => {
    expect(formatRgb('#050B16')).toBe('rgb(5 11 22)');
    expect(formatOklch('#ffffff')).toBe('oklch(100.0% 0.000 0.0)');
    expect(formatOklch('#ff0000')).toBe('oklch(62.8% 0.258 29.2)');
  });
});

describe('WCAG contrast', () => {
  it('matches the reference values', () => {
    expect(luminance('#ffffff')).toBeCloseTo(1, 6);
    expect(luminance('#000000')).toBe(0);
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 6);
    expect(contrast('#ffffff', '#000000')).toBeCloseTo(21, 6);
    expect(contrast('#777777', '#777777')).toBe(1);
    // #767676 is the well-known lightest grey that passes 4.5:1 on white.
    expect(contrast('#767676', '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(contrast('#777777', '#ffffff')).toBeLessThan(4.5);
  });

  it('composites translucent colours before measuring', () => {
    expect(composite('#00000080', '#ffffff')).toBe('#7f7f7f');
    expect(composite('#ff0000', '#0000ff')).toBe('#ff0000');
    expect(composite('#ff000000', '#0000ff')).toBe('#0000ff');
  });
});

describe('OKLab', () => {
  it('matches the reference values', () => {
    const [l, a, b] = toOklab('#ff0000');
    expect(l).toBeCloseTo(0.62796, 4);
    expect(a).toBeCloseTo(0.22486, 4);
    expect(b).toBeCloseTo(0.12585, 4);
    expect(toOklab('#ffffff')[0]).toBeCloseTo(1, 5);
    expect(toOklab('#000000')).toEqual([0, 0, 0]);
  });

  it('round-trips sRGB colours', () => {
    for (const hex of ['#050b16', '#9ccbff', '#d76a26', '#fff4e5', '#808080', '#66ff00'])
      expect(fromOklab(toOklab(hex))).toBe(hex);
  });

  it('mixes from one colour to the other', () => {
    expect(mix('#174C91', '#FFA05C', 0)).toBe('#174c91');
    expect(mix('#174C91', '#FFA05C', 1)).toBe('#ffa05c');
    // Halfway in OKLab is halfway in lightness, not in sRGB.
    const [half] = toOklab(mix('#000000', '#ffffff', 0.5));
    expect(half).toBeCloseTo(0.5, 2);
  });
});

describe('ensureContrast', () => {
  it('keeps a colour that already reads', () => {
    expect(ensureContrast('#9ccbff', ['#050b16'], 4.5)).toBe('#9ccbff');
  });

  it('lightens on dark backgrounds and darkens on light ones, keeping the hue', () => {
    const lighter = ensureContrast('#174c91', ['#050b16', '#0b2042'], 4.5);
    expect(contrast(lighter, '#050b16')).toBeGreaterThanOrEqual(4.5);
    expect(contrast(lighter, '#0b2042')).toBeGreaterThanOrEqual(4.5);
    expect(toOklab(lighter)[0]).toBeGreaterThan(toOklab('#174c91')[0]);
    const darker = ensureContrast('#ffa05c', ['#ffffff'], 4.5);
    expect(contrast(darker, '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(toOklab(darker)[0]).toBeLessThan(toOklab('#ffa05c')[0]);
    const [, a, b] = toOklab(darker);
    expect(Math.atan2(b, a)).toBeCloseTo(
      Math.atan2(toOklab('#ffa05c')[2], toOklab('#ffa05c')[1]),
      1,
    );
  });

  it('falls back to black or white when nothing else reads', () => {
    expect(ensureContrast('#777777', ['#000000', '#ffffff'], 21)).toMatch(/^#(?:000000|ffffff)$/);
  });
});
