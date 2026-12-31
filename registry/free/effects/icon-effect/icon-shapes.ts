// swipeui:icon-effect@1.0.0
/**
 * The resting icons, off and on, in a 24 by 24 box, and the closed outlines a universal effect can
 * play on. A detail inside a solid is drawn in the pale shade, so an icon never needs to know what
 * is behind it.
 */
import { place } from '@/components/swipeui/effects/icon-effect-math';
import type { IconMatrix, Point } from '@/components/swipeui/effects/icon-effect-math';
import { round } from '@/components/swipeui/effects/icon-effect-paths';

/** Which colour a piece takes: the icon's own (off, or on), or that colour's faint tint. */
export type IconInk = 'ink' | 'pale';

/** One path of a resting icon. */
export type IconPiece = {
  /** The path, in the 24 by 24 box. */
  d: string;
  /** Stroke width, with round caps and joins. @default none */
  line?: number;
  /** The stroke's colour. @default 'ink' */
  ink?: IconInk;
  /** The fill's colour. @default none */
  fill?: IconInk;
  /** Where the piece is put, if not where it is drawn. */
  at?: IconMatrix;
};

/** A resting icon: how it looks off and on. */
export type IconDrawing = {
  /** Its closed outline, or null when it is lines only (repost and download). */
  d: string | null;
  /** The pieces while it is off, back to front. */
  off: readonly IconPiece[];
  /** The pieces while it is on, back to front. */
  on: readonly IconPiece[];
};

/** An outline. */
const line = (d: string, width = 2, ink: IconInk = 'ink'): IconPiece => ({ d, line: width, ink });
/** A solid: its edge is stroked in its own colour, so it ends where the outline ends. */
const solid = (d: string): IconPiece => ({ d, line: 2, ink: 'ink', fill: 'ink' });
/** An icon that is one closed outline. */
const plain = (d: string): IconDrawing => ({ d, off: [line(d)], on: [solid(d)] });

const starPoints = Array.from({ length: 10 }, (_, i): Point => {
  const angle = -Math.PI / 2 + (i * Math.PI) / 5;
  const radius = i % 2 ? 5.35 : 10.4;
  return [12 + radius * Math.cos(angle), 12.75 + radius * Math.sin(angle)];
});

const HEART =
  'M12 21.2C11.4 21.2 1.7 14.4 1.7 8.6C1.7 5.1 4.1 2.8 7.2 2.8C9.4 2.8 11.1 4.1 12 5.8C12.9 4.1 14.6 2.8 16.8 2.8C19.9 2.8 22.3 5.1 22.3 8.6C22.3 14.4 12.6 21.2 12 21.2Z';
const STAR = round(
  starPoints,
  starPoints.map((_, i) => (i % 2 ? 0 : 1.7)),
);
const BOOKMARK =
  'M7.6 2.8H16.4C18.2 2.8 19.4 4 19.4 5.8V19.9C19.4 21.3 18.1 21.9 17 21L13.1 17.9C12.4 17.4 11.6 17.4 10.9 17.9L7 21C5.9 21.9 4.6 21.3 4.6 19.9V5.8C4.6 4 5.8 2.8 7.6 2.8Z';
const PIN =
  'M12 21.6C11.2 21.6 3.9 15.4 3.9 9.9C3.9 5.4 7.4 2.4 12 2.4C16.6 2.4 20.1 5.4 20.1 9.9C20.1 15.4 12.8 21.6 12 21.6Z';
const BOLT = round(
  [
    [14.1, 2],
    [4, 13.6],
    [10.9, 13.6],
    [9.7, 22],
    [20, 10.1],
    [12.9, 10.1],
  ],
  [1.6, 1.8, 0.9, 1.6, 1.8, 0.9],
);

/** The closed outlines a universal effect can play on, for its `icon` prop. */
export const ICON_OUTLINES = {
  heart: HEART,
  star: STAR,
  bookmark: BOOKMARK,
  pin: PIN,
  bolt: BOLT,
} as const;

