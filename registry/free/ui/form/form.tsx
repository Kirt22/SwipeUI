// swipeui:form@1.1.1
import { forwardRef, useMemo } from 'react';
import { useCSSVariable, withUniwind } from 'uniwind';
import type { ComponentProps } from 'react';
import {
  KeyboardAwareScrollView,
  KeyboardProvider,
  KeyboardToolbar,
} from 'react-native-keyboard-controller';
import { OverlayPortal } from '@/components/swipeui/lib/overlay-host';
import type {
  KeyboardAwareScrollViewProps,
  KeyboardAwareScrollViewRef,
} from 'react-native-keyboard-controller';

const StyledScrollView = withUniwind(KeyboardAwareScrollView);

/** One keyboard host near the app root. Existing KeyboardProvider users do not need another host. */
export type FormProviderProps = ComponentProps<typeof KeyboardProvider>;
/** Disables eager keyboard preloading by default; custom dev clients and bare apps need a rebuild after installation. */
export function FormProvider({ preload = false, ...props }: FormProviderProps) {
  return <KeyboardProvider {...props} preload={preload} />;
}
/** Native scroll props plus Keyboard Controller's focused-input visibility options. */
export type FormScrollViewProps = KeyboardAwareScrollViewProps;
/**
 * Keyboard-aware scrolling with interactive dismissal and usable accessory actions. Scroll
 * indicators are hidden unless `showsVerticalScrollIndicator` or `showsHorizontalScrollIndicator`
 * turns them on.
 */
export const FormScrollView = forwardRef<KeyboardAwareScrollViewRef, FormScrollViewProps>(
  function FormScrollView(
    {
      keyboardShouldPersistTaps = 'handled',
      keyboardDismissMode = 'interactive',
      showsVerticalScrollIndicator = false,
      showsHorizontalScrollIndicator = false,
      ...props
    },
    ref,
  ) {
    return (
      <StyledScrollView
        {...props}
        ref={ref}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        keyboardDismissMode={keyboardDismissMode}
        showsVerticalScrollIndicator={showsVerticalScrollIndicator}
        showsHorizontalScrollIndicator={showsHorizontalScrollIndicator}
      />
    );
  },
);
/** Keyboard Controller toolbar options, plus where the toolbar mounts. */
export type FormToolbarProps = ComponentProps<typeof KeyboardToolbar> & {
  /**
   * Mount the toolbar in the app's overlay layer (OverlayProvider), so it sits at the bottom of
   * the screen wherever it's declared: hidden below the screen while the keyboard is down, and
   * riding on top of the keyboard while it's up. Turn it off when you already render the toolbar
   * as a direct child of a full-screen view. Without an OverlayProvider it renders in place.
   * @default true
   */
  portal?: boolean;
};
/** Previous/next/done actions above the keyboard, coloured from the theme tokens. */
export function FormToolbar({ portal = true, ...props }: FormToolbarProps) {
  const [primary, disabled, background, ripple] = useCSSVariable([
    '--color-primary',
    '--color-muted-foreground',
    '--color-surface-elevated',
    '--color-muted',
  ]);
  const theme = useMemo(() => {
    const colors = {
      primary: String(primary),
      disabled: String(disabled),
      background: String(background),
      ripple: String(ripple),
    };
    return { light: colors, dark: colors };
  }, [primary, disabled, background, ripple]);
  const toolbar = <KeyboardToolbar {...props} theme={props.theme ?? theme} />;
  if (!portal) return toolbar;
  return (
    <OverlayPortal open modal={false} presentation="inline" placement="free">
      {toolbar}
    </OverlayPortal>
  );
}
