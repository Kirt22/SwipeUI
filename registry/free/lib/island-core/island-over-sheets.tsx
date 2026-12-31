// swipeui:island-core@1.0.0
import type { ReactNode } from 'react';
import { FullWindowOverlay } from 'react-native-screens';

/**
 * Holds the island above iOS's own sheets and full-screen pages: straight in the window, over all that
 * the app shows. A touch that misses the black goes through to the page. By itself such a view hides the
 * rest of the app from VoiceOver, as a dialog does, and the island is none.
 */
export function IslandOverSheets({ children }: { children: ReactNode }) {
  return (
    <FullWindowOverlay unstable_accessibilityContainerViewIsModal={false}>
      {children}
    </FullWindowOverlay>
  );
}