const BELL =
  'M12 2.8C8 2.8 5.3 5.7 5.3 9.5C5.3 12.7 4.6 14.2 3.4 15.6C2.5 16.7 3 18 4.4 18H19.6C21 18 21.5 16.7 20.6 15.6C19.4 14.2 18.7 12.7 18.7 9.5C18.7 5.7 16 2.8 12 2.8Z';
const UPVOTE = round(
  [
    [12, 1.6],
    [22.2, 12.6],
    [16.4, 12.6],
    [16.4, 21.4],
    [7.6, 21.4],
    [7.6, 12.6],
    [1.8, 12.6],
  ],
  [1.8, 2, 0.4, 2, 2, 0.4, 2],
);
const HAND =
  'M7.4 10.9L11.1 3.7C11.4 3 12 2.6 12.8 2.7C14.7 2.9 15.7 4.4 15.4 6.2L14.9 9.1H18.8C20.8 9.1 22.2 10.9 21.7 12.8L20.1 19C19.8 20.4 18.6 21.3 17.2 21.3H7.4Z';
const SEND =
  'M20.1 2.4L3 8.4C1.6 8.9 1.6 10.7 2.9 11.3L9.7 14.3L12.7 21.1C13.3 22.4 15.1 22.4 15.6 21L21.6 3.9C21.9 2.9 21.1 2.1 20.1 2.4Z';
const BAG =
  'M6.6 7.6H17.4C18.4 7.6 19.2 8.3 19.3 9.3L20.3 18.7C20.5 20.2 19.4 21.5 17.9 21.5H6.1C4.6 21.5 3.5 20.2 3.7 18.7L4.7 9.3C4.8 8.3 5.6 7.6 6.6 7.6Z';
const BIN = 'M5 6.8H19L18 19.3C17.9 20.7 16.8 21.7 15.4 21.7H8.6C7.2 21.7 6.1 20.7 6 19.3Z';
const LOCK =
  'M6.8 10.6H17.2C18.9 10.6 20 11.7 20 13.4V18.7C20 20.4 18.9 21.5 17.2 21.5H6.8C5.1 21.5 4 20.4 4 18.7V13.4C4 11.7 5.1 10.6 6.8 10.6Z';
const EYE =
  'M12 4.9C6.9 4.9 3.4 8.5 1.9 11.1C1.6 11.7 1.6 12.3 1.9 12.9C3.4 15.5 6.9 19.1 12 19.1C17.1 19.1 20.6 15.5 22.1 12.9C22.4 12.3 22.4 11.7 22.1 11.1C20.6 8.5 17.1 4.9 12 4.9Z';
const FLAME =
  'M12.3 1.9C12.9 5.6 19.7 8.6 19.7 14.5C19.7 18.9 16.3 22 12 22C7.7 22 4.3 18.9 4.3 14.7C4.3 11.9 5.7 9.9 7.2 8.5C7.7 9.9 8.5 10.7 9.5 11C9.3 7.7 10.1 4.2 12.3 1.9Z';
const BOX = 'M4.2 12H19.8V19.1C19.8 20.6 18.9 21.5 17.4 21.5H6.6C5.1 21.5 4.2 20.6 4.2 19.1Z';
const BUBBLE =
  'M12 2.6C6.3 2.6 1.9 6.1 1.9 10.7C1.9 13.3 3.3 15.5 5.4 16.9C5.4 18.4 4.9 19.6 4 20.7C3.5 21.4 3.9 22.1 4.7 22C7 21.8 8.9 20.6 10.3 18.7C10.9 18.8 11.4 18.8 12 18.8C17.7 18.8 22.1 15.3 22.1 10.7C22.1 6.1 17.7 2.6 12 2.6Z';
const BUST =
  'M9.2 14.6C5 14.6 2 16.6 2 19.4C2 20.8 2.9 21.6 4.2 21.6H14.2C15.5 21.6 16.4 20.8 16.4 19.4C16.4 16.6 13.4 14.6 9.2 14.6Z';

