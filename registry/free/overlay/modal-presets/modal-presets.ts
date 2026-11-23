// swipeui:modal-presets@1.2.1
import { Platform } from 'react-native';
import { useCSSVariable } from 'uniwind';
/** Common native-stack options accepted by Expo Router and React Navigation; no navigator runtime import. */
export type ModalScreenOptions = {
  /** Platform presentation. */ presentation: 'modal' | 'formSheet' | 'fullScreenModal';
  /** Background resolved from the active theme. */ contentStyle: { backgroundColor?: string };
  /** Sorted fractional detents, for formSheet only. */ sheetAllowedDetents?: number[];
  /** iOS grabber. */ sheetGrabberVisible?: boolean;
  /** Resolved point radius. */ sheetCornerRadius?: number;
};
export type ModalPresetOptions = {
  /** Theme surface colour; omit to let the navigator use its default. */ backgroundColor?: string;
  /** Resolved theme radius in points. */ cornerRadius?: number;
  /** Ascending fractional form-sheet heights. @default [0.5, 1] */ detents?: readonly number[];
  /** Platform used for capability validation. @default Platform.OS */ platform?: string;
};
/** Shared typed options, with page-sheet UX represented by native-stack modal on iOS. */
export function createModalPresets({
  backgroundColor,
  cornerRadius,
  detents = [0.5, 1],
  platform = Platform.OS,
}: ModalPresetOptions = {}): {
  modal: ModalScreenOptions;
  pageSheet: ModalScreenOptions;
  formSheet: ModalScreenOptions;
  fullScreen: ModalScreenOptions;
} {
  if (
    !detents.length ||
    detents.some(
      (value, index) =>
        !Number.isFinite(value) ||
        value <= 0 ||
        value > 1 ||
        (index > 0 && value <= (detents[index - 1] ?? 0)),
    ) ||
    (platform === 'android' && detents.length > 3) ||
    (cornerRadius !== undefined && (!Number.isFinite(cornerRadius) || cornerRadius < 0))
  )
    throw new RangeError(
      'Modal presets require ascending 0–1 detents (up to three on Android) and a non-negative radius.',
    );
  const contentStyle = { backgroundColor };
  return {
    modal: { presentation: 'modal', contentStyle },
    pageSheet: { presentation: 'modal', contentStyle },
    formSheet: {
      presentation: 'formSheet',
      contentStyle,
      sheetAllowedDetents: [...detents],
      ...(platform === 'ios' ? { sheetGrabberVisible: true } : {}),
      ...(cornerRadius === undefined ? {} : { sheetCornerRadius: cornerRadius }),
    },
    fullScreen: { presentation: 'fullScreenModal', contentStyle },
  };
}
/** Resolve active theme tokens once; use the returned options with either native-stack router. */
export function useModalPresets(
  options: Omit<ModalPresetOptions, 'backgroundColor' | 'cornerRadius'> = {},
) {
  const color = useCSSVariable('--color-background');
  const radius = useCSSVariable('--radius-sheet');
  const cornerRadius =
    typeof radius === 'number'
      ? radius
      : typeof radius === 'string' && /^\d+(\.\d+)?px$/.test(radius)
        ? Number.parseFloat(radius)
        : undefined;
  return createModalPresets({
    ...options,
    backgroundColor: typeof color === 'string' ? color : undefined,
    cornerRadius,
  });
}
