// swipeui:island-core@1.0.0
import { clamp, ISLAND_BELOW, ISLAND_SHAPE } from '@/components/swipeui/lib/island-shape';
import type { IslandShape } from '@/components/swipeui/lib/island-shape';

/**
 * Where the iPhone's Dynamic Island is, and how much room there is beside it, as pure functions of the
 * window. Units are points.
 *
 * An app can't ask iOS for the island's place, but it can work it out: on every iPhone that has one,
 * the island is centred, its size is known, and its top edge is a fixed distance above the bottom of
 * the status bar area. Every other phone, a tablet, landscape, Display Zoom and a folding iPhone, whose
 * island is at the side, get the same black shape just under the status bar instead, so a component
 * looks and behaves alike everywhere.
 */

/**
 * What the shape grows out of: the iPhone's own island, or a small black pill the library draws under
 * the status bar when there is no island to use.
 */
export type IslandKind = 'island' | 'pill';

/** The resting shape, measured from the window's top left corner. */
export type IslandFrame = {
  kind: IslandKind;
  x: number;
  y: number;
  width: number;
  height: number;
};

/** What the island's place is worked out from. */
export type IslandFrameInput = {
  /** The window's width. */
  width: number;
  /** The window's height. */
  height: number;
  /** The top safe-area inset. */
  insetTop: number;
  /** `Platform.OS`. */
  os: string;
  /** Takes the island or the pill without working out which: for a phone this file doesn't know yet. */
  kind?: IslandKind;
  /** What the phone calls its model, such as `iPhone18,1`, where the app can tell. */
  model?: string;
};

export const ISLAND = {
  width: 126,
  /** iOS draws its own 36.67 tall on some models and 37.33 on others: the taller covers both. */
  height: 112 / 3,
  /**
   * The newest have a narrower one, by three public measurements that agree within about a point. Their
   * window and their inset are those of older iPhones, so only the model tells them apart. Where nobody
   * tells it, the shape is a little wider than the island, and never narrower.
   */
  narrow: { width: 95, models: ['iPhone19,2', 'iPhone19,3', 'iPhone19,7'] as readonly string[] },
  /** The island's top edge is this far above the bottom of the status bar area. */
  aboveInset: 48,
  /** The smallest top inset of an iPhone with an island. One with a notch or a home button has less. */
  minInset: 59,
  /**
   * The narrowest window of an iPhone with an island. Display Zoom makes everything larger, the
   * island included, and reports a narrower window: its place can't be told, so the pill is used.
   */
  minWindow: 390,
  /** No iPhone is this wide in portrait: a tablet's window with a tall inset is not one. */
  maxWindow: 500,
  /**
   * Every iPhone with an island at the top is more than twice as tall as it is wide. The outer screen of
   * a folding one is shorter, and has its island at the side.
   */
  minTall: 2,
  /** The space between the status bar and the pill. */
  pillGap: 6,
  /**
   * The shape a component starts from and goes back to on an iPhone. It is smaller than the smallest
   * island, so the island hides it on every phone, and the first frame drawn is never seen as a jump.
   */
  seedWidth: 80,
  seedHeight: 34,
  /**
   * How far from the island the signal bars begin, by the width of the window: measured on iOS 26.5, in
   * whole points and rounded down. That is with the widest label for the network, such as "LTE" or
   * "5G UW", and the Wi-Fi symbol leaves two points more. It is no share of the window, because from 420
   * points on iOS draws all of the icons larger. The clock, on the other side, is always further away: on
   * the narrowest phone it leaves 39 at the widest time.
   */
  icons: [
    [393, 20],
    [402, 22],
    [420, 23],
    [430, 25],
    [440, 27],
  ] as readonly (readonly [window: number, free: number])[],
  /** Air between the shape and the signal bars, so that the two read as apart, and more round a line. */
  clearAir: 2,
  collarAir: 1,
  /** The room each side of the pill for a component that asks for none. Nothing stands beside it. */
  pillSide: 24,
  /** A card below the status bar has left its place once its top edge has gone up by this much. */
  cardAir: 4,
  /** Less than a phone can draw: a shape this far past that room is still beside the status bar. */
  clearHair: 0.05,
} as const;

/**
 * The island's place on this phone, or the pill's.
 *
 * @example
 * islandFrame({ width: 402, height: 874, insetTop: 62, os: 'ios' });
 * // { kind: 'island', x: 138, y: 14, width: 126, height: 37.33 }
 */
