// swipeui:split-button@1.1.1
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, I18nManager, Platform, StyleSheet, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  LayoutAnimationConfig,
} from 'react-native-reanimated';
import { GestureDetector } from 'react-native-gesture-handler';
import { useCSSVariable } from 'uniwind';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import { ThemeMaterialScope } from '@/components/swipeui/lib/theme';
import { buttonRadiusClass, useButtonGlass } from '@/components/swipeui/ui/button-styles';
import { cn } from '@/components/swipeui/lib/cn';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { Menu } from '@/components/swipeui/overlay/menu';
import {
  Button,
  buttonVariants,
  buttonColorVariables,
  BUTTON_ICON_SIZE,
  BUTTON_PALETTE,
  resolveButtonStyle,
  withAlpha,
} from '@/components/swipeui/ui/button';
import type { ButtonIcon, ButtonIconProps, ButtonProps } from '@/components/swipeui/ui/button';
import { IconMorph } from '@/components/swipeui/ui/icon-morph';
import { Text } from '@/components/swipeui/ui/text';
import { TextMorph } from '@/components/swipeui/ui/text-morph';
import { useSplitButtonGesture } from '@/components/swipeui/ui/use-split-button';

export type SplitButtonAction = {
  /** Unique stable action identity. */ id: string;
  /** Visible and spoken action label. */ label: string;
  /** Leading icon or a render function receiving label color and size. @default undefined */ icon?: ButtonIcon;
  /** Destructive menu label and remembered main tone. @default false */ destructive?: boolean;
  /** Prevents tap, drag, main and accessibility activation. @default false */ disabled?: boolean;
  /** Runs when chosen, and on subsequent main presses when remembered. @default undefined */ onSelect?: () => void;
};
export type SplitButtonHaptics = {
  /** Impact on main press and selection. @default true */ press?: boolean;
  /** Medium impact when the menu opens. @default true */ menu?: boolean;
  /** Selection tick on each new enabled drag target. @default true */ drag?: boolean;
};
export type SplitButtonProps = Pick<
  ButtonProps,
  | 'variant'
  | 'tone'
  | 'size'
  | 'shape'
  | 'block'
  | 'highlight'
  | 'glow'
  | 'pressEffect'
  | 'labelMorph'
  | 'disabledStyle'
  | 'textClassName'
  | 'loadingLabel'
  | 'loadingPlacement'
> & {
  /** Main label before a remembered choice. */ label: string;
  /** Main leading icon or color/size render function. @default undefined */ icon?: ButtonIcon;
  /** Runs the original main action. The caller owns async loading and results. @default undefined */ onPress?: () => void;
  /** Alternatives with stable unique ids; disabled actions stay visible. */ actions: readonly SplitButtonAction[];
  /** Reports each chosen alternative, including remembered main presses. @default undefined */ onSelect?: (
    id: string,
  ) => void;
  /** Controlled remembered action id; requires rememberLast to display. @default undefined */ value?: string;
  /** Initial uncontrolled remembered action id. @default undefined */ defaultValue?: string;
  /** Reports a new remembered choice; choosing the same id does not repeat it. @default undefined */ onValueChange?: (
    id: string,
  ) => void;
  /** Make an alternative the main label, icon and handler after selection. @default false */ rememberLast?: boolean;
  /** Long press the main half to open alternatives. @default true */ menuOnLongPress?: boolean;
  /** From that hold, drag onto a measured row and release to choose. @default true */ dragToSelect?: boolean;
  /** Hold threshold in milliseconds (content timing). @default 500 */ longPressDelay?: number;
  /** Hairline between the halves, in their label color. @default true */ divider?: boolean;
  /** Animate down/up chevron geometry; false swaps endpoints. @default true */ chevronMorph?: boolean;
  /** Preferred menu width, clamped to the safe viewport. @default 240 */ menuWidth?: number;
  /** Busy main half only; alternatives stay available. @default false */ loading?: boolean;
  /** Disable both halves and all activation paths. @default false */ disabled?: boolean;
  /** Global feedback switch or independent press/menu/drag switches. @default true */ haptics?:
    boolean | SplitButtonHaptics;
  /** Shared motion override. Reduce Motion preserves fades and removes travel. @default inherited */ motion?: MotionOverride;
  /** Main spoken name; remembered actions use their current label. @default label */ accessibilityLabel?: string;
  /** Localized more-actions suffix appended to the current main name. @default 'more actions' */ moreActionsLabel?: string;
  /** Root classes, merged after Button surface classes. @default undefined */ className?: string;
  /** Root style escape hatch. @default undefined */ style?: StyleProp<ViewStyle>;
  /** Root identifier; parts append -main, -menu-trigger, -divider and -chevron. @default undefined */ testID?: string;
};

