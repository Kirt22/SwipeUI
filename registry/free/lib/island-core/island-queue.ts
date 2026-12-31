// swipeui:island-core@1.0.0
/**
 * Who has the island. It holds one thing at a time: the claim with the highest rank, and among equals
 * the latest. The others wait, and the best of them gets it back when the owner lets go. Pure
 * functions of a list that is never changed in place.
 */

/**
 * How much a claim matters. `activity` is what goes on by itself: a player, a timer, a delivery.
 * `message` is news about something: saved, uploading, added to the bag. `action` is what the person
 * is doing now: confirming, recording.
 */
export type IslandRank = 'activity' | 'message' | 'action';

export const ISLAND_RANKS: Record<IslandRank, number> = { activity: 0, message: 1, action: 2 };

export type IslandClaim = {
  id: string;
  rank: IslandRank;
  /** Goes up with each new claim, so the later one is known among equals. */
  order: number;
};

/** The claim that has the island now. */
export function islandOwner(claims: readonly IslandClaim[]): string | null {
  let owner: IslandClaim | null = null;
  for (const claim of claims) {
    const ahead = owner ? ISLAND_RANKS[claim.rank] - ISLAND_RANKS[owner.rank] : 1;
    if (!owner || ahead > 0 || (ahead === 0 && claim.order > owner.order)) owner = claim;
  }
  return owner ? owner.id : null;
}

/** Adds a claim. One that is already there keeps its place in time, and takes the new rank. */
export function claimIsland(
  claims: readonly IslandClaim[],
  id: string,
  rank: IslandRank,
): readonly IslandClaim[] {
  const found = claims.find((claim) => claim.id === id);
  if (found?.rank === rank) return claims;
  if (found) return claims.map((claim) => (claim === found ? { ...claim, rank } : claim));
  const latest = claims.reduce((order, claim) => Math.max(order, claim.order), 0);
  return [...claims, { id, rank, order: latest + 1 }];
}

/** Ends a claim, whether it has the island or waits for it. */
export function releaseIsland(claims: readonly IslandClaim[], id: string): readonly IslandClaim[] {
  return claims.some((claim) => claim.id === id)
    ? claims.filter((claim) => claim.id !== id)
    : claims;
}
