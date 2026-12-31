// swipeui:island-core@1.0.0
import { useEffect, useEffectEvent, useRef } from 'react';

/** What there is to tell. `false` ends it, and `undefined` only waits. */
export type IslandNews = string | number | boolean | object | undefined;

/**
 * Tells each piece of news once: a landing, a failure, the end of a time. React starts an effect again
 * when a hidden screen is shown, and on Fast Refresh, and then nothing has happened.
 *
 * After `false` the same news may come again. `undefined` says nothing for now, and what was told stays
 * told: for something that is only seen while it has the island.
 *
 * @example
 * useIslandNews(landed, onLand);
 * useIslandNews(owned ? order.id : undefined, () => feedback.notification('success'));
 */
export function useIslandNews(news: IslandNews, tell: () => void): void {
  const told = useRef<IslandNews>(false);
  const say = useEffectEvent(tell);
  useEffect(() => {
    if (news === undefined || told.current === news) return;
    told.current = news;
    if (news !== false) say();
  }, [news]);
}
