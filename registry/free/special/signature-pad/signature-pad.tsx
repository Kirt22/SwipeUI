// swipeui:signature-pad@1.0.0
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { ComponentRef, RefObject } from 'react';
import { View } from 'react-native';
import type { LayoutChangeEvent, StyleProp, ViewStyle } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';
import { cn } from '@/components/swipeui/lib/cn';
import { useMotion } from '@/components/swipeui/lib/motion';
import type { MotionOverride } from '@/components/swipeui/lib/motion';
import { Text } from '@/components/swipeui/ui/text';
import { toSvgPath } from '@/components/swipeui/special/signature-ink';
import type { SignatureStroke } from '@/components/swipeui/special/signature-ink';
import { SIGNATURE_PAD_MESSAGES, useSignaturePad } from '@/components/swipeui/special/use-signature-pad';
import type { SignaturePadHaptics, SignaturePadMessages } from '@/components/swipeui/special/use-signature-pad';

export {
  DEFAULT_INK,
  INK_EASE,
  INK_FAST,
  INK_GAP,
  inkDot,
  inkRest,
  inkSegment,
  inkWidth,
  pointsFrom,
  strokePath,
  toSvgPath,
} from '@/components/swipeui/special/signature-ink';
export type { InkOptions, SignaturePoint, SignatureStroke } from '@/components/swipeui/special/signature-ink';
export { INK_CHUNK, SIGNATURE_PAD_MESSAGES } from '@/components/swipeui/special/use-signature-pad';
export type { SignaturePadHaptics, SignaturePadMessages } from '@/components/swipeui/special/use-signature-pad';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** The pad's width before it has been measured, in points. */
const FALLBACK_WIDTH = 320;

/** What an image capture should produce. Adapters may ignore options they don't support. */
export type SignatureCaptureOptions = {
  /** @default 'png' */
  format?: 'png' | 'jpg';
  /** JPEG quality from 0 to 1. @default 1 */
  quality?: number;
  /** A temporary file's URI, or the image itself as text. @default 'tmpfile' */
  result?: 'tmpfile' | 'base64' | 'data-uri';
};

/**
 * Turns the pad into an image and resolves with its URI or data. SwipeUI ships no capture
 * dependency: pass your own, for example `(target, options) => captureRef(target, options)` with
 * react-native-view-shot.
 */
export type SignatureCaptureAdapter = (
  target: RefObject<ComponentRef<typeof View> | null>,
  options?: SignatureCaptureOptions,
) => Promise<string>;

/** What a ref to the pad can do. */
export type SignaturePadHandle = {
  /** Removes every stroke. */
  clear: () => void;
  /** Removes the last stroke. */
  undo: () => void;
  /** True when there is no ink. */
  isEmpty: () => boolean;
  /** The whole signature as one filled SVG path, in the pad's own points. */
  toSvgPath: () => string;
  /** An image of the pad through `captureAdapter`. Rejects when no adapter was given. */
  capture: (options?: SignatureCaptureOptions) => Promise<string>;
};

export type SignaturePadProps = {
  /** The strokes, when controlled. */
  value?: SignatureStroke[];
  /** The starting strokes when uncontrolled. @default [] */
  defaultValue?: SignatureStroke[];
  /** The strokes changed: a stroke ended, or the pad was cleared or undone. */
  onChange?: (strokes: SignatureStroke[]) => void;
  /** The pen landed. */
  onBegin?: () => void;
  /** The pen lifted, with the stroke it drew. */
  onEnd?: (stroke: SignatureStroke) => void;
  /** The thinnest the ink gets, at speed. In points. @default 1.5 */
  minWidth?: number;
  /** The thickest the ink gets, at rest. In points. @default 4.5 */
  maxWidth?: number;
  /** Thin the ink as the pen speeds up. Off draws a steady line. @default true */
  thinning?: boolean;
  /** Show the baseline and the "Sign here" hint, which fades when ink lands. @default true */
  guide?: boolean;
  /** The pad's height in points. It fills its parent's width. @default 180 */
  height?: number;
  /** The ink's colour. @default the foreground token */
  inkColor?: string;
  /** Draw the filled surface behind the ink. Turn it off to sign over other content. @default true */
  surface?: boolean;
  /** Show the signature dimmed and take no ink. @default false */
  disabled?: boolean;
  /** Show the signature as it is and take no ink. @default false */
  readOnly?: boolean;
  /** Makes the image for `capture()`. The pad adds no capture dependency of its own. */
  captureAdapter?: SignatureCaptureAdapter;
  /** Feedback, as a switch or per part. @default true */
  haptics?: boolean | SignaturePadHaptics;
  /** Built-in strings. @default English */
  messages?: Partial<SignaturePadMessages>;
  /** Local motion. @default the app feel */
  motion?: MotionOverride;
  /** Root classes. */
  className?: string;
  /** Root style. */
  style?: StyleProp<ViewStyle>;
  /** Root identifier; parts append `-ink`, `-stroke-<n>`, `-live`, `-guide` and `-hint`. */
  testID?: string;
};

