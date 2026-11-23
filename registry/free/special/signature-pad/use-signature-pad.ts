// swipeui:signature-pad@1.0.0
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import type { AccessibilityActionEvent } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import { useAnimatedProps, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import {
  INK_GAP,
  inkDot,
  inkRest,
  inkSegment,
  inkWidth,
  pointsFrom,
  strokePath,
} from '@/components/swipeui/special/signature-ink';
import type { InkOptions, SignaturePoint, SignatureStroke } from '@/components/swipeui/special/signature-ink';

/** Which feedback plays. Each part has its own off switch. */
export type SignaturePadHaptics = {
  /** A selection tick as the pen lands. @default true */
  start?: boolean;
  /** A light tap when the pad is cleared. @default true */
  clear?: boolean;
};

/** Every built-in string, so the pad can be translated. */
export type SignaturePadMessages = {
  /** The spoken name of the pad. */
  label: string;
  /** The hint under the baseline. */
  hint: string;
  /** The spoken value with no ink. */
  empty: string;
  /** The spoken value with ink. */
  signed: string;
  /** The name of the clear action, and its announcement. */
  clear: string;
  cleared: string;
  /** The name of the undo action, and its announcement. */
  undo: string;
  undone: string;
};

export const SIGNATURE_PAD_MESSAGES: SignaturePadMessages = {
  label: 'Signature',
  hint: 'Sign here',
  empty: 'Not signed',
  signed: 'Signed',
  clear: 'Clear signature',
  cleared: 'Signature cleared',
  undo: 'Undo last stroke',
  undone: 'Last stroke removed',
};

/** How many points the pen gathers before it hands them to React as a finished piece. */
export const INK_CHUNK = 24;

const NO_STROKES: SignatureStroke[] = [];
const NO_POINTS: number[] = [];

export type UseSignaturePadOptions = {
  value?: SignatureStroke[];
  defaultValue?: SignatureStroke[];
  onChange?: (strokes: SignatureStroke[]) => void;
  onBegin?: () => void;
  onEnd?: (stroke: SignatureStroke) => void;
  ink: InkOptions;
  /** The pad's size, so ink stays inside it. */
  width: number;
  height: number;
  disabled: boolean;
  readOnly: boolean;
  haptics: boolean | SignaturePadHaptics | undefined;
  messages: SignaturePadMessages;
  testID?: string;
};

/**
 * The signature pad's state. The pen gathers points on the UI thread and draws them there; React
 * hears about a piece of the stroke every `INK_CHUNK` points, and the whole stroke when the pen lifts.
 */
export function useSignaturePad({
  value,
  defaultValue,
  onChange,
  onBegin,
  onEnd,
  ink,
  width,
  height,
  disabled,
  readOnly,
  haptics,
  messages,
  testID,
}: UseSignaturePadOptions) {
  const [strokes, setStrokes] = useControllableState({
    value,
    defaultValue: defaultValue ?? NO_STROKES,
    onChange,
  });
  const parts =
    haptics === false
      ? { start: false, clear: false }
      : { start: true, clear: true, ...(haptics === true ? {} : haptics) };
  const startHaptics = useHaptics(parts.start);
  const clearHaptics = useHaptics(parts.clear);
  const { minWidth, maxWidth, thinning } = ink;

  /** Finished pieces of the stroke being drawn, as static paths. */
  const [chunks, setChunks] = useState<string[]>([]);
  /** Bumped when a stroke ends, so the pen's own layer is wiped after React has drawn the stroke. */
  const [revision, setRevision] = useState(0);
  const drawing = useRef<SignaturePoint[]>([]);

  /** The piece React already has, kept on screen until its static copy is drawn. */
  const tail = useSharedValue('');
  /** The piece the pen is drawing now. */
  const head = useSharedValue('');
  const pending = useSharedValue<number[]>(NO_POINTS);
  const active = useSharedValue(false);
  const startedAt = useSharedValue(0);
  const lastX = useSharedValue(0);
  const lastY = useSharedValue(0);
  const lastT = useSharedValue(0);
  const lastWidth = useSharedValue(0);

  const latest = useRef({ strokes, setStrokes, onBegin, onEnd });
  useEffect(() => {
    latest.current = { strokes, setStrokes, onBegin, onEnd };
  });
  useEffect(() => {
    // The stroke is now a static path, so the pen's layer can go, unless the pen is down again.
    if (active.get()) return;
    tail.set('');
    head.set('');
  }, [revision, active, tail, head]);

  const callbacks = useMemo(
    () => ({
      begin: () => {
        drawing.current = [];
        startHaptics.selection();
        latest.current.onBegin?.();
      },
      flush: (flat: number[], piece: string) => {
        drawing.current.push(...pointsFrom(flat));
        setChunks((current) => [...current, piece]);
      },
      finish: (flat: number[], success: boolean) => {
        const points = [...drawing.current, ...pointsFrom(flat)];
        drawing.current = [];
        setChunks([]);
        setRevision((current) => current + 1);
        // A cancelled touch leaves no ink; a tap leaves a dot.
        if (!success || points.length === 0) return;
        const stroke = { points };
        latest.current.setStrokes([...latest.current.strokes, stroke]);
        latest.current.onEnd?.(stroke);
      },
    }),
    [startHaptics],
  );

  /* eslint-disable react-hooks/refs, react-hooks/purity -- the gesture only registers callbacks that run on touches, never during render: they read the latest props and the clock then (the slider's pattern). */
  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!disabled && !readOnly)
        .minDistance(0)
        .withTestId(testID ? `${testID}-pan` : 'signature-pan')
        .onBegin((event) => {
          const x = Math.max(0, Math.min(width, event.x));
          const y = Math.max(0, Math.min(height, event.y));
          const rest = inkRest(minWidth, maxWidth);
          active.set(true);
          startedAt.set(Date.now());
          lastX.set(x);
          lastY.set(y);
          lastT.set(0);
          lastWidth.set(rest);
          tail.set('');
          head.set(inkDot(x, y, rest / 2));
          pending.set([x, y, 0]);
          scheduleOnRN(callbacks.begin);
        })
        .onUpdate((event) => {
          const x = Math.max(0, Math.min(width, event.x));
          const y = Math.max(0, Math.min(height, event.y));
          const distance = Math.hypot(x - lastX.get(), y - lastY.get());
          if (distance < INK_GAP) return;
          const t = Date.now() - startedAt.get();
          const next = inkWidth(
            lastWidth.get(),
            distance,
            t - lastT.get(),
            minWidth,
            maxWidth,
            thinning,
          );
          const piece =
            head.get() + inkSegment(lastX.get(), lastY.get(), lastWidth.get() / 2, x, y, next / 2);
          const gathered = [...pending.get(), x, y, t];
          lastX.set(x);
          lastY.set(y);
          lastT.set(t);
          lastWidth.set(next);
          if (gathered.length < INK_CHUNK * 3) {
            head.set(piece);
            pending.set(gathered);
            return;
          }
          // Hand a finished piece to React, and keep it on screen until React has drawn it.
          tail.set(piece);
          head.set('');
          pending.set(NO_POINTS);
          scheduleOnRN(callbacks.flush, gathered, piece);
        })
        .onFinalize((_event, success) => {
          if (!active.get()) return;
          active.set(false);
          const rest = pending.get();
          pending.set(NO_POINTS);
          scheduleOnRN(callbacks.finish, rest, success);
        }),
    [
      disabled,
      readOnly,
      testID,
      width,
      height,
      minWidth,
      maxWidth,
      thinning,
      callbacks,
      active,
      startedAt,
      lastX,
      lastY,
      lastT,
      lastWidth,
      tail,
      head,
      pending,
    ],
  );
  /* eslint-enable react-hooks/refs, react-hooks/purity */

  const live = useAnimatedProps(() => ({ d: tail.get() + head.get() }));

  const clear = useCallback(() => {
    if (strokes.length === 0) return;
    clearHaptics.impact('light');
    setStrokes([]);
    AccessibilityInfo.announceForAccessibility(messages.cleared);
  }, [strokes, setStrokes, clearHaptics, messages]);
  const undo = useCallback(() => {
    if (strokes.length === 0) return;
    setStrokes(strokes.slice(0, -1));
    AccessibilityInfo.announceForAccessibility(messages.undone);
  }, [strokes, setStrokes, messages]);

  const paths = useMemo(
    () => strokes.map((stroke) => strokePath(stroke, { minWidth, maxWidth, thinning })),
    [strokes, minWidth, maxWidth, thinning],
  );
  const empty = strokes.length === 0;
  const locked = disabled || readOnly;
  const accessibility = useMemo(
    () => ({
      accessible: true,
      accessibilityRole: 'image' as const,
      accessibilityLabel: messages.label,
      accessibilityValue: { text: empty ? messages.empty : messages.signed },
      accessibilityState: { disabled },
      accessibilityActions:
        locked || empty
          ? []
          : [
              { name: 'clear', label: messages.clear },
              { name: 'undo', label: messages.undo },
            ],
      onAccessibilityAction: (event: AccessibilityActionEvent) => {
        if (locked) return;
        if (event.nativeEvent.actionName === 'clear') clear();
        if (event.nativeEvent.actionName === 'undo') undo();
      },
    }),
    [messages, empty, disabled, locked, clear, undo],
  );

  return { strokes, paths, chunks, live, gesture, empty, clear, undo, accessibility };
}
