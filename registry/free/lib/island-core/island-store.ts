// swipeui:island-core@1.0.0
import type { ReactNode } from 'react';
import type { AccessibilityActionEvent, AccessibilityActionInfo } from 'react-native';
import type { IslandStatusBar } from '@/components/swipeui/lib/island-frame';
import type { IslandMotion } from '@/components/swipeui/lib/island-motion';
import type { IslandPalette } from '@/components/swipeui/lib/island-palette';
import { claimIsland, islandOwner, releaseIsland } from '@/components/swipeui/lib/island-queue';
import type { IslandClaim, IslandRank } from '@/components/swipeui/lib/island-queue';
import type { IslandLook } from '@/components/swipeui/lib/island-scope';
import type { IslandSwipe } from '@/components/swipeui/lib/use-island-pull';

/**
 * What the components on a screen have put on the island, kept outside React so that each part of the
 * layer reads only its own share: a time that changes every second draws itself again and nothing else.
 */

/** What a claim asks of the black body. It changes rarely, and the body follows it. */
export type IslandGoal = {
  /** Room beside the island, each side. Left out, it is as much as the status bar leaves free. */
  side: number | undefined;
  open: boolean;
  panelWidth: number | undefined;
  panelHeight: number | undefined;
  panelRadius: number | undefined;
  /** What it does to the status bar in this build of the app, and what it asked for. */
  statusBar: IslandStatusBar;
  wish: IslandStatusBar;
  closeOnOutsidePress: boolean;
  closeOnBackPress: boolean;
  /** Whether the page fades out behind its open panel. */
  fadeBehind: boolean;
  look: IslandLook;
  motion: IslandMotion;
  palette: IslandPalette;
  /** Goes up when a swipe has asked to close, so the body follows the answer even if it is no. */
  asked: number;
};

/** What a claim shows, and what happens when it is touched. */
export type IslandContent = {
  leading: ReactNode;
  trailing: ReactNode;
  /** What shows closed and open alike. Its origin is the middle of the island's top edge. */
  travel: ReactNode;
  panel: ReactNode;
  line: ReactNode;
  swipeToClose: boolean;
  /** What it shows now. A swipe or a press on another one is not told. */
  subject: string | undefined;
  label: string;
  actions: readonly AccessibilityActionInfo[] | undefined;
  onAction: ((event: AccessibilityActionEvent) => void) | undefined;
  /** A press on the closed island. Left out when a press does nothing. */
  onPress: (() => void) | undefined;
  /** A swipe on the closed island. */
  onSwipe: ((direction: IslandSwipe) => void) | undefined;
  /** A finger is on it, closed or open, or has left it. */
  onTouch: ((touching: boolean) => void) | undefined;
  onClose: () => void;
  onSwipeClosed: () => void;
  testID: string | undefined;
};

export type IslandEntry = {
  /** False once the claim has ended, while its content fades out. */
  active: boolean;
  goal: IslandGoal;
  content: IslandContent;
  /** The panel's height as laid out, for a claim that doesn't give one. */
  measured: number;
  /** The black its line asks for round the shape, in points. */
  collar: number;
};

/** Something hanging from the island: a drop, a card on its way in. */
export type IslandHanging = {
  active: boolean;
  /** How far down the window it reaches, for the page to fade out behind it. */
  fadeTo: number | undefined;
  node: ReactNode;
  look: IslandLook;
  motion: IslandMotion;
  palette: IslandPalette;
};

/** What the body looks and moves like: as the claim that has it asks, or the last one that had it. */
export type IslandWorn = {
  look: IslandLook;
  motion: IslandMotion;
  palette: IslandPalette;
  /** Only a claim has a say in the status bar. */
  statusBar?: IslandStatusBar;
};

export type IslandState = {
  claims: readonly IslandClaim[];
  /** The claim that has the island. */
  owner: string | null;
  /** Every claim with content, in the order they came, so none is ever moved. */
  ids: readonly string[];
  entries: ReadonlyMap<string, IslandEntry>;
  hangingIds: readonly string[];
  hanging: ReadonlyMap<string, IslandHanging>;
  /** What the body wears. It keeps it on the way back, and has nothing on before the first claim. */
  worn: IslandWorn | undefined;
  /** Whether anything asks for the body. */
  wanted: boolean;
  /** Whether the body is out, on its way back included. */
  out: boolean;
};

export type IslandStore = {
  read: () => IslandState;
  subscribe: (listener: () => void) => () => void;
  /** Asks for the island, or brings a claim up to date. */
  claim: (id: string, rank: IslandRank, goal: IslandGoal, content: IslandContent) => void;
  /** Ends a claim. Its content stays until `forget`, so it can fade. */
  release: (id: string) => void;
  forget: (id: string) => void;
  measure: (id: string, height: number) => void;
  /** Asks for black round the shape, for one of the claim's lines. The widest one counts. */
  collar: (id: string, key: string, points: number) => void;
  /** Puts something under the island, or brings it up to date. */
  hang: (id: string, hanging: IslandHanging) => void;
  unhang: (id: string) => void;
  /** The person has asked for the other form of the island: a screen reader follows them there. */
  askFocus: (id: string) => void;
  /** True once, soon after `askFocus`, for the part that has just been shown. */
  takeFocus: (id: string) => boolean;
  /** The person has touched the panel, or sent it away: what it does next is what they asked for. */
  touch: (id: string) => void;
  /** Whether they have, just now. */
  touched: (id: string) => boolean;
  /** The body is back where it came from. */
  settle: () => void;
};

