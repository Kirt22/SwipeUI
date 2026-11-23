// swipeui:range-histogram-slider@2.0.0
/** The value range each bar covers: `bucketSize` wide from `min`, or the span split evenly. */
export function bucketEdges(count: number, min: number, max: number, bucketSize?: number) {
  const size = bucketSize && bucketSize > 0 ? bucketSize : (max - min) / Math.max(1, count);
  return Array.from({ length: count }, (_, index) => ({
    from: min + index * size,
    to: Math.min(max, min + (index + 1) * size),
  }));
}

/** Whether a bar sits inside the range: its middle is between the thumbs. */
export function barInRange(bar: { from: number; to: number }, low: number, high: number) {
  const middle = (bar.from + bar.to) / 2;
  return middle >= low && middle <= high;
}

/** How many results fall in the range: the counts of the bars inside it. */
export function countInRange(
  data: readonly number[],
  edges: readonly { from: number; to: number }[],
  low: number,
  high: number,
) {
  return data.reduce((sum, count, index) => {
    const bar = edges[index];
    return bar && barInRange(bar, low, high) ? sum + count : sum;
  }, 0);
}

/** The bar a value falls in, for a tick as a thumb crosses a bar's edge. */
export function barAt(edges: readonly { from: number; to: number }[], value: number) {
  const index = edges.findIndex((bar) => value >= bar.from && value < bar.to);
  return index >= 0 ? index : edges.length - 1;
}
