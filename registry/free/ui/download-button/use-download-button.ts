// swipeui:download-button@2.1.0
import { useCallback, useEffect, useRef } from 'react';
import { AccessibilityInfo } from 'react-native';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
export type DownloadStatus = 'idle' | 'waiting' | 'downloading' | 'done' | 'failed';
export type DownloadOptions = {
  /** Caller-owned download lifecycle. @default undefined */
  status?: DownloadStatus;
  /** Initial lifecycle when uncontrolled. @default 'idle' */
  defaultStatus?: DownloadStatus;
  /** Receives start/stop/retry intent; owner confirms its lifecycle. @default undefined */
  onStatusChange?: (status: DownloadStatus) => void;
  /** Normalized caller progress; nonfinite values become zero. @default 0 */
  progress?: number;
  /** Start the actual download outside the component. @default undefined */
  onStart?: () => void;
  /** Cancel caller work; component never performs network requests. @default undefined */
  onStop?: () => void;
  /** Open the downloaded content. @default undefined */
  onOpen?: () => void;
  /** Retry caller work after failure. @default onStart */
  onRetry?: () => void;
  /** Block activation. @default false */
  disabled?: boolean;
  /** Announce progress only when crossing quarter milestones. @default true */
  announceProgress?: boolean;
  /** Global feedback or independent start/stop/done/error switches. @default true */
  haptics?:
    | boolean
    | {
        /** Impact for start or retry intent. @default true */
        start?: boolean;
        /** Impact for stop intent. @default true */
        stop?: boolean;
        /** Success notification on completion. @default true */
        done?: boolean;
        /** Error notification on failed status. @default true */
        error?: boolean;
      };
};
/** Reports intents; transfer ownership stays entirely with the caller. */
export function useDownloadButton({
  status: controlled,
  defaultStatus = 'idle',
  onStatusChange,
  progress = 0,
  onStart,
  onStop,
  onOpen,
  onRetry,
  disabled = false,
  announceProgress = true,
  haptics = true,
}: DownloadOptions) {
  const [status, setStatus] = useControllableState({
    value: controlled,
    defaultValue: defaultStatus,
    onChange: onStatusChange,
  });
  const normalized = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const previous = useRef(status);
  const bucket = useRef(-1);
  const requested = useRef(false);
  const feedback = useHaptics(haptics !== false);
  const enabled = useCallback(
    (part: 'start' | 'stop' | 'done' | 'error') =>
      haptics !== false && (typeof haptics !== 'object' || haptics[part] !== false),
    [haptics],
  );
  useEffect(() => {
    requested.current = false;
    if (previous.current !== status) {
      if (status === 'done') {
        if (enabled('done')) feedback.notification('success');
        AccessibilityInfo.announceForAccessibility('Download complete');
      }
      if (status === 'failed') {
        if (enabled('error')) feedback.notification('error');
        AccessibilityInfo.announceForAccessibility('Download failed. Retry available');
      }
      if (status !== 'downloading') bucket.current = -1;
      previous.current = status;
    }
  }, [status, feedback, enabled]);
  useEffect(() => {
    const next = Math.floor(normalized * 4);
    if (status === 'downloading' && next > bucket.current) {
      bucket.current = next;
      if (announceProgress && next > 0)
        AccessibilityInfo.announceForAccessibility(`Download ${next * 25} percent`);
    }
  }, [status, normalized, announceProgress]);
  const activate = () => {
    if (disabled) return;
    if (status === 'done') {
      onOpen?.();
      return;
    }
    if (requested.current) return;
    requested.current = true;
    if (status === 'waiting' || status === 'downloading') {
      if (enabled('stop')) feedback.impact();
      setStatus('idle');
      onStop?.();
    } else {
      if (enabled('start')) feedback.impact();
      setStatus('waiting');
      if (status === 'failed') (onRetry ?? onStart)?.();
      else onStart?.();
    }
  };
  return { status, progress: normalized, activate };
}