/**
 * How long a screen reader waits for what the person asked for, in milliseconds. An app may say no to a
 * press, and nobody is moved for it later, in the middle of something else.
 */
const FOLLOW = 1000;

const EMPTY: IslandState = {
  claims: [],
  owner: null,
  ids: [],
  entries: new Map(),
  hangingIds: [],
  hanging: new Map(),
  worn: undefined,
  wanted: false,
  out: false,
};

/** The old object when the new one says the same, so nobody draws again for it. */
function keep<T extends object>(before: T | undefined, after: T): T {
  if (!before) return after;
  const keys = Object.keys(after) as (keyof T)[];
  return keys.every((key) => Object.is(before[key], after[key])) ? before : after;
}

function without<T>(map: ReadonlyMap<string, T>, id: string): ReadonlyMap<string, T> {
  const next = new Map(map);
  next.delete(id);
  return next;
}

export function createIslandStore(): IslandStore {
  let state = EMPTY;
  let following: { id: string; until: number } | null = null;
  let handled: { id: string; until: number } | null = null;
  const listeners = new Set<() => void>();
  const collars = new Map<string, Map<string, number>>();

  const set = (change: Partial<IslandState>) => {
    const next = { ...state, ...change };
    let hangs: IslandHanging | undefined;
    for (const hanging of next.hanging.values()) if (hanging.active) hangs = hanging;
    next.wanted = next.claims.length > 0 || hangs !== undefined;
    next.owner = next.claims === state.claims ? state.owner : islandOwner(next.claims);
    const own = next.owner === null ? undefined : next.entries.get(next.owner)?.goal;
    next.worn = own ?? hangs ?? next.worn;
    next.out = next.out || next.wanted;
    state = next;
    for (const listener of [...listeners]) listener();
  };

  const change = (id: string, part: Partial<IslandEntry>) => {
    const before = state.entries.get(id);
    if (!before) return;
    const next = keep(before, { ...before, ...part });
    if (next !== before) set({ entries: new Map(state.entries).set(id, next) });
  };

  return {
    read: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    claim: (id, rank, goal, content) => {
      const before = state.entries.get(id);
      const claims = claimIsland(state.claims, id, rank);
      const entry = keep(before, {
        active: true,
        goal: keep(before?.goal, goal),
        content: keep(before?.content, content),
        measured: before?.measured ?? 0,
        collar: before?.collar ?? 0,
      });
      if (entry === before && claims === state.claims) return;
      set({
        claims,
        entries: new Map(state.entries).set(id, entry),
        ids: before ? state.ids : [...state.ids, id],
      });
    },
    release: (id) => {
      const before = state.entries.get(id);
      if (!before?.active) return;
      set({
        claims: releaseIsland(state.claims, id),
        entries: new Map(state.entries).set(id, { ...before, active: false }),
      });
    },
    forget: (id) => {
      const before = state.entries.get(id);
      if (!before || before.active) return;
      set({ entries: without(state.entries, id), ids: state.ids.filter((own) => own !== id) });
    },
    measure: (id, height) => change(id, { measured: height }),
    collar: (id, key, points) => {
      const own = collars.get(id) ?? new Map<string, number>();
      if (points > 0) own.set(key, points);
      else own.delete(key);
      if (own.size > 0) collars.set(id, own);
      else collars.delete(id);
      change(id, { collar: Math.max(0, ...own.values()) });
    },
    hang: (id, hanging) => {
      const before = state.hanging.get(id);
      const next = keep(before, hanging);
      if (next === before) return;
      set({
        hanging: new Map(state.hanging).set(id, next),
        hangingIds: before ? state.hangingIds : [...state.hangingIds, id],
      });
    },
    unhang: (id) => {
      if (!state.hanging.has(id)) return;
      set({
        hanging: without(state.hanging, id),
        hangingIds: state.hangingIds.filter((own) => own !== id),
      });
    },
    askFocus: (id) => {
      following = { id, until: Date.now() + FOLLOW };
    },
    takeFocus: (id) => {
      if (following?.id !== id) return false;
      const soon = Date.now() <= following.until;
      following = null;
      return soon;
    },
    touch: (id) => {
      handled = { id, until: Date.now() + FOLLOW };
    },
    touched: (id) => handled?.id === id && Date.now() <= handled.until,
    settle: () => {
      if (state.wanted || !state.out) return;
      state = { ...state, out: false, worn: undefined };
      const entries = [...state.entries].filter(([, entry]) => entry.active);
      set({ entries: new Map(entries), ids: entries.map(([id]) => id) });
    },
  };
}
