// swipeui:rating@2.1.0
/** Shape colors stay gold and deep red across themes and presets. */
export const RATING_PALETTE = { star: '#eab308', heart: '#e11d48' } as const;

/** The drawn shapes on a 24-point grid, shared by Rating and the small read-only row. */
export const RATING_SHAPES = {
  star: 'M12 2.5 15 8.6 21.7 9.6 16.8 14.3 18 21 12 17.8 6 21 7.2 14.3 2.3 9.6 9 8.6Z',
  heart: 'M12 20C8 17 3 13.5 3 8.7 3 3.8 9 2 12 6.1 15 2 21 3.8 21 8.7 21 13.5 16 17 12 20Z',
} as const;
