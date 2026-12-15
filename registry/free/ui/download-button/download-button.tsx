// swipeui:download-button@2.1.1
import { useEffect } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import Animated, {
  LayoutAnimationConfig,
  LinearTransition,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useCSSVariable } from 'uniwind';
import { Button, buttonColorVariables, BUTTON_ICON_SIZE } from '@/components/swipeui/ui/button';
import type { ButtonProps } from '@/components/swipeui/ui/button';
import { IconMorph } from '@/components/swipeui/ui/icon-morph';
import { Text } from '@/components/swipeui/ui/text';
import { useButtonGlass } from '@/components/swipeui/ui/button-styles';
import { cn } from '@/components/swipeui/lib/cn';
import { useMotion } from '@/components/swipeui/lib/motion';
import { useDownloadButton } from '@/components/swipeui/ui/use-download-button';
import type { DownloadOptions } from '@/components/swipeui/ui/use-download-button';
export type { DownloadStatus } from '@/components/swipeui/ui/use-download-button';
const Ring = Animated.createAnimatedComponent(Circle);
export type DownloadButtonProps = Omit<
  ButtonProps,
  'children' | 'onPress' | 'loading' | 'haptics'
> &
  DownloadOptions & {
    /** Independent words for every lifecycle. @default Get / Waiting / Stop download / Success / Retry */
    labels?: Partial<Record<'idle' | 'waiting' | 'downloading' | 'done' | 'failed', string>>;
    /** Fold the label into a circular transfer control. @default true */
    fold?: boolean;
    /** Animate progress-ring changes on the number role. @default true */
    progressMotion?: boolean;
  };
/** A compact transfer intent control with a determinate ring and real stop action. */
export function DownloadButton({
  status: controlled,
  defaultStatus,
  onStatusChange,
  progress: input,
  onStart,
  onStop,
  onOpen,
  onRetry,
  disabled,
  haptics,
  announceProgress,
  labels,
  fold = true,
  progressMotion = true,
  size = 'md',
  variant = 'tinted',
  tone,
  motion,
  className,
  style,
  testID,
  ...props
}: DownloadButtonProps) {
  const { status, progress, activate } = useDownloadButton({
    status: controlled,
    defaultStatus,
    onStatusChange,
    progress: input,
    onStart,
    onStop,
    onOpen,
    onRetry,
    disabled,
    haptics,
    announceProgress,
  });
  const words = {
    idle: 'Get',
    waiting: 'Waiting',
    downloading: 'Stop download',
    done: 'Success',
    failed: 'Retry',
    ...labels,
  };
  const morph = useMotion('morph', motion);
  const number = useMotion('number', motion);
  const arc = useSharedValue(progress);
  const result = status === 'done' || status === 'failed';
  const completed = status === 'done' && !onOpen;
  const currentVariant = result ? 'tinted' : variant;
  const currentTone = status === 'done' ? 'success' : status === 'failed' ? 'destructive' : tone;
  const { ink: inkOptions } = useButtonGlass(
    {
      variant: currentVariant,
      tone: currentTone,
      disabled,
      disabledStyle: props.disabledStyle,
    },
    !disabled,
  );
  const vars = buttonColorVariables(inkOptions);
  const ink = String(useCSSVariable(vars.label) ?? 'currentColor');
  useEffect(() => {
    arc.set(
      withTiming(progress, progressMotion ? number.timing : { ...number.timing, duration: 0 }),
    );
  }, [progress, progressMotion, number, arc]);
  const ring = useAnimatedProps(() => ({ strokeDashoffset: 100 * (1 - arc.get()) }));
  const compact = fold && status === 'downloading';
  return (
    <LayoutAnimationConfig skipEntering skipExiting>
      <Button
        {...props}
        testID={testID}
        size={size}
        variant={currentVariant}
        tone={currentTone}
        shape={compact ? 'pill' : props.shape}
        className={cn(
          compact && 'px-0',
          !disabled && completed && 'opacity-100 disabled:opacity-100',
          className,
        )}
        style={[compact ? { width: { sm: 36, md: 44, lg: 52 }[size] } : undefined, style]}
        layout={LinearTransition.springify()
          .duration(morph.spring.duration)
          .dampingRatio(morph.spring.dampingRatio)}
        glassStatus={!disabled && completed ? 'success' : undefined}
        disabled={disabled || completed}
        disabledStyle={!disabled && completed ? 'dim' : props.disabledStyle}
        singleLine
        loading={status === 'waiting'}
        loadingLabel={words.waiting}
        haptics={false}
        motion={motion}
        onPress={activate}
        accessibilityRole={status === 'downloading' ? 'progressbar' : 'button'}
        accessibilityLabel={props.accessibilityLabel ?? words[status]}
        accessibilityValue={
          status === 'downloading'
            ? { min: 0, max: 100, now: Math.round(progress * 100) }
            : undefined
        }
        accessibilityActions={
          status === 'downloading' ? [{ name: 'stop', label: words.downloading }] : undefined
        }
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'stop') activate();
        }}
      >
        {status === 'downloading' ? (
          <View className="items-center justify-center">
            <Svg
              width={BUTTON_ICON_SIZE[size] + 12}
              height={BUTTON_ICON_SIZE[size] + 12}
              viewBox="0 0 40 40"
            >
              <Circle
                cx={20}
                cy={20}
                r={16}
                stroke={ink}
                opacity={0.15}
                strokeWidth={2}
                fill="none"
              />
              <Ring
                cx={20}
                cy={20}
                r={16}
                stroke={ink}
                strokeWidth={2}
                fill="none"
                strokeDasharray="100 100"
                animatedProps={ring}
                rotation={-90}
                origin="20,20"
                testID={testID ? `${testID}-ring` : undefined}
              />
              <Rect x={15} y={15} width={10} height={10} rx={2} fill={ink} />
            </Svg>
            {!compact && <Text>{words.downloading}</Text>}
          </View>
        ) : (
          <View className="flex-row items-center gap-2">
            {result ? (
              <IconMorph
                name={status === 'failed' ? 'plus-close' : 'plus-check'}
                state
                color={ink}
                size={BUTTON_ICON_SIZE[size]}
                motion={motion}
                testID={testID ? `${testID}-result-icon` : undefined}
              />
            ) : (
              <Svg
                width={BUTTON_ICON_SIZE[size]}
                height={BUTTON_ICON_SIZE[size]}
                viewBox="0 0 24 24"
                accessible={false}
                testID={testID ? `${testID}-download-icon` : undefined}
              >
                <Path
                  d="M12 3v13m-6-6 6 6 6-6M5 21h14"
                  fill="none"
                  stroke={ink}
                  strokeWidth={1.75}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            )}
            <Text className="shrink" numberOfLines={1} ellipsizeMode="clip">
              {words[status]}
            </Text>
          </View>
        )}
      </Button>
    </LayoutAnimationConfig>
  );
}