export function islandFrame({
  width,
  height,
  insetTop,
  os,
  kind,
  model = '',
}: IslandFrameInput): IslandFrame {
  const island = kind
    ? kind === 'island'
    : os === 'ios' &&
      height > ISLAND.minTall * width &&
      insetTop >= ISLAND.minInset &&
      width >= ISLAND.minWindow &&
      width < ISLAND.maxWindow;
  const wide = island && ISLAND.narrow.models.includes(model) ? ISLAND.narrow.width : ISLAND.width;
  return {
    kind: island ? 'island' : 'pill',
    x: (width - wide) / 2,
    y: island ? insetTop - ISLAND.aboveInset : Math.max(insetTop, 0) + ISLAND.pillGap,
    width: wide,
    height: ISLAND.height,
  };
}

/**
 * The most room each side of the island that leaves the clock and the signal bars alone. A shape that
 * needs more has to hide the status bar.
 *
 * A window that nobody has measured gets no more than the next narrower one, and no more than the icons
 * of the next wider one would leave it. They sit in the middle of the space beside the island, so they
 * come a quarter of a point closer with each point that a window is narrower.
 */
export function islandClearSide(windowWidth: number): number {
  const { icons, clearAir } = ISLAND;
  const narrower = icons.filter(([window]) => window <= windowWidth).at(-1);
  const wider = icons.find(([window]) => window >= windowWidth);
  const free = Math.min(
    narrower ? narrower[1] : Infinity,
    wider ? wider[1] - (wider[0] - windowWidth) / 4 : Infinity,
  );
  return Math.max(free - clearAir, 0);
}

/**
 * What a shape may do to the status bar. `auto` hides it while the shape would touch it, `keep` never
 * hides it and holds the shape to the room it leaves, `hide` hides it for as long as the shape shows.
 */
export type IslandStatusBar = 'auto' | 'keep' | 'hide';

/** What the room beside the island is worked out from. */
export type IslandRoomInput = {
  kind: IslandKind;
  windowWidth: number;
  statusBar: IslandStatusBar;
  /** The room asked for, each side. Left out, it is as much as the status bar leaves free. */
  side?: number;
  /** Whether the island is open as a panel. */
  open: boolean;
  /** How far the open panel goes past the island, each side. @default past the status bar's room */
  reach?: number;
  /** The black round the shape that a line lies on. It takes its part of the room. @default 0 */
  collar?: number;
};

/** The room each side of the island that is left beside a shape with this much black round it. */
function islandClear(windowWidth: number, collar: number): number {
  const taken = collar > 0 ? collar + ISLAND.collarAir : 0;
  return Math.max(islandClearSide(windowWidth) - taken, 0);
}

/**
 * The room a closed shape gets beside the island, each side, and whether the status bar hides for it.
 * Only a shape on the iPhone's own island hides the bar: the pill already sits under it. An open panel
 * no wider than the room between the clock and the signal bars leaves the bar alone, too.
 */
export function islandRoom({
  kind,
  windowWidth,
  statusBar,
  side,
  open,
  reach = Infinity,
  collar = 0,
}: IslandRoomInput): { side: number; hidden: boolean } {
  const clear = islandClear(windowWidth, collar);
  const free = kind === 'island' ? clear : ISLAND.pillSide;
  const most = kind === 'island' && statusBar === 'keep' ? clear : ISLAND_SHAPE.maxSide;
  const room = clamp(side ?? free, 0, Math.min(most, ISLAND_SHAPE.maxSide));
  const touches = room > clear || (open && reach > clear);
  return {
    side: room,
    hidden: kind === 'island' && (statusBar === 'hide' || (statusBar === 'auto' && touches)),
  };
}

/**
 * Whether the shape is over the room the status bar needs. The bar stays hidden for as long as it is. A
 * card below the bar isn't, until its top edge has gone up after the bar. A shape that comes to rest at the
 * very edge of that room gets there slowly, and the bar waits for the last of it.
 */
export function islandCovers(shape: IslandShape, restWidth: number, clearSide: number): boolean {
  'worklet';
  const wide = (shape.width - restWidth) / 2 > clearSide + ISLAND.clearHair;
  return wide && !(shape.neck && shape.neck.edge > ISLAND_BELOW.edge - ISLAND.cardAir);
}

