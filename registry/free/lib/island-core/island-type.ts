// swipeui:island-core@1.0.0
/**
 * Words beside the island. There is room for 40 points or so, and a time or a percentage must never be
 * cut there: the size gives way first, and a word that doesn't fit at any size is left out. That has to
 * be known before anything is drawn, so it goes by the letters.
 */

/** The type sizes that may stand beside the island, largest first. */
export const ISLAND_TYPE = { subheadline: 15, footnote: 13, 'caption-1': 12, 'caption-2': 11 };
export type IslandType = keyof typeof ISLAND_TYPE;

/** Their classes. Whole names, so that Tailwind finds each of them. */
export const ISLAND_TYPE_CLASS: Record<IslandType, string> = {
  subheadline: 'text-subheadline',
  footnote: 'text-footnote',
  'caption-1': 'text-caption-1',
  'caption-2': 'text-caption-2',
};

/**
 * How wide letters are in Apple's semibold system font at 11 points, as a multiple of that size. Each
 * row goes by its widest letter, so a word is never wider than we say. Figures are as wide as
 * `tabular-nums` sets them.
 */
const WIDTHS = new Map(
  (
    [
      [0.27, ' '],
      [0.32, 'ijlıI|Ιיון'],
      [0.35, ".,:;'’′·/!łι"],
      [0.43, 'frt()'],
      [0.5, '-*°гנזג'],
      [0.6, 'aceksvxyz″'],
      [0.625, 'hnouEFJL?"–Γ'],
      [0.667, '0123456789'],
      [0.72, 'ABKPRSTVXYZßцдאדהחטםמסףפק'],
      [0.74, '$£€¥+#×&'],
      [0.77, 'CDGNU'],
      [0.84, 'wфмыωπψφשתДЦ'],
      [0.93, 'mMжшщюæ@…—МФΜΦΨ'],
      [1.02, 'W%œÆ'],
      [1.05, 'ШЩЖЮЫ'],
    ] as const
  ).flatMap(([wide, letters]) => Array.from(letters, (letter) => [letter, wide] as const)),
);
/** The letters of every other row: small ones, capitals, whole squares, and emoji and other signs. */
const OTHERS = { small: 0.65, capital: 0.8, square: 1, sign: 1.28 } as const;
/** Larger type is set tighter: a letter loses this much with each point over 11. A square doesn't. */
const TIGHTER = 0.0055;

/** Accents and vowel signs of their own, and marks that only join or turn what is beside them. */
const NO_WIDTH =
  /[\u0300-\u036f]|[\u0591-\u05c7]|[\u064b-\u065f]|\u200b|\u200c|\u200d|\u200e|\u200f|\ufe0f/;

function widthOf(letter: string, tighter: number): number {
  const code = letter.codePointAt(0) ?? 0;
  if (code >= 0x1f000 || (code >= 0x2190 && code < 0x2e80)) return OTHERS.sign;
  if (code >= 0x2e80) return OTHERS.square;
  // An accent sits on its letter and makes it no wider.
  const plain = letter.normalize('NFD').charAt(0);
  const other = plain === plain.toLowerCase() ? OTHERS.small : OTHERS.capital;
  return (WIDTHS.get(plain) ?? other) - tighter;
}

/**
 * How wide a word is in the semibold system font, as a multiple of its size, and never less than it is.
 * Small type is set a little wider: without a `size` in points this is the word at 11, the widest.
 */
export function islandEms(word: string, size = 11): number {
  const tighter = TIGHTER * Math.max(size - 11, 0);
  let wide = 0;
  for (const letter of word) if (!NO_WIDTH.test(letter)) wide += widthOf(letter, tighter);
  return wide;
}

/**
 * The largest type every one of these words has room for, at this text scale: pass
 * `textScale(fontScale)`. Give it the longest words that will come, so the size stays the same while
 * they change. `null` when one of them doesn't fit at all: leave it out rather than cut it.
 */
export function islandType(
  words: readonly string[],
  room: number,
  scale: number,
): IslandType | null {
  for (const [type, points] of Object.entries(ISLAND_TYPE) as [IslandType, number][]) {
    const size = points * scale;
    if (words.every((word) => islandEms(word, size) * size <= room)) return type;
  }
  return null;
}
