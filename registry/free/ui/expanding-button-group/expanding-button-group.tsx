// swipeui:expanding-button-group@2.0.3
import { ButtonGroup } from '@/components/swipeui/ui/button-group';
import type { ButtonGroupProps } from '@/components/swipeui/ui/button-group';

/** Icon segments where only the selected one shows its label; the others shrink to icons. */
export type ExpandingButtonGroupProps<T extends string = string> = Omit<
  ButtonGroupProps<T>,
  'expandSelected'
>;

/**
 * A selection group of icons whose selected segment grows to reveal its label while the rest
 * make room. It is Button group with `expandSelected`, so it shares the gliding highlight,
 * slide-to-choose, motion, accessibility and controlled selection.
 *
 * @example
 * <ExpandingButtonGroup options={modes} value={mode} onValueChange={setMode} accessibilityLabel="Mode" />
 */
export function ExpandingButtonGroup<T extends string>({
  variant = 'soft',
  ...props
}: ExpandingButtonGroupProps<T>) {
  return <ButtonGroup {...props} variant={variant} expandSelected />;
}
