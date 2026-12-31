// swipeui:island-core@1.0.0
import { mix, round2 } from '@/components/swipeui/lib/island-shape';

const PLAY = [8.4, 6, 13.5, 9, 13.5, 15, 8.4, 18, 13.5, 9, 18.6, 12, 18.6, 12, 13.5, 15] as const;
const PAUSE = [
  7.6, 6.2, 9.4, 6.2, 9.4, 17.8, 7.6, 17.8, 14.6, 6.2, 16.4, 6.2, 16.4, 17.8, 14.6, 17.8,
] as const;

/**
 * Play at 0, pause at 1: the two halves of a triangle part and straighten into bars. The path of a 24
 * by 24 box, for a control on the island whose sign turns into the next one. Fill it, and stroke it by
 * about 2.4 points with round joins.
 */
export function islandPlayGlyph(share: number): string {
  'worklet';
  let path = '';
  for (let i = 0; i < 16; i += 2) {
    const x = round2(mix(PLAY[i] ?? 0, PAUSE[i] ?? 0, share));
    const y = round2(mix(PLAY[i + 1] ?? 0, PAUSE[i + 1] ?? 0, share));
    path += `${i % 8 === 0 ? 'M' : 'L'}${x} ${y}${i % 8 === 6 ? 'Z' : ''}`;
  }
  return path;
}
