/**
 * Pure step helpers for Instagram review story navigation.
 * Returns the next index, or null when stepping past the last story.
 */
export function getNextStoryIndex(currentIndex, totalStories) {
  const total = Number(totalStories);
  if (!Number.isFinite(total) || total <= 0) return null;
  const current = Math.max(0, Math.floor(Number(currentIndex) || 0));
  if (current < total - 1) return current + 1;
  return null;
}

export function getPrevStoryIndex(currentIndex) {
  const current = Math.floor(Number(currentIndex) || 0);
  return current > 0 ? current - 1 : 0;
}
