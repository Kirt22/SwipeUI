// swipeui:carousel@3.3.0
import { useEffect, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, AppState, Platform, useWindowDimensions } from 'react-native';
import type { View } from 'react-native';
import { measure, useAnimatedRef, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
const subscribeForeground = (change: () => void) => {
  const listener = AppState.addEventListener('change', change);
  return () => listener.remove();
};
const foregroundSnapshot = () => AppState.currentState === 'active';
/** Content timing, suspended offscreen/background and for assistive preferences. No JS frame loop. */
export function useCarouselAutoplay({
  enabled,
  interval,
  onAdvance,
}: {
  enabled: boolean;
  interval: number;
  onAdvance: () => void;
}) {
  const ref = useAnimatedRef<View>();
  const foreground = useSyncExternalStore(subscribeForeground, foregroundSnapshot, () => true);
  const [screenReader, setScreenReader] = useState(false);
  const [inView, setInView] = useState(true);
  const visible = useSharedValue(true);
  const sampled = useSharedValue(-Infinity);
  const { width, height } = useWindowDimensions();
  useEffect(() => {
    // Browsers cannot detect assistive technology. Keyboard focus and the visible
    // playback control suspend rotation there; native exposes the reader setting.
    if (Platform.OS === 'web') return;
    let alive = true;
    void AccessibilityInfo.isScreenReaderEnabled().then((value) => {
      if (alive) setScreenReader(value);
    });
    const listener = AccessibilityInfo.addEventListener('screenReaderChanged', setScreenReader);
    return () => {
      alive = false;
      listener.remove();
    };
  }, []);
  const frame = useFrameCallback((info) => {
    if (info.timestamp - sampled.get() < 250) return;
    sampled.set(info.timestamp);
    const bounds = measure(ref);
    const next = Boolean(
      bounds &&
      bounds.width > 0 &&
      bounds.height > 0 &&
      bounds.pageX < width &&
      bounds.pageX + bounds.width > 0 &&
      bounds.pageY < height &&
      bounds.pageY + bounds.height > 0,
    );
    if (next !== visible.get()) {
      visible.set(next);
      scheduleOnRN(setInView, next);
    }
  }, false);
  useEffect(() => {
    frame.setActive(enabled && foreground && !screenReader);
    return () => frame.setActive(false);
  }, [frame, enabled, foreground, screenReader]);
  useEffect(() => {
    if (!enabled || !foreground || screenReader || !inView) return;
    const timeout = setTimeout(onAdvance, interval);
    return () => clearTimeout(timeout);
  }, [enabled, foreground, screenReader, inView, interval, onAdvance]);
  return ref;
}