// The microphone, the camera and the tick box.
const MIC =
  'M12 2.4C14.04 2.4 15.7 4.06 15.7 6.1V10.7C15.7 12.74 14.04 14.4 12 14.4C9.96 14.4 8.3 12.74 8.3 10.7V6.1C8.3 4.06 9.96 2.4 12 2.4Z';
const CAMERA =
  'M9.5 3.6H14.5C15.4 3.6 16.2 4.1 16.6 4.8L17.5 6.4H18.7C20.6 6.4 21.9 7.7 21.9 9.6V17.4C21.9 19.3 20.6 20.6 18.7 20.6H5.3C3.4 20.6 2.1 19.3 2.1 17.4V9.6C2.1 7.7 3.4 6.4 5.3 6.4H6.5L7.4 4.8C7.8 4.1 8.6 3.6 9.5 3.6Z';
const CHECK =
  'M8 2.8H16C19.4 2.8 21.2 4.6 21.2 8V16C21.2 19.4 19.4 21.2 16 21.2H8C4.6 21.2 2.8 19.4 2.8 16V8C2.8 4.6 4.6 2.8 8 2.8Z';

// Everyday controls: dark mode, sound, play, copy and a date.
const MOON = 'M20.26 15.5A9.2 9.2 0 1 1 8.5 3.74A10.4 10.4 0 0 0 20.26 15.5Z';
const SPEAKER =
  'M2.3 9.7A1.3 1.3 0 0 1 3.6 8.4L5.74 8.4A1.6 1.6 0 0 0 6.87 7.93L11.06 3.74A0.9 0.9 0 0 1 12.6 4.37L12.6 19.63A0.9 0.9 0 0 1 11.06 20.26L6.87 16.07A1.6 1.6 0 0 0 5.74 15.6L3.6 15.6A1.3 1.3 0 0 1 2.3 14.3Z';
const PLAY =
  'M5.4 3.89A1.7 1.7 0 0 1 7.97 2.43L21.55 10.54A1.7 1.7 0 0 1 21.55 13.46L7.97 21.57A1.7 1.7 0 0 1 5.4 20.11Z';
const SHEET =
  'M11.4 8.6H18.4C20.2 8.6 21.2 9.6 21.2 11.4V18.4C21.2 20.2 20.2 21.2 18.4 21.2H11.4C9.6 21.2 8.6 20.2 8.6 18.4V11.4C8.6 9.6 9.6 8.6 11.4 8.6Z';
const PAGE =
  'M6.4 4.5H17.6C19.9 4.5 21.2 5.8 21.2 8.1V17.8C21.2 20.1 19.9 21.4 17.6 21.4H6.4C4.1 21.4 2.8 20.1 2.8 17.8V8.1C2.8 5.8 4.1 4.5 6.4 4.5Z';