/** A default action joined to a stable menu anchor, with hold-drag alternatives and optional memory. */
export function SplitButton({
  label,
  icon,
  onPress,
  actions,
  onSelect,
  value,
  defaultValue,
  onValueChange,
  rememberLast = false,
  menuOnLongPress = true,
  dragToSelect = true,
  longPressDelay = 500,
  divider = true,
  chevronMorph = true,
  menuWidth = 240,
  variant = 'solid',
  tone,
  size = 'md',
  shape = 'preset',
  block = false,
  highlight = true,
  glow = false,
  pressEffect = 'both',
  labelMorph = 'fade',
  disabledStyle = 'muted',
  textClassName,
  loadingLabel,
  loadingPlacement = 'start',
  loading = false,
  disabled = false,
  haptics = true,
  motion: override,
  accessibilityLabel,
  moreActionsLabel = 'more actions',
  className,
  style,
  testID,
}: SplitButtonProps) {
  if (new Set(actions.map((action) => action.id)).size !== actions.length)
    throw new RangeError('SplitButton requires unique action identifiers.');
  if (!Number.isFinite(longPressDelay) || longPressDelay < 0)
    throw new RangeError('SplitButton longPressDelay must be non-negative.');
  const reportValue = useCallback(
    (next: string | undefined) => {
      if (next !== undefined) onValueChange?.(next);
    },
    [onValueChange],
  );
  const [selected, setSelected] = useControllableState<string | undefined>({
    value,
    defaultValue,
    onChange: reportValue,
  });
  const current = rememberLast ? actions.find((action) => action.id === selected) : undefined;
  const name = current?.label ?? accessibilityLabel ?? label;
  const displayedLabel = current?.label ?? label;
  const previousLabel = useRef(displayedLabel);
  useEffect(() => {
    if (previousLabel.current !== displayedLabel)
      AccessibilityInfo.announceForAccessibility(displayedLabel);
    previousLabel.current = displayedLabel;
  }, [displayedLabel]);
  const [open, setOpen] = useState(false);
  const openRef = useRef(false);
  const [openedByHold, setOpenedByHold] = useState(false);
  const pressFeedback = useHaptics(typeof haptics === 'object' ? (haptics.press ?? true) : haptics);
  const menuFeedback = useHaptics(typeof haptics === 'object' ? (haptics.menu ?? true) : haptics);
  const dragFeedback = useHaptics(typeof haptics === 'object' ? (haptics.drag ?? true) : haptics);
  const morph = useMotion('morph', override);
  const noScale = useMemo<MotionOverride>(
    () =>
      typeof override === 'string'
        ? { feel: override, pressScale: 1 }
        : { ...override, pressScale: 1 },
    [override],
  );
  const select = useCallback(
    (id: string) => {
      const action = actions.find((entry) => entry.id === id);
      if (disabled || !action || action.disabled) return;
      openRef.current = false;
      setOpen(false);
      if (rememberLast) {
        setSelected(id);
      }
      pressFeedback.impact();
      action.onSelect?.();
      onSelect?.(id);
    },
    [actions, disabled, onSelect, pressFeedback, rememberLast, setSelected],
  );
  const changeOpen = useCallback(
    (next: boolean) => {
      if (next && (disabled || !actions.some((action) => !action.disabled))) return;
      const previous = openRef.current;
      openRef.current = next;
      if (next) setOpenedByHold(false);
      setOpen(next);
      if (next && !previous) menuFeedback.impact('medium');
    },
    [actions, disabled, menuFeedback],
  );
  const openHeld = useCallback(() => {
    changeOpen(true);
    setOpenedByHold(true);
  }, [changeOpen]);
  const drag = useSplitButtonGesture({
    enabled:
      menuOnLongPress &&
      dragToSelect &&
      !disabled &&
      !loading &&
      !current?.disabled &&
      actions.some((action) => !action.disabled),
    delay: longPressDelay,
    onOpen: openHeld,
    onSelect: select,
    onCross: dragFeedback.selection,
    testID,
  });
  const part = useCallback(
    (suffix: string) => (testID ? `${testID}-${suffix}` : undefined),
    [testID],
  );
  const { gesture, resetPress, consumePress, wasConsumed } = drag;
  const activeTone = current?.destructive ? 'destructive' : tone;
  const options = { variant, tone: activeTone, size, shape, disabled, disabledStyle };
  const { surface, ink } = useButtonGlass(options, !disabled);
  const variables = buttonColorVariables(ink);
  const [color, fillColor] = useCSSVariable([variables.label, variables.fill]);
  const solid = resolveButtonStyle(variant, activeTone).style === 'solid';
  const glowColor = glow && solid && !disabled ? withAlpha(fillColor, 0.45) : undefined;
  const radii = useCSSVariable([
    '--radius-control',
    '--radius-sm',
    '--radius-md',
    '--radius-lg',
    '--radius-xl',
  ]);
  const [control, ...scale] = radii;
  const demoRadius = useCSSVariable('--radius-demo-action');
  const named: Record<string, unknown> = {
    '--radius-sm': scale[0],
    '--radius-md': scale[1],
    '--radius-lg': scale[2],
    '--radius-xl': scale[3],
  };
  const readRadius = (raw: unknown): number | undefined => {
    if (typeof raw === 'number') return raw;
    if (typeof raw !== 'string') return undefined;
    const reference = /^var\((--radius-(?:sm|md|lg|xl))\)$/.exec(raw.trim())?.[1];
    if (reference) return readRadius(named[reference]);
    const points = /^(\d+(?:\.\d+)?)px$/.exec(raw.trim())?.[1];
    return points ? Number(points) : undefined;
  };
  const radius =
    shape === 'pill'
      ? 9999
      : shape === 'square'
        ? 0
        : readRadius(shape === 'demo' ? demoRadius : control);
  const inset = variant === 'outline' ? 1 : 0;
  const innerRadius = radius === undefined ? undefined : Math.max(0, radius - inset);
  // The outer surface owns the perimeter. Each half clips to matching outer corners, with square joined edges.
  const rtl = I18nManager.isRTL;
  const mainCorners = useMemo(
    () =>
      rtl
        ? { borderTopLeftRadius: 0, borderBottomLeftRadius: 0 }
        : { borderTopRightRadius: 0, borderBottomRightRadius: 0 },
    [rtl],
  );
  const menuActions = useMemo(
    () =>
      actions.map(({ id, label: text, icon: itemIcon, disabled: blocked, destructive }) => ({
        id,
        label: text,
        icon: itemIcon,
        disabled: blocked,
        destructive,
      })),
    [actions],
  );
  const mainIcon = current?.icon ?? icon;
  const animatedIcon = useCallback(
    (props: ButtonIconProps) =>
      mainIcon == null ? null : (
        <LayoutAnimationConfig skipEntering skipExiting>
          <Animated.View
            key={current?.id ?? 'main'}
            entering={FadeIn.duration(morph.fade.duration)}
            exiting={FadeOut.duration(morph.exit.duration)}
          >
            {typeof mainIcon === 'function' ? mainIcon(props) : mainIcon}
          </Animated.View>
        </LayoutAnimationConfig>
      ),
    [current?.id, mainIcon, morph],
  );
  const canOpen = !disabled && actions.some((action) => !action.disabled);
  // Preserve the exact detector subtree while opening/hovering changes the menu. RNGH otherwise
  // reconfigures its native recognizer mid-hold; the browser's captured pointer masks that interruption.
  const main = useMemo(
    () => (
      <GestureDetector gesture={gesture}>
        <View className={cn('min-w-0 shrink', block && 'flex-1')}>
          <Button
            variant={ink.variant}
            tone={ink.tone}
            size={size}
            shape={shape}
            highlight={false}
            glow={false}
            pressEffect={pressEffect}
            labelMorph="none"
            disabledStyle={disabledStyle}
            textClassName={textClassName}
            leadingIcon={mainIcon != null ? animatedIcon : undefined}
            loading={loading}
            loadingLabel={loadingLabel}
            loadingPlacement={loadingPlacement}
            disabled={disabled || current?.disabled}
            motion={override}
            haptics={false}
            accessibilityLabel={loading && loadingLabel ? loadingLabel : name}
            accessibilityActions={actions
              .filter((action) => !action.disabled)
              .map((action) => ({ name: `action:${action.id}`, label: action.label }))}
            onAccessibilityAction={(event) => {
              if (!loading) select(event.nativeEvent.actionName.replace(/^action:/, ''));
            }}
            onPressIn={resetPress}
            onPress={() => {
              if (wasConsumed()) return;
              if (current) select(current.id);
              else {
                pressFeedback.impact();
                onPress?.();
              }
            }}
            onLongPress={
              menuOnLongPress && !dragToSelect && canOpen
                ? () => {
                    consumePress();
                    openHeld();
                  }
                : undefined
            }
            delayLongPress={longPressDelay}
            className="min-w-0 overflow-hidden border-0 bg-transparent opacity-100 disabled:opacity-100"
            style={{ borderRadius: innerRadius, ...mainCorners }}
            testID={part('main')}
          >
            <View className="min-w-0 shrink items-center">
              <LayoutAnimationConfig skipEntering skipExiting>
                <Animated.View
                  key={labelMorph !== 'fade' ? 'label' : (current?.label ?? label)}
                  entering={
                    labelMorph !== 'fade'
                      ? undefined
                      : morph.reduced
                        ? FadeIn.duration(morph.fade.duration)
                        : FadeInDown.springify()
                            .duration(morph.spring.duration)
                            .dampingRatio(morph.spring.dampingRatio)
                            .withInitialValues({ opacity: 0, transform: [{ translateY: 8 }] })
                  }
                  exiting={
                    labelMorph !== 'fade' ? undefined : FadeOut.duration(morph.exit.duration)
                  }
                >
                  {labelMorph === 'characters' ? (
                    <TextMorph wrap={false} text={current?.label ?? label} motion={override} />
                  ) : (
                    <Text numberOfLines={1} ellipsizeMode="clip">
                      {current?.label ?? label}
                    </Text>
                  )}
                </Animated.View>
              </LayoutAnimationConfig>
              {rememberLast
                ? [label, ...actions.map((action) => action.label)]
                    .filter(
                      (text, index, list) =>
                        text !== (current?.label ?? label) && list.indexOf(text) === index,
                    )
                    .map((text) => (
                      <Text
                        key={text}
                        numberOfLines={1}
                        accessible={false}
                        accessibilityElementsHidden
                        importantForAccessibility="no"
                        style={{ height: 0, opacity: 0 }}
                      >
                        {text}
                      </Text>
                    ))
                : null}
            </View>
          </Button>
        </View>
      </GestureDetector>
    ),
    [
      ink.variant,
      ink.tone,
      actions,
      animatedIcon,
      block,
      canOpen,
      consumePress,
      current,
      disabled,
      disabledStyle,
      dragToSelect,
      gesture,
      innerRadius,
      label,
      labelMorph,
      loading,
      loadingLabel,
      loadingPlacement,
      longPressDelay,
      mainCorners,
      mainIcon,
      menuOnLongPress,
      morph,
      name,
      onPress,
      openHeld,
      override,
      part,
      pressEffect,
      pressFeedback,
      rememberLast,
      resetPress,
      select,
      shape,
      size,
      textClassName,
      wasConsumed,
    ],
  );
  return (
    <View
      testID={testID}
      className={cn(
        buttonVariants({ ...options, block }),
        'relative p-0 self-start',
        variant === 'outline' && 'border-0',
        block && 'self-stretch',
        className,
      )}
      style={[glowColor ? { boxShadow: `0px 8px 20px -6px ${glowColor}` } : undefined, style]}
    >
      {surface}
      <View className={cn('min-w-0 max-w-full flex-row items-stretch', block && 'flex-1')}>
        <ThemeMaterialScope material={surface ? 'solid' : undefined}>{main}</ThemeMaterialScope>

        {divider ? (
          <View
            pointerEvents="none"
            testID={part('divider')}
            style={{
              width: StyleSheet.hairlineWidth,
              alignSelf: 'stretch',
              marginVertical: 12,
              opacity: 0.2,
              backgroundColor: typeof color === 'string' ? color : undefined,
            }}
          />
        ) : null}
        <Menu
          engine="javascript"
          triggerLabel={`${name}, ${moreActionsLabel}`}
          trigger={
            <IconMorph
              name="chevron-down-up"
              state={open && canOpen}
              effects={false}
              size={BUTTON_ICON_SIZE[size]}
              color={typeof color === 'string' ? color : undefined}
              motion={chevronMorph ? override : 'none'}
              testID={part('chevron')}
            />
          }
          triggerClassName={cn(
            'min-w-11 flex-1 items-center justify-center overflow-hidden disabled:opacity-100',
            size === 'sm' && '-my-1',
            buttonRadiusClass(shape),
          )}
          className={cn('shrink-0', size === 'sm' && 'h-control-sm')}
          width={menuWidth}
          align={I18nManager.isRTL ? 'start' : 'end'}
          actions={menuActions}
          onSelect={select}
          open={open && canOpen}
          onOpenChange={changeOpen}
          disabled={!canOpen}
          haptics={false}
          motion={openedByHold ? 'none' : override}
          triggerMotion={noScale}
          presentation="inline"
          // Native focus takes over after the held touch ends. Inline presentation keeps
          // the same panel mounted through that handoff; the browser retains its modal path.
          modal={Platform.OS === 'web' || !drag.holding}
          activeAction={drag.hover}
          onActionFramesChange={drag.updateFrames}
          testID={part('menu')}
        />
      </View>
      {highlight && solid && !disabled ? (
        <View
          pointerEvents="none"
          testID={part('highlight')}
          className={cn('absolute inset-0', shape === 'pill' ? 'rounded-full' : 'rounded-control')}
          style={{
            borderWidth: 1,
            borderColor: 'transparent',
            borderTopColor: BUTTON_PALETTE.highlight,
          }}
        />
      ) : null}
      {variant === 'outline' ? (
        <View
          pointerEvents="none"
          className={cn(buttonVariants(options), 'absolute inset-0 min-h-0 p-0 opacity-100')}
        />
      ) : null}
    </View>
  );
}
