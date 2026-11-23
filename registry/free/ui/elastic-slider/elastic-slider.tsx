// swipeui:elastic-slider@2.0.0
import { SliderEngine } from '@/components/swipeui/ui/slider';
import type { SliderProps } from '@/components/swipeui/ui/slider';

/** How far the rubber band can pull, in points, when `overscroll` is on. */
export const ELASTIC_OVERSCROLL = 28;

export type ElasticSliderProps = Omit<SliderProps, 'elastic' | 'bubble' | 'limitStrain'> & {
  /** Past an end, the thumb and fill stretch with resistance and spring back: on, off, or the most it can pull in points. @default true */
  overscroll?: boolean | number;
  /** The value tag over the thumb: while dragging, always, or never. @default 'drag' */
  tag?: 'drag' | 'always' | 'never';
  /** The tag trails the thumb on a softer spring and leans with the finger's speed (±8°). @default true */
  tagTilt?: boolean;
  /** Values the thumb holds on to for a few points of travel, with a pop and a tick. */
  detents?: readonly number[];
  /** How sticky a detent is, in points. @default 6 */
  detentHold?: number;
  /** ★ The end icon swells as the band pulls toward it, like a system volume control. @default true */
  adornmentStretch?: boolean;
};

/**
 * A slider that feels physical: past an end the thumb and fill stretch with resistance and spring
 * back, the thumb grows while held, and a value tag trails it, leaning with the finger's speed.
 * Detents hold the thumb for a few points with a pop and a tick. ★ The end icon swells with the
 * overscroll and ticks once at the limit.
 */
export function ElasticSlider({
  overscroll = true,
  tag = 'drag',
  tagTilt = true,
  detents,
  detentHold = 6,
  adornmentStretch = true,
  ...props
}: ElasticSliderProps) {
  return (
    <SliderEngine
      {...props}
      bubble={tag}
      limitStrain={false}
      overscroll={
        overscroll === true
          ? ELASTIC_OVERSCROLL
          : overscroll === false
            ? 0
            : Math.max(0, overscroll)
      }
      tagTilt={tagTilt}
      detents={detents}
      detentHold={detentHold}
      adornmentStretch={adornmentStretch}
    />
  );
}