/**
 * A pad you sign with a finger. The ink thins as the pen speeds up, strokes come back as data, and
 * a ref can clear, undo, return one SVG path or capture an image through your own adapter.
 */
export const SignaturePad = forwardRef<SignaturePadHandle, SignaturePadProps>(function SignaturePad(
  {
    value,
    defaultValue,
    onChange,
    onBegin,
    onEnd,
    minWidth = 1.5,
    maxWidth = 4.5,
    thinning = true,
    guide = true,
    height = 180,
    inkColor,
    surface = true,
    disabled = false,
    readOnly = false,
    captureAdapter,
    haptics,
    messages: messagesProp,
    motion,
    className,
    style,
    testID,
  },
  ref,
) {
  const messages = { ...SIGNATURE_PAD_MESSAGES, ...messagesProp };
  const [measured, setMeasured] = useState(0);
  const width = measured || FALLBACK_WIDTH;
  const target = useRef<ComponentRef<typeof View>>(null);
  const foreground = useCSSVariable('--color-foreground');
  const fill = inkColor ?? String(foreground);
  const pad = useSignaturePad({
    value,
    defaultValue,
    onChange,
    onBegin,
    onEnd,
    ink: { minWidth, maxWidth, thinning },
    width,
    height,
    disabled,
    readOnly,
    haptics,
    messages,
    testID,
  });
  const { strokes, clear, undo } = pad;
  const part = (name: string) => (testID ? `${testID}-${name}` : undefined);

  useImperativeHandle(
    ref,
    () => ({
      clear,
      undo,
      isEmpty: () => strokes.length === 0,
      toSvgPath: () => toSvgPath(strokes, { minWidth, maxWidth, thinning }),
      capture: (options) =>
        captureAdapter
          ? captureAdapter(target, options)
          : Promise.reject(new Error('SignaturePad: pass a captureAdapter to capture an image.')),
    }),
    [clear, undo, strokes, minWidth, maxWidth, thinning, captureAdapter],
  );

  // The hint fades as the first ink lands, and comes back when the pad is cleared.
  const overlay = useMotion('overlay', motion);
  const hinting = guide && pad.empty && !readOnly;
  const hint = useSharedValue(hinting ? 1 : 0);
  useEffect(() => {
    hint.set(withTiming(hinting ? 1 : 0, overlay.fade));
  }, [hinting, hint, overlay.fade]);
  const hintStyle = useAnimatedStyle(() => ({ opacity: hint.get() }));

  return (
    <GestureDetector gesture={pad.gesture}>
      <View
        ref={target}
        {...pad.accessibility}
        collapsable={false}
        onLayout={(event: LayoutChangeEvent) => setMeasured(event.nativeEvent.layout.width)}
        className={cn(
          'self-stretch overflow-hidden rounded-card',
          surface && 'bg-foreground/8',
          disabled && 'opacity-50',
          className,
        )}
        style={[{ height }, style]}
        testID={testID}
      >
        {guide ? (
          <View
            pointerEvents="none"
            className="absolute inset-x-6 bottom-6 gap-2"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            testID={part('guide')}
          >
            <View className="h-px bg-muted-foreground/50" />
            <Animated.View style={hintStyle} testID={part('hint')}>
              <Text variant="caption-1" className="text-muted-foreground">
                {messages.hint}
              </Text>
            </Animated.View>
          </View>
        ) : null}
        <Svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          pointerEvents="none"
          accessible={false}
          testID={part('ink')}
        >
          {pad.paths.map((d, index) => (
            <Path key={index} d={d} fill={fill} testID={part(`stroke-${index}`)} />
          ))}
          {pad.chunks.map((d, index) => (
            <Path key={`piece-${index}`} d={d} fill={fill} testID={part(`piece-${index}`)} />
          ))}
          <AnimatedPath animatedProps={pad.live} fill={fill} testID={part('live')} />
        </Svg>
      </View>
    </GestureDetector>
  );
});
