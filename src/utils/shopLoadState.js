/**
 * Pure state and observer helpers for ShopPage so catalog loading, silent
 * refreshes, race guards, and infinite scroll remain predictable and testable.
 */

export function shouldShowShopSkeleton({ hasDisplayedProducts = false, silent = false } = {}) {
  if (silent) return false;
  return !hasDisplayedProducts;
}

export function createLatestRequestGuard() {
  let latestId = 0;

  return {
    next() {
      latestId += 1;
      return latestId;
    },
    isCurrent(requestId) {
      return requestId === latestId;
    },
    invalidate() {
      latestId += 1;
    },
  };
}

export function normalizeLimitedCatalogItems(items) {
  if (!Array.isArray(items)) return [];
  return items.map((item) => ({
    ...item,
    category: item.category || 'Limited',
  }));
}

function isLimitedCatalogItem(item) {
  return typeof item?.id === 'string' && /^L/i.test(item.id);
}

/**
 * Combines normal and limited catalog lists for the "All" shop view.
 * When limited plants are still loading or failed during a refresh, optionally
 * preserves previously displayed limited items so the grid never drops cards.
 */
export function mergeAllShopProducts({
  normalProducts = [],
  limitedProducts = null,
  previousProducts = [],
  preservePreviousLimited = false,
} = {}) {
  const safeNormal = Array.isArray(normalProducts) ? normalProducts : [];
  if (Array.isArray(limitedProducts)) {
    return [...normalizeLimitedCatalogItems(limitedProducts), ...safeNormal];
  }

  if (preservePreviousLimited && Array.isArray(previousProducts)) {
    const existingLimited = previousProducts.filter(isLimitedCatalogItem);
    return [...existingLimited, ...safeNormal];
  }

  return safeNormal;
}

/**
 * Attaches an IntersectionObserver to the current sentinel DOM node and returns
 * a cleanup function. Designed to be called from an effect keyed on the
 * sentinel callback-ref state so remounted sentinel nodes are always observed.
 */
export function observeLoadMoreSentinel({
  node,
  hasMore,
  onLoadMore,
  ObserverClass = typeof IntersectionObserver === 'function' ? IntersectionObserver : null,
  rootMargin = '200px',
}) {
  if (!node || !hasMore || typeof onLoadMore !== 'function' || typeof ObserverClass !== 'function') {
    return () => {};
  }

  const observer = new ObserverClass(
    (entries) => {
      if (Array.isArray(entries) && entries.some((entry) => entry?.isIntersecting)) {
        onLoadMore();
      }
    },
    { rootMargin }
  );

  observer.observe(node);
  return () => observer.disconnect();
}
