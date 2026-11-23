// swipeui:date-picker@2.0.2
/** The native engine owns its motion/appearance; custom pickers inherit tokens. */
export const PICKER_SUPPORT = {
  native: {
    ios: {
      locale: true,
      motion: false,
      tokens: false,
      disabledDates: false,
      is24Hour: false,
      minuteInterval: false,
    },
    android: {
      locale: false,
      motion: false,
      tokens: false,
      disabledDates: false,
      is24Hour: true,
      minuteInterval: false,
    },
  },
  custom: {
    ios: {
      locale: true,
      motion: true,
      tokens: true,
      disabledDates: true,
      is24Hour: true,
      minuteInterval: true,
    },
    android: {
      locale: true,
      motion: true,
      tokens: true,
      disabledDates: true,
      is24Hour: true,
      minuteInterval: true,
    },
  },
} as const;
export type PickerEngine = keyof typeof PICKER_SUPPORT;
/** Returns unsupported explicitly requested features without inspecting user values. */
export function unsupportedPickerProps(
  engine: PickerEngine,
  platform: 'ios' | 'android',
  props: {
    locale?: string;
    motion?: unknown;
    isDateDisabled?: unknown;
    is24Hour?: boolean;
    minuteInterval?: number;
  },
) {
  const support = PICKER_SUPPORT[engine][platform];
  return [
    props.is24Hour !== undefined && !support.is24Hour ? 'is24Hour' : null,
    props.locale !== undefined && !support.locale ? 'locale' : null,
    props.motion !== undefined && !support.motion ? 'motion' : null,
    props.isDateDisabled !== undefined && !support.disabledDates ? 'isDateDisabled' : null,
    props.minuteInterval !== undefined && !support.minuteInterval ? 'minuteInterval' : null,
  ].filter((entry): entry is string => entry !== null);
}
