import reviewsData from '../data/reviews.json' with { type: 'json' };

/**
 * Pure summary of the repository's real, store-level reviews (`src/data/reviews.json`).
 *
 * Reviews in this repository are store-level (not per-plant). Always label
 * them honestly as "store reviews" — never present them as individual plant ratings.
 */
export function buildStoreReviewsSummary(reviews = reviewsData) {
  const list = Array.isArray(reviews) ? reviews : [];
  const totalCount = list.length;

  const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let sum = 0;
  let validCount = 0;

  for (const review of list) {
    const rating = Number(review?.rating);
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) continue;
    const bucket = Math.round(rating);
    distribution[bucket] = (distribution[bucket] || 0) + 1;
    sum += rating;
    validCount += 1;
  }

  const averageRating = validCount > 0 ? sum / validCount : 0;
  const formattedAverage = averageRating.toFixed(1);
  const allFiveStars = validCount > 0 && distribution[5] === validCount;
  const badgeLabel = validCount > 0
    ? `${formattedAverage} · ${totalCount} store ${totalCount === 1 ? 'review' : 'reviews'}`
    : '';

  return Object.freeze({
    scope: 'store',
    totalCount,
    validCount,
    averageRating,
    formattedAverage,
    allFiveStars,
    distribution: Object.freeze(distribution),
    badgeLabel,
  });
}

export const STORE_REVIEWS_SUMMARY = buildStoreReviewsSummary(reviewsData);
