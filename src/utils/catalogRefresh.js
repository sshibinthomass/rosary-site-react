import {
  PRODUCT_FRESH_CACHE_TTL_MS,
  getLatestCatalogCacheTimestamp,
} from './productCache.js';

export const CATALOG_REFRESH_EVENT = 'rosary:catalog-refresh';
export const CATALOG_REFRESH_COALESCE_MS = 2000;
const NATIVE_RESUME_REASONS = new Set(['resume', 'app-active']);

export function getRefreshReasonsForAppState(state) {
  return state?.isActive ? ['app-active'] : [];
}

export function createCatalogRefreshEvent(reason) {
  const detail = { reason };

  if (typeof CustomEvent === 'function') {
    return new CustomEvent(CATALOG_REFRESH_EVENT, { detail });
  }

  return {
    type: CATALOG_REFRESH_EVENT,
    detail,
  };
}

export function dispatchCatalogRefresh(target, reason) {
  if (!target?.dispatchEvent) return;
  target.dispatchEvent(createCatalogRefreshEvent(reason));
}

/**
 * Decides whether a lifecycle trigger should dispatch a catalog refresh.
 * - Coalesces bursts (e.g. visibilitychange + focus, or appStateChange + resume).
 * - Preserves Capacitor native resume refreshes after the coalesce window.
 * - For web focus/visible/app-open, refreshes only when cached catalog data is
 *   genuinely stale (respecting the fresh cache TTL).
 */
export function shouldDispatchCatalogRefresh({
  reason,
  storage = null,
  now = Date.now(),
  ttlMs = PRODUCT_FRESH_CACHE_TTL_MS,
  coalesceMs = CATALOG_REFRESH_COALESCE_MS,
  lastDispatchedAt = null,
  sessionStartedAt = null,
}) {
  if (lastDispatchedAt !== null && now - lastDispatchedAt < coalesceMs) {
    return false;
  }

  if (NATIVE_RESUME_REASONS.has(reason)) {
    return true;
  }

  const latestCacheTimestamp = getLatestCatalogCacheTimestamp(storage);

  if (reason === 'app-open') {
    if (latestCacheTimestamp === null) {
      return false;
    }
    return now - latestCacheTimestamp >= ttlMs;
  }

  if (latestCacheTimestamp !== null) {
    const freshnessReference = lastDispatchedAt !== null
      ? Math.max(latestCacheTimestamp, lastDispatchedAt)
      : latestCacheTimestamp;
    return now - freshnessReference >= ttlMs;
  }

  // No product list cached in storage yet (e.g., landed directly on /cart or /plant/:id).
  // Fall back to session start / last dispatch time so quick tab switches do not fire,
  // while genuinely idle tabs still refresh after ttlMs.
  const referenceTime = lastDispatchedAt ?? sessionStartedAt;
  if (referenceTime === null) {
    return false;
  }
  return now - referenceTime >= ttlMs;
}

export function createCatalogRefreshController({
  target,
  storage = null,
  ttlMs = PRODUCT_FRESH_CACHE_TTL_MS,
  coalesceMs = CATALOG_REFRESH_COALESCE_MS,
  now = () => Date.now(),
} = {}) {
  const sessionStartedAt = now();
  let lastDispatchedAt = null;

  return {
    requestRefresh(reason) {
      const currentTime = now();
      const shouldRefresh = shouldDispatchCatalogRefresh({
        reason,
        storage,
        now: currentTime,
        ttlMs,
        coalesceMs,
        lastDispatchedAt,
        sessionStartedAt,
      });

      if (!shouldRefresh) {
        return false;
      }

      lastDispatchedAt = currentTime;
      dispatchCatalogRefresh(target, reason);
      return true;
    },
  };
}