export const ISLAND_PANEL = {
  /** The space above a panel's content where the pill stands in: it covers nothing itself. */
  pillInset: 16,
  /** The same in a card below the status bar, from the card's own top edge. */
  cardInset: 16,
  /** The height taken until the content has been laid out once. */
  height: 160,
} as const;

/** A finger on the closed island. */
export const ISLAND_TOUCH = {
  /** The area goes this far past the black, each side: as far as the clock and the signal bars allow. */
  around: 20,
  /**
   * And down to where the buttons of a page's header begin, this far under the safe area. That is lower
   * than it looks: a thumb that reaches for the top edge lands low.
   */
  header: 8,
  /** Whatever the safe area is, it ends no higher in the window than this. */
  lowest: 68,
  /** The same for the pill, which lies among the header's own buttons. */
  pillAround: 4,
  pillBelow: 12,
} as const;

/**
 * Where a finger reaches the closed island, `side` points of black beside it. iOS keeps the place of its
 * own island to itself, always, and the whole strip of the status bar while that shows. What is left is
 * beside the island and below it. Nothing is under the pill, so all of that can be pressed.
 */
export function islandTouch(frame: IslandFrame, side: number) {
  const { kind, x, y, width, height } = frame;
  const { header, lowest, pillAround, pillBelow } = ISLAND_TOUCH;
  const island = kind === 'island';
  const past = side + (island ? ISLAND_TOUCH.around : pillAround);
  const end = Math.max(y + ISLAND.aboveInset + header, lowest);
  return {
    left: x - past,
    top: y,
    width: width + 2 * past,
    height: island ? end - y : height + pillBelow,
  };
}

/** How wide an open panel is: no nearer to the screen's edges than its margin, and never narrower than the island. */
export function islandPanelWidth(
  windowWidth: number,
  restWidth: number,
  width: number = ISLAND_SHAPE.panelMax,
): number {
  return Math.max(Math.min(width, windowWidth - 2 * ISLAND_SHAPE.panelMargin), restWidth);
}

/** What an open panel's size is worked out from. */
export type IslandPanelInput = {
  frame: IslandFrame;
  windowWidth: number;
  /** What it does to the status bar. Where the bar stays, a wide panel opens below it. @default 'auto' */
  statusBar?: IslandStatusBar;
  width?: number;
  /** The panel's height on a phone with an island, the part behind the island included. */
  height?: number;
  radius?: number;
  /** The height the content was laid out at, for a panel that gives none. 0 before the first layout. */
  measured: number;
  /** The black round the shape that a line lies on. @default 0 */
  collar?: number;
};

/**
 * The open panel on this phone. `inset` is the room its content leaves at the top. The hardware covers
 * that much of it. Where the pill stands in, nothing is covered, so the panel is shorter by the rest;
 * below a status bar that stays the content begins in the card, so the panel is taller.
 */
export function islandPanel({
  frame,
  windowWidth,
  statusBar = 'auto',
  width,
  height,
  radius = ISLAND_SHAPE.panelRadius,
  measured,
  collar = 0,
}: IslandPanelInput): { width: number; height: number; radius: number; inset: number } {
  const wide = islandPanelWidth(windowWidth, frame.width, width);
  const below = statusBar === 'keep' && (wide - frame.width) / 2 > islandClear(windowWidth, collar);
  const covered = below ? ISLAND_BELOW.edge + ISLAND_PANEL.cardInset : frame.height;
  const inset = frame.kind === 'island' ? covered : ISLAND_PANEL.pillInset;
  const tall =
    height === undefined ? measured || ISLAND_PANEL.height : height - (frame.height - inset);
  return {
    width: wide,
    height: Math.max(tall, frame.height),
    radius,
    inset,
  };
}

/** A card that hangs under the island: the space to the screen's edges, and the widest it gets. */
export const ISLAND_CARD = { margin: 16, most: 408 } as const;

/**
 * How wide a card under the island is: as wide as what is on the page, 16 points from either edge, and
 * on a tablet it stays a card. Its edges lie on whole points, so words that stand still in it are sharp.
 */
export function islandCardWidth(windowWidth: number): number {
  const { margin, most } = ISLAND_CARD;
  return windowWidth - 2 * Math.max(Math.round((windowWidth - most) / 2), margin);
}
