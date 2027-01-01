export const PRODUCT_CACHE_PREFIX = 'rosary_products_';
export const PRODUCT_CACHE_TTL_MS = 15 * 60 * 1000;
export const PRODUCT_FRESH_CACHE_TTL_MS = 5 * 60 * 1000;
export const PRODUCT_STALE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
export const LIMITED_CACHE_KEY = 'Limited';

export function readProductCache(storage, cacheKey, now = Date.now(), ttlMs = PRODUCT_CACHE_TTL_MS) {
  if (!storage) return null;

  const fullKey = `${PRODUCT_CACHE_PREFIX}${cacheKey}`;

  try {
    const raw = storage.getItem(fullKey);
    if (!raw) return null;

    const { timestamp, data } = JSON.parse(raw);
    if (Array.isArray(data) && now - timestamp < ttlMs) {
      return data;
    }

    storage.removeItem(fullKey);
  } catch (error) {
    try {
      storage.removeItem(fullKey);
    } catch {
      // Ignore secondary storage cleanup failures.
    }
    console.warn('Failed to read product cache:', error);
  }

  return null;
}

export function writeProductCache(storage, cacheKey, data, now = Date.now()) {
  if (!storage) return;

  try {
    storage.setItem(
      `${PRODUCT_CACHE_PREFIX}${cacheKey}`,
      JSON.stringify({ timestamp: now, data })
    );
  } catch (error) {
    console.warn('Failed to write product cache:', error);
  }
}

function catalogProductSignature(product) {
  if (!product) return '';
  return [
    product.id,
    product.salesPrice ?? product.price ?? '',
    product.originalPrice ?? '',
    product.available ?? '',
    product.qtyAvailable ?? '',
    product.inStock ?? '',
    product.title ?? '',
  ].join(':');
}

/**
 * Applies one freshly fetched product to a cached catalog list.
 * Unavailable products are removed (the shop query only returns available
 * ones). Returns the next list and whether price/stock/title changed, so
 * callers can refresh views that rendered from the stale cache.
 */
export function applyFreshProductToCatalogCache(products, freshProduct) {
  if (!Array.isArray(products) || !freshProduct?.id) {
    return { products, changed: false };
  }
  const id = String(freshProduct.id);
  const index = products.findIndex((product) => String(product?.id) === id);
  if (index === -1) return { products, changed: false };

  if (freshProduct.available === false) {
    return {
      products: products.filter((_, i) => i !== index),
      changed: true,
    };
  }

  const changed =
    catalogProductSignature(products[index]) !== catalogProductSignature(freshProduct);
  const next = products.slice();
  next[index] = freshProduct;
  return { products: next, changed };
}

export function getLatestCatalogCacheTimestamp(storage) {
  if (!storage || typeof storage.length !== 'number' || typeof storage.key !== 'function') {
    return null;
  }

  let latestTimestamp = null;

  try {
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (!key || !key.startsWith(PRODUCT_CACHE_PREFIX)) continue;

      const raw = storage.getItem(key);
      if (!raw) continue;

      try {
        const parsed = JSON.parse(raw);
        if (
          Array.isArray(parsed?.data) &&
          typeof parsed?.timestamp === 'number' &&
          Number.isFinite(parsed.timestamp)
        ) {
          if (latestTimestamp === null || parsed.timestamp > latestTimestamp) {
            latestTimestamp = parsed.timestamp;
          }
        }
      } catch {
        // Ignore malformed entries.
      }
    }
  } catch {
    return null;
  }

  return latestTimestamp;
}

export function isCatalogCacheStale(storage, now = Date.now(), ttlMs = PRODUCT_FRESH_CACHE_TTL_MS) {
  const latestTimestamp = getLatestCatalogCacheTimestamp(storage);
  if (latestTimestamp === null) return true;
  return now - latestTimestamp >= ttlMs;
}

export function clearProductCacheStorage(storage) {
  if (!storage) return;

  for (let i = storage.length - 1; i >= 0; i -= 1) {
    const key = storage.key(i);
    if (key && key.startsWith(PRODUCT_CACHE_PREFIX)) {
      storage.removeItem(key);
    }
  }
}
