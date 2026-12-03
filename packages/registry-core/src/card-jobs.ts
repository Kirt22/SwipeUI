/** Public catalogue taxonomy; contains names only, never component implementation. */
export const CARD_JOB_ORDER = [
  'Surfaces and information',
  'Data and status',
  'Payments',
  'Listings',
  'Travel',
  'Identity',
  'Media and reading',
  'Habits and productivity',
  'Communication',
] as const;
export type CardJob = (typeof CARD_JOB_ORDER)[number];
const jobs: Record<string, CardJob> = {
  card: 'Surfaces and information',
  'info-card': 'Surfaces and information',
  'gradient-card': 'Surfaces and information',
  'expandable-card': 'Surfaces and information',
  'table-card': 'Surfaces and information',
  // Containers: any card goes inside, so they group with the surfaces, not with what they hold.
  'flip-card': 'Surfaces and information',
  'card-stack': 'Surfaces and information',
  'metric-card': 'Data and status',
  'time-of-day-card': 'Data and status',
  'credit-card': 'Payments',
  'product-spotlight-card': 'Listings',
  'cover-card': 'Listings',
  'listing-card': 'Listings',
  'food-card': 'Listings',
  'boarding-pass-card': 'Travel',
  // Unlisted since the 2026-11-02 lineup rebuild; kept so deep links still group sensibly.
  'profile-card': 'Identity',
  'media-card': 'Media and reading',
  'card-media': 'Media and reading',
  'article-card': 'Media and reading',
  'now-playing-card': 'Media and reading',
  'product-card': 'Listings',
  'event-card': 'Travel',
  'ticket-card': 'Travel',
  'payment-card': 'Payments',
  'streak-card': 'Habits and productivity',
  'prompt-card': 'Habits and productivity',
  'feature-tile': 'Habits and productivity',
  'task-card': 'Habits and productivity',
  'notification-card': 'Communication',
  'review-card': 'Communication',
};
/** Purpose grouping for the card catalogue, with a safe foundation default for future cards. */
export function cardJob(name: string): CardJob {
  return jobs[name] ?? 'Surfaces and information';
}