/** The named pieces an effect moves on its own: a bell's clapper, a bin's lid. */
export const ICON_PARTS = {
  bell: { clapper: 'M9.3 21C9.8 22 10.8 22.5 12 22.5C13.2 22.5 14.2 22 14.7 21' },
  thumb: {
    cuff: 'M7.4 10.9H4.6C3.3 10.9 2.3 11.9 2.3 13.2V19C2.3 20.3 3.3 21.3 4.6 21.3H7.4Z',
  },
  repost: {
    upper: 'M3.6 10.8V9.2C3.6 6.7 5.4 4.9 7.9 4.9H20',
    upperHead: 'M16.7 1.6L20 4.9L16.7 8.2',
    lower: 'M20.4 13.2V14.8C20.4 17.3 18.6 19.1 16.1 19.1H4',
    lowerHead: 'M7.3 22.4L4 19.1L7.3 15.8',
  },
  send: { fold: 'M9.7 14.3L14.4 9.6' },
  bag: {
    handle: 'M8.2 7.6V6.3C8.2 4.2 9.9 2.5 12 2.5C14.1 2.5 15.8 4.2 15.8 6.3V7.6',
    smile: 'M8.6 11.6C8.6 13.5 10.1 15 12 15C13.9 15 15.4 13.5 15.4 11.6',
  },
  bin: {
    lid: 'M3 6.4H21',
    knob: 'M8.7 6.2V4.9C8.7 3.5 9.7 2.5 11.1 2.5H12.9C14.3 2.5 15.3 3.5 15.3 4.9V6.2',
  },
  gift: {
    lid: 'M4 7.6H20C21 7.6 21.7 8.3 21.7 9.3V10.3C21.7 11.3 21 12 20 12H4C3 12 2.3 11.3 2.3 10.3V9.3C2.3 8.3 3 7.6 4 7.6Z',
    bow: 'M12 7.4C10.9 4.2 9.3 2.4 7.5 2.5C5.9 2.6 5 3.9 5.4 5.2C5.9 6.7 8.3 7.4 12 7.4ZM12 7.4C13.1 4.2 14.7 2.4 16.5 2.5C18.1 2.6 19 3.9 18.6 5.2C18.1 6.7 15.7 7.4 12 7.4Z',
  },
  comment: {
    dots: 'M7.2 9.1A1.6 1.6 0 1 1 7.2 12.3A1.6 1.6 0 1 1 7.2 9.1ZM12 9.1A1.6 1.6 0 1 1 12 12.3A1.6 1.6 0 1 1 12 9.1ZM16.8 9.1A1.6 1.6 0 1 1 16.8 12.3A1.6 1.6 0 1 1 16.8 9.1Z',
  },
  follow: {
    head: 'M9.2 2.5A4.3 4.3 0 1 1 9.2 11.1A4.3 4.3 0 1 1 9.2 2.5Z',
    plus: 'M19.5 5.3V11.1M16.6 8.2H22.4',
    tick: 'M16.4 8.5L18.6 10.7L22.5 6.1',
  },
  place: {
    hole: 'M12 7.1A2.8 2.8 0 1 1 12 12.7A2.8 2.8 0 1 1 12 7.1Z',
    // The hole of a pin that is solid: as wide as its outline is, off.
    eyelet: 'M12 6.6A3.3 3.3 0 1 1 12 13.2A3.3 3.3 0 1 1 12 6.6Z',
  },
  mic: {
    cradle: 'M4.9 10.7C4.9 14.62 8.08 17.8 12 17.8C15.92 17.8 19.1 14.62 19.1 10.7',
    stem: 'M12 17.8V21.6M8.4 21.6H15.6',
  },
  camera: { lens: 'M12 9.4A3.8 3.8 0 1 1 12 17A3.8 3.8 0 1 1 12 9.4Z' },
  check: { tick: 'M7.3 12.5L10.6 15.8L16.9 8.6' },
  moon: {
    // The sun it is while it is off: a disc and eight short rays.
    disc: 'M12 7.7A4.3 4.3 0 1 1 12 16.3A4.3 4.3 0 1 1 12 7.7Z',
    rays: 'M12 1.9V3.6M12 20.4V22.1M1.9 12H3.6M20.4 12H22.1M4.86 4.86L6.06 6.06M17.94 17.94L19.14 19.14M4.86 19.14L6.06 17.94M17.94 6.06L19.14 4.86',
  },
  speaker: {
    cross: 'M16.8 9.4L22 14.6M22 9.4L16.8 14.6',
    near: 'M16.2 8.9A4.7 4.7 0 0 1 16.2 15.1',
    far: 'M18.9 5.5A9.2 9.2 0 0 1 18.9 18.5',
  },
  play: {
    left: 'M6.6 3.6H7.6C8.5 3.6 9 4.1 9 5V19C9 19.9 8.5 20.4 7.6 20.4H6.6C5.7 20.4 5.2 19.9 5.2 19V5C5.2 4.1 5.7 3.6 6.6 3.6Z',
    right:
      'M16.4 3.6H17.4C18.3 3.6 18.8 4.1 18.8 5V19C18.8 19.9 18.3 20.4 17.4 20.4H16.4C15.5 20.4 15 19.9 15 19V5C15 4.1 15.5 3.6 16.4 3.6Z',
  },
  copy: {
    // What shows of the sheet behind.
    back: 'M5.6 15.4C3.8 15.4 2.8 14.4 2.8 12.6V5.6C2.8 3.8 3.8 2.8 5.6 2.8H12.6C14.4 2.8 15.4 3.8 15.4 5.6',
    tick: 'M11.7 15.2L13.9 17.4L18.2 12.5',
  },
  calendar: {
    rings: 'M7.9 2.2V6.4M16.1 2.2V6.4',
    header: 'M2.8 10H21.2',
    day: 'M14.4 13.2H15.8C16.8 13.2 17.4 13.8 17.4 14.8V16.2C17.4 17.2 16.8 17.8 15.8 17.8H14.4C13.4 17.8 12.8 17.2 12.8 16.2V14.8C12.8 13.8 13.4 13.2 14.4 13.2Z',
  },
} as const;

