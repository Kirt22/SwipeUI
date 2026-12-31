// swipeui:island-core@1.0.0
/** One digit, sign or word, and the changes it came and goes with. */
export type DigitGlyph = { id: string; text: string; born: number; died?: number };
/** The glyphs of one number. Each slot holds the one that shows, after one that is leaving. */
export type DigitRow = { id: string; died?: number; slots: readonly (readonly DigitGlyph[])[] };
export type DigitState = {
  text: string;
  /** How often it has changed. */
  turn: number;
  rows: readonly DigitRow[];
};

/** Joined scripts and words change as a whole: only these can be taken apart. */
const PARTS = /^[\d\s.,:/%+\-\p{Sc}]+$/u;

const split = (text: string) => (PARTS.test(text) ? [...text] : [text]);
const shown = (row: DigitRow) => row.slots.map((slot) => slot.at(-1)?.text ?? '');

/**
 * What to draw when a number changes. The same number of digits changes digit by digit; anything else,
 * such as 9 to 10 or a word, as a whole, so that nothing jumps sideways. What has left is dropped one
 * change later, when it can no longer be seen.
 */
export function digitRows(before: DigitState | undefined, text: string): DigitState {
  const parts = split(text);
  const fresh = (turn: number): DigitRow => ({
    id: `${turn}`,
    slots: parts.map((part, slot) => [{ id: `${turn}.${slot}`, text: part, born: turn }]),
  });
  if (!before) return { text, turn: 0, rows: [fresh(0)] };
  const turn = before.turn + 1;
  const stays = <T extends { died?: number }>(own: T) =>
    own.died === undefined || own.died >= turn - 1;
  const rows = before.rows.filter(stays);
  const now = rows.at(-1);
  const same =
    now !== undefined &&
    now.slots.length === parts.length &&
    PARTS.test(before.text) === PARTS.test(text) &&
    PARTS.test(text);
  if (!now || !same) {
    const leaving = rows.map((row) =>
      row.died === undefined
        ? {
            ...row,
            died: turn,
            slots: row.slots.map((slot) =>
              slot.filter(stays).map((own) => ({ ...own, died: own.died ?? turn })),
            ),
          }
        : row,
    );
    return { text, turn, rows: [...leaving, fresh(turn)] };
  }
  const old = shown(now);
  const slots = now.slots.map((slot, i) => {
    const kept = slot.filter(stays);
    const part = parts[i] ?? '';
    if (old[i] === part) return kept;
    return [
      ...kept.map((own) => ({ ...own, died: own.died ?? turn })),
      { id: `${turn}.${i}`, text: part, born: turn },
    ];
  });
  return { text, turn, rows: [...rows.slice(0, -1), { ...now, slots }] };
}
