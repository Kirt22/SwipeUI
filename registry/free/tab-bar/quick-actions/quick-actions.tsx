// swipeui:quick-actions@1.0.1
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import type { SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cn } from '@/components/swipeui/lib/cn';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { Pressable } from '@/components/swipeui/ui/pressable';
import { Spinner } from '@/components/swipeui/ui/spinner';
import { Text } from '@/components/swipeui/ui/text';
import { Sheet } from '@/components/swipeui/sheet/sheet';
import type { SheetEngine, SheetSnapPoint } from '@/components/swipeui/sheet/sheet';

/** One quick action, in a menu or a sheet. */
export type TabBarQuickAction = {
  /** Stable, unique identifier. */
  key: string;
  /** The visible and spoken name. */
  label: string;
  /** An icon before the label. */
  icon?: ReactNode;
  /** Shows the action but stops it from running. */
  disabled?: boolean;
  /** Runs the action. Return a promise to show progress; a rejection keeps the menu open so it can be retried. */
  onPress: () => void | Promise<void>;
};

/** The built-in wording of a list of quick actions. */
export type QuickActionMessages = {
  /**
   * The label a failed action shows in place of its own.
   * @default 'Retry'
   */
  retry?: string;
  /**
   * What a screen reader announces when an action fails.
   * @default (label) => `${label} failed. Try again.`
   */
  failed?: (label: string) => string;
};

/** Two crossed strokes in the destructive colour, for an action that failed. */
function FailedMark() {
  return (
    <View className="size-4 items-center justify-center">
      <View
        className="absolute h-0.5 w-3.5 rounded-full bg-destructive"
        style={{ transform: [{ rotate: '45deg' }] }}
      />
      <View
        className="absolute h-0.5 w-3.5 rounded-full bg-destructive"
        style={{ transform: [{ rotate: '-45deg' }] }}
      />
    </View>
  );
}

export type QuickActionRowProps = {
  /** The action the row runs. */
  action: TabBarQuickAction;
  /** The row's place in the list, which staggers its arrival. */
  index: number;
  /** The menu's bloom, 0 to 1; the row arrives near its end. Leave it out for a row that is simply there. */
  progress?: SharedValue<number>;
  /** Shows progress in this row while its action runs. */
  pending: boolean;
  /** Disables the row while any action runs. */
  busy: boolean;
  /** Turns the row into a retry after its action failed. */
  failed: boolean;
  /** The retry label. */
  retry: string;
  /** Plays a light tap on press. */
  haptics: boolean;
  /**
   * `center` for the glass menu, `start` for a full-width list such as a sheet.
   * @default 'center'
   */
  align?: 'center' | 'start';
  motion?: MotionOverride;
  testID?: string;
  onPress: () => void;
};

/**
 * One quick action: its icon and label, a spinner while it runs, and a cross and "Retry" in
 * the destructive tone when it failed. Rows arrive one after another as the menu springs open.
 */