const { bell, thumb, repost, send, bag, bin, gift, comment, follow, mic, camera, check } =
  ICON_PARTS;
const { moon, speaker, play, copy, calendar } = ICON_PARTS;
const arrows = [repost.upper, repost.upperHead, repost.lower, repost.lowerHead];
/** An opened box's lid: up a little, and tipped about its left end. */
const ajar = place(2.3, 11.1, { rotate: -9, px: 2.3, py: 12 });

/** The resting icons. */
export const ICON_DRAWINGS = {
  heart: plain(HEART),
  bell: {
    d: BELL,
    off: [line(BELL), line(bell.clapper)],
    on: [solid(BELL), solid(`${bell.clapper}Z`)],
  },
  star: plain(STAR),
  bookmark: plain(BOOKMARK),
  thumb: {
    d: HAND,
    off: [line(thumb.cuff), line(HAND)],
    on: [solid(thumb.cuff), solid(HAND), line('M7.4 12.2V20', 1.6, 'pale')],
  },
  upvote: plain(UPVOTE),
  repost: { d: null, off: arrows.map((d) => line(d)), on: arrows.map((d) => line(d, 2.8)) },
  send: {
    d: SEND,
    off: [line(SEND), line(send.fold)],
    on: [solid(SEND), line(send.fold, 1.8, 'pale')],
  },
  download: {
    d: null,
    off: [
      line('M12 2.6V15'),
      line('M6.8 10.2L12 15.4L17.2 10.2'),
      line('M3 15.8V18C3 20 4.4 21.4 6.4 21.4H17.6C19.6 21.4 21 20 21 18V15.8'),
    ],
    on: [line('M3.8 12.9L9.3 18.4L20.2 6.4', 3.2)],
  },
  bag: {
    d: BAG,
    off: [line(bag.handle), line(BAG), line(bag.smile)],
    on: [line(bag.handle), solid(BAG), line(bag.smile, 2, 'pale')],
  },
  bin: {
    d: BIN,
    off: [line(bin.knob), line(bin.lid), line(BIN), line('M10 11.4V16.8'), line('M14 11.4V16.8')],
    on: [
      line(bin.knob),
      line(bin.lid, 2.6),
      solid(BIN),
      line('M10 11.2V16.8', 2, 'pale'),
      line('M14 11.2V16.8', 2, 'pale'),
    ],
  },
  lock: {
    d: LOCK,
    off: [
      line('M7.6 10.4V7C7.6 4.5 9.5 2.6 12 2.6C13.9 2.6 15.5 3.7 16.1 5.4'),
      line(LOCK),
      line('M12 15V17.2'),
    ],
    on: [
      line('M7.6 10.4V7C7.6 4.5 9.5 2.6 12 2.6C14.5 2.6 16.4 4.5 16.4 7V10.4'),
      solid(LOCK),
      line('M12 14.9V17.3', 2.4, 'pale'),
    ],
  },
  eye: {
    d: EYE,
    off: [line(EYE), { d: 'M12 8.7A3.3 3.3 0 1 1 12 15.3A3.3 3.3 0 1 1 12 8.7Z', fill: 'ink' }],
    on: [
      line('M2.2 9C4.2 12.3 7.6 14.2 12 14.2C16.4 14.2 19.8 12.3 21.8 9', 2.4),
      line('M12 14.4V18.4', 2.4),
      line('M5.9 12.8L3.7 16', 2.4),
      line('M18.1 12.8L20.3 16', 2.4),
    ],
  },
  flame: {
    d: FLAME,
    off: [line(FLAME)],
    on: [
      solid(FLAME),
      {
        d: 'M12.2 13C12.6 14.7 15 15.6 15 17.8C15 19.5 13.7 20.7 12 20.7C10.3 20.7 9 19.5 9 17.8C9 15.8 11.2 14.8 12.2 13Z',
        fill: 'pale',
      },
    ],
  },
  gift: {
    d: BOX,
    off: [line(gift.bow), line(gift.lid), line(BOX), line('M12 7.6V21.5')],
    on: [
      solid(BOX),
      line('M12 13.2V20.3', 2, 'pale'),
      { ...solid(gift.lid), at: ajar },
      { ...line(gift.bow), at: ajar },
    ],
  },
  comment: {
    d: BUBBLE,
    off: [line(BUBBLE)],
    on: [solid(BUBBLE), { d: comment.dots, fill: 'pale' }],
  },
  follow: {
    d: BUST,
    off: [line(follow.head), line(BUST), line(follow.plus)],
    on: [solid(follow.head), solid(BUST), line(follow.tick, 2.4)],
  },
  place: {
    d: PIN,
    off: [line(PIN), line(ICON_PARTS.place.hole)],
    on: [solid(PIN), { d: ICON_PARTS.place.eyelet, fill: 'pale' }],
  },
  mic: {
    d: MIC,
    off: [line(MIC), line(mic.cradle), line(mic.stem)],
    on: [solid(MIC), line(mic.cradle), line(mic.stem)],
  },
  camera: {
    d: CAMERA,
    off: [line(CAMERA), line(camera.lens)],
    on: [solid(CAMERA), { ...line(camera.lens, 2, 'pale'), fill: 'pale' }],
  },
  check: {
    d: CHECK,
    off: [line(CHECK)],
    on: [solid(CHECK), line(check.tick, 2.6, 'pale')],
  },
  moon: {
    d: MOON,
    off: [line(moon.disc), line(moon.rays)],
    on: [solid(MOON)],
  },
  speaker: {
    d: SPEAKER,
    off: [line(SPEAKER), line(speaker.cross)],
    on: [solid(SPEAKER), line(speaker.near), line(speaker.far)],
  },
  play: {
    d: PLAY,
    off: [line(PLAY)],
    on: [solid(play.left), solid(play.right)],
  },
  copy: {
    d: SHEET,
    off: [line(copy.back), line(SHEET)],
    on: [line(copy.back), solid(SHEET), line(copy.tick, 2.2, 'pale')],
  },
  calendar: {
    d: PAGE,
    off: [line(PAGE), line(calendar.rings), line(calendar.header)],
    on: [
      line(calendar.rings),
      solid(PAGE),
      line('M6.6 9.6H17.4', 2, 'pale'),
      { d: calendar.day, line: 1, ink: 'pale', fill: 'pale' },
    ],
  },
} as const satisfies Record<string, IconDrawing>;

/** The name of a resting icon. */
export type IconName = keyof typeof ICON_DRAWINGS;

/** The pieces of a buyer's own closed path, drawn as the library's icons are. */
export function outlineDrawing(d: string): IconDrawing {
  return plain(d);
}
