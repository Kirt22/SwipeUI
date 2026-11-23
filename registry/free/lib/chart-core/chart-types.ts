// swipeui:chart-core@4.2.0
import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import type { MotionOverride } from '@/components/swipeui/lib/motion';

/** One observation. x is a number (epoch milliseconds for time axes); null y leaves a gap. */
export type ChartPoint = {
  readonly id: string;
  readonly x: number;
  readonly y: number | null;
  readonly label?: string;
};
/** An identified measure. Colour defaults to its chart token; dash distinguishes comparisons. */
export type ChartSeries = {
  readonly id: string;
  readonly label: string;
  readonly data: readonly ChartPoint[];
  readonly color?: string;
  readonly dashed?: boolean;
};
/** A named bucket with a value per series. Missing/null values are unavailable. */
export type ChartCategory = {
  readonly id: string;
  readonly label: string;
  readonly values: Readonly<Record<string, number | null>>;
};
/** Named parts of a whole, in the caller's order. Values must be finite and nonnegative. */
export type ChartSlice = {
  readonly id: string;
  readonly label: string;
  readonly value: number;
  readonly color?: string;
};
/** Public screen-reader/readout record, independent from drawing geometry. */
export type ChartReading = {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly color?: string;
};
/** Plot coordinates in measured points, never window coordinates. */
export type ChartXY = { readonly x: number; readonly y: number };
/** Translatable chart states and value-navigation instructions. */
export type ChartMessages = {
  empty: string;
  invalid: string;
  loading: string;
  previous: string;
  next: string;
  clear: string;
  instructions: string;
  total: string;
  back: string;
  reset: string;
  data: string;
  start: string;
  end: string;
  explore: string;
  fromFirst: string;
  drop: string;
  unavailable: string;
};
/** Common behaviour and styling. Data and application state stay with the caller. */
export type ChartCommonProps = {
  /** Short accessible chart name. */ label: string;
  /** Written description of the pattern, in the caller's words. */ summary?: string;
  /** Show shimmer placeholders and expose the busy state. @default false */ loading?: boolean;
  /** Explicitly unavailable dataset. @default false */ invalid?: boolean;
  /** Enable plot interaction and accessible value stepping. @default true */ interactive?: boolean;
  /** Show a compact floating selected-value card over the plot. @default true */ tooltip?: boolean;
  /** Dismiss selected details on a touch outside the chart with ChartInteractionProvider. @default true */ dismissOnOutsidePress?: boolean;
  /** Custom inspection content, e.g. a coloured comparison table. */ renderTooltip?: (
    reading: ChartReading,
  ) => ReactNode;
  /** Floating inspection width, bounded by the visible plot. @default 184 */ tooltipWidth?: number;
  /** Place details above the plot or inside its bounds. @default 'plot' */ tooltipPlacement?:
    'plot' | 'above';
  /** Show a labelled series/category key. @default true */ legend?: boolean;
  /** Where the key sits: under the plot or above it. @default 'bottom' */ legendPosition?:
    'bottom' | 'top';
  /** Tick when a different observation is selected. @default true */ haptics?: boolean;
  /** Reveal geometry on first appearance. @default true */ reveal?: boolean;
  /** Morph data changes; resize snaps. @default true */ animateData?: boolean;
  /** Pause ambient effects on hidden routes. @default true */ active?: boolean;
  /** Controlled observation ID; null clears selection. */ selectedId?: string | null;
  /** Initial observation when uncontrolled. @default null */ defaultSelectedId?: string | null;
  /** Called only when semantic selection changes. */ onSelectionChange?: (
    id: string | null,
  ) => void;
  /** Device locale unless overridden. */ locale?: string;
  /** Override value formatting. */ formatValue?: (value: number) => string;
  /** Translatable built-in strings. */ messages?: Partial<ChartMessages>;
  /** Inherited SwipeUI motion feel. */ motion?: MotionOverride;
  /** Plot height in points; text flows outside it. @default 208 */ height?: number;
  /** Root class escape hatch. */ className?: string;
  /** Root native layout escape hatch. */ style?: StyleProp<ViewStyle>;
  /** Stable root identifier. */ testID?: string;
};
