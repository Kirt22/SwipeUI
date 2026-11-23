// swipeui:date-picker@2.0.2
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { unsupportedPickerProps } from '@/components/swipeui/ui/picker-support';
import type { PickerEngine } from '@/components/swipeui/ui/picker-support';
const warned = new Set<string>();
/** Development-only, value-free support warning once for each engine/platform/feature set. */
export function usePickerWarning(
  engine: PickerEngine,
  props: Parameters<typeof unsupportedPickerProps>[2],
) {
  const platform = Platform.OS === 'android' ? 'android' : 'ios';
  const names = unsupportedPickerProps(engine, platform, props).join(', ');
  useEffect(() => {
    const key = `${engine}:${platform}:${names}`;
    if (__DEV__ && names && !warned.has(key)) {
      warned.add(key);
      console.warn(
        `[SwipeUI picker] ${engine}/${platform} does not support: ${names}. See PICKER_SUPPORT.`,
      );
    }
  }, [engine, platform, names]);
}