export function QuickActionRow({
  action,
  index,
  progress,
  pending,
  busy,
  failed,
  retry,
  haptics,
  align = 'center',
  motion,
  testID,
  onPress,
}: QuickActionRowProps) {
  // Rows arrive once the drop has bloomed into the menu, one after another. They are not glass, so they can fade.
  const arrive = useAnimatedStyle(() => {
    if (!progress) return { opacity: 1, transform: [{ translateY: 0 }] };
    const shown = Math.min(1, Math.max(0, (progress.get() - 0.55 - index * 0.06) / 0.35));
    return { opacity: shown, transform: [{ translateY: (1 - shown) * 6 }] };
  });
  return (
    <Animated.View style={arrive}>
      <Pressable
        accessibilityRole="menuitem"
        accessibilityLabel={failed ? `${retry}, ${action.label}` : action.label}
        accessibilityState={{ busy: pending }}
        disabled={action.disabled || busy}
        haptics={haptics}
        motion={motion}
        testID={testID}
        onPress={onPress}
        className={cn(
          'min-h-11 flex-row items-center gap-2 rounded-control px-3.5 py-2 active:bg-foreground/10',
          align === 'center' ? 'justify-center' : 'justify-start',
          failed && 'bg-destructive/10',
        )}
      >
        {pending ? (
          <Spinner size="small" diameter={16} label={action.label} />
        ) : failed ? (
          <FailedMark />
        ) : (
          action.icon
        )}
        <Text
          variant="subheadline"
          numberOfLines={1}
          className={cn(
            'shrink',
            align === 'center' && 'text-center',
            'font-medium',
            failed && 'font-semibold text-destructive',
          )}
        >
          {failed ? retry : action.label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

/**
 * Runs quick actions for a menu or sheet: one at a time, with the running action `pending`, a
 * rejected one `failed` (announced, and the list stays open for a retry), and `onDone` after a
 * success. Reopening the list resets it, and a completion from an earlier opening is ignored.
 */
export function useQuickActions({
  open,
  onDone,
  onActionError,
  messages,
}: {
  open: boolean;
  onDone: () => void;
  onActionError?: (error: unknown) => void;
  messages?: QuickActionMessages;
}) {
  const [pending, setPending] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const running = useRef(false);
  const generation = useRef(0);
  useEffect(() => {
    generation.current += 1;
    running.current = false;
    const revision = generation.current;
    void Promise.resolve().then(() => {
      if (generation.current === revision && !running.current) {
        setPending(null);
        setFailed(null);
      }
    });
    return () => {
      generation.current += 1;
    };
  }, [open]);

  const run = async (action: TabBarQuickAction) => {
    if (running.current || action.disabled) return;
    const currentGeneration = generation.current;
    running.current = true;
    setPending(action.key);
    setFailed(null);
    try {
      await action.onPress();
      if (generation.current === currentGeneration) onDone();
    } catch (error) {
      if (generation.current !== currentGeneration) return;
      setFailed(action.key);
      AccessibilityInfo.announceForAccessibility(
        messages?.failed ? messages.failed(action.label) : `${action.label} failed. Try again.`,
      );
      onActionError?.(error);
    } finally {
      if (generation.current === currentGeneration) {
        running.current = false;
        setPending(null);
      }
    }
  };
  return { pending, failed, running, run };
}

/** A quick-action row's height in the sheet, with its gap. */
const ROW_HEIGHT = 50;

export type QuickActionSheetBaseProps = {
  /** The quick actions. */
  actions: readonly TabBarQuickAction[];
  /** The sheet's title and spoken name. */
  label: string;
  /** Whether the sheet is open. */
  open: boolean;
  /** Called when the sheet asks to open or close. */
  onOpenChange: (open: boolean) => void;
  /** Called with the error when an action rejects. The row offers a retry. */
  onActionError?: (error: unknown) => void;
  /**
   * Plays a light tap on the actions.
   * @default true
   */
  haptics?: boolean;
  /** Local motion feel or spring override. @default the app feel */
  motion?: MotionOverride;
  /** The sheet gets `testID`, each action `${testID}-${key}`. */
  testID?: string;
};

export type QuickActionSheetProps = QuickActionSheetBaseProps & {
  /**
   * Where the sheet rests. Left out, it is just tall enough for the title and the actions.
   */
  snapPoints?: readonly SheetSnapPoint[];
  /**
   * `native` presents the platform's sheet (`@expo/ui`); `gorhom` draws it in JavaScript
   * (needs `SheetProvider`), as the free `sheet` item describes.
   * @default 'native'
   */
  engine?: SheetEngine;
  /** Replaces the built-in wording: the retry label and the failure announcement. */
  messages?: QuickActionMessages;
};

/**
 * Quick actions in a bottom sheet: the platform's own (`@expo/ui`, Liquid Glass on iOS 26,
 * Material 3 on Android) or gorhom's. An action that returns a promise shows progress in its row; if it
 * fails, the row turns into a retry and the sheet stays open.
 *
 * @example
 * <QuickActionSheet label="Create" open={open} onOpenChange={setOpen} actions={actions} />
 */
export function QuickActionSheet({
  actions,
  label,
  open,
  onOpenChange,
  onActionError,
  haptics = true,
  messages,
  motion,
  snapPoints,
  engine = 'native',
  testID,
}: QuickActionSheetProps) {
  const insets = useSafeAreaInsets();
  // The title, the rows and the home indicator: a native sheet without a snap point fills the screen.
  const fitted = 72 + actions.length * ROW_HEIGHT + insets.bottom;
  const quick = useQuickActions({
    open,
    onDone: () => onOpenChange(false),
    onActionError,
    messages,
  });
  const part = (suffix: string) => (testID ? `${testID}-${suffix}` : undefined);
  return (
    <Sheet
      engine={engine}
      open={open}
      onOpenChange={(next) => {
        // A running action keeps the sheet open until it settles.
        if (next || !quick.running.current) onOpenChange(next);
      }}
      title={label}
      snapPoints={snapPoints ?? [fitted]}
      testID={testID}
    >
      <View accessibilityRole="menu" accessibilityLabel={label} className="gap-0.5 pb-2">
        {actions.map((action) => (
          <QuickActionRow
            key={action.key}
            action={action}
            index={0}
            pending={quick.pending === action.key}
            busy={quick.pending !== null}
            failed={quick.failed === action.key}
            retry={messages?.retry ?? 'Retry'}
            haptics={haptics}
            motion={motion}
            align="start"
            testID={part(action.key)}
            onPress={() => {
              void quick.run(action);
            }}
          />
        ))}
      </View>
    </Sheet>
  );
}
