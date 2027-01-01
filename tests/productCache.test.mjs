import assert from 'node:assert/strict';
import test from 'node:test';

import {
  PRODUCT_CACHE_PREFIX,
  clearProductCacheStorage,
  readProductCache,
  writeProductCache,
} from '../src/utils/productCache.js';
import {
  fetchLocalProductSeoById,
  resetLocalProductSeoCache,
} from '../src/services/productService.js';

function createStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    key(index) {
      return Array.from(map.keys())[index] ?? null;
    },
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, value);
    },
    removeItem(key) {
      map.delete(key);
    },
    keys() {
      return Array.from(map.keys());
    },
  };
}

test('product cache read returns fresh arrays and drops expired entries', () => {
  const storage = createStorage();
  writeProductCache(storage, 'All', [{ id: '1', price: 100 }], 1000);

  assert.deepEqual(readProductCache(storage, 'All', 1000 + 60_000), [{ id: '1', price: 100 }]);
  assert.equal(readProductCache(storage, 'All', 1000 + 20 * 60_000), null);
  assert.equal(storage.getItem(`${PRODUCT_CACHE_PREFIX}All`), null);
});

test('clearing product cache preserves unrelated local storage keys', () => {
  const storage = createStorage({
    [`${PRODUCT_CACHE_PREFIX}All`]: JSON.stringify({ timestamp: 1, data: [] }),
    [`${PRODUCT_CACHE_PREFIX}Succulent`]: JSON.stringify({ timestamp: 1, data: [] }),
    rosary_guest_cart: '[]',
  });

  clearProductCacheStorage(storage);

  assert.deepEqual(storage.keys(), ['rosary_guest_cart']);
});

test('single-product SEO lookup skips fetching for invalid or non-numeric IDs', async () => {
  resetLocalProductSeoCache();
  const requestedUrls = [];
  const mockFetch = async (url) => {
    requestedUrls.push(url);
    return { ok: false, status: 404 };
  };

  assert.equal(await fetchLocalProductSeoById('nonexistent', mockFetch), null);
  assert.equal(await fetchLocalProductSeoById('L12', mockFetch), null);
  assert.equal(await fetchLocalProductSeoById('', mockFetch), null);
  assert.equal(await fetchLocalProductSeoById(null, mockFetch), null);
  assert.deepEqual(requestedUrls, []);
});

test('single-product SEO lookup fetches /seo/products/:id.json first without loading full index', async () => {
  resetLocalProductSeoCache();
  const requestedUrls = [];
  const mockFetch = async (url) => {
    requestedUrls.push(url);
    if (url === '/seo/products/186.json') {
      return {
        ok: true,
        headers: { get: () => 'application/json' },
        json: async () => ({ id: '186', careGuide: { plantName: 'Tiger Tooth Aloe' } }),
      };
    }
    throw new Error(`Unexpected fetch: ${url}`);
  };

  const result = await fetchLocalProductSeoById('186', mockFetch);
  assert.equal(result?.careGuide?.plantName, 'Tiger Tooth Aloe');
  assert.deepEqual(requestedUrls, ['/seo/products/186.json']);
});

test('single-product SEO lookup falls back to /product-seo-index.json only when per-product JSON returns 404', async () => {
  resetLocalProductSeoCache();
  const requestedUrls = [];
  const mockFetch = async (url) => {
    requestedUrls.push(url);
    if (url === '/seo/products/6.json') {
      return { ok: false, status: 404 };
    }
    if (url === '/product-seo-index.json') {
      return {
        ok: true,
        headers: { get: () => 'application/json' },
        json: async () => [{ id: '6', careGuide: { plantName: 'Lakshmi Kamal Sempervivum' } }],
      };
    }
    return { ok: false, status: 404 };
  };

  const result = await fetchLocalProductSeoById('6', mockFetch);
  assert.equal(result?.careGuide?.plantName, 'Lakshmi Kamal Sempervivum');
  assert.deepEqual(requestedUrls, ['/seo/products/6.json', '/product-seo-index.json']);
});

test('applyFreshProductToCatalogCache updates stale price/stock and reports change', async () => {
  const { applyFreshProductToCatalogCache } = await import('../src/utils/productCache.js');
  const cached = [
    { id: '1', price: 59, available: true, inStock: true, title: 'A' },
    { id: '2', price: 79, available: true, inStock: true, title: 'B' },
  ];
  const fresh = { id: '1', price: 69, available: true, inStock: false, qtyAvailable: 'NA', title: 'A' };
  const result = applyFreshProductToCatalogCache(cached, fresh);
  assert.equal(result.changed, true);
  assert.equal(result.products[0].price, 69);
  assert.equal(result.products[0].inStock, false);
  assert.equal(result.products[1].price, 79);

  const unchanged = applyFreshProductToCatalogCache(result.products, fresh);
  assert.equal(unchanged.changed, false);
});

test('applyFreshProductToCatalogCache removes unavailable products', async () => {
  const { applyFreshProductToCatalogCache } = await import('../src/utils/productCache.js');
  const cached = [{ id: '1', price: 59, available: true }, { id: '2', price: 79, available: true }];
  const result = applyFreshProductToCatalogCache(cached, { id: '1', price: 59, available: false });
  assert.equal(result.changed, true);
  assert.deepEqual(result.products.map((p) => p.id), ['2']);
});

test('getLatestCatalogCacheTimestamp and isCatalogCacheStale inspect catalog entries safely', async () => {
  const {
    PRODUCT_FRESH_CACHE_TTL_MS,
    getLatestCatalogCacheTimestamp,
    isCatalogCacheStale,
  } = await import('../src/utils/productCache.js');
  const storage = createStorage({
    rosary_guest_cart: '[]',
    [`${PRODUCT_CACHE_PREFIX}corrupt`]: '{bad json',
  });

  assert.equal(getLatestCatalogCacheTimestamp(storage), null);
  assert.equal(isCatalogCacheStale(storage, 10_000), true);

  writeProductCache(storage, 'All', [{ id: '1' }], 10_000);
  writeProductCache(storage, 'Succulent', [{ id: '2' }], 20_000);

  assert.equal(getLatestCatalogCacheTimestamp(storage), 20_000);
  assert.equal(isCatalogCacheStale(storage, 20_000 + 5_000), false);
  assert.equal(isCatalogCacheStale(storage, 20_000 + PRODUCT_FRESH_CACHE_TTL_MS), true);
});

test('getLimitedPlants caches available plants, deduplicates cold fetches, and reconciles stale entries silently', async () => {
  const { clearLimitedCache, getLimitedPlants } = await import('../src/services/limitedService.js');
  const { PRODUCT_FRESH_CACHE_TTL_MS } = await import('../src/utils/productCache.js');
  const storage = createStorage();
  clearLimitedCache(storage);

  let clock = 1_000_000;
  let fetchCalls = 0;
  let remoteItems = [
    { id: 'L10', title: 'Rare Ten', price: 250, available: true },
    { id: 'L2', title: 'Rare Two', price: 180, available: true },
  ];
  const dispatched = [];
  const eventTarget = { dispatchEvent: (event) => dispatched.push(event) };

  const fetcher = async () => {
    fetchCalls += 1;
    return remoteItems;
  };

  // Cold concurrent calls deduplicate into a single fetch and sort numerically by L-id.
  const [first, second] = await Promise.all([
    getLimitedPlants({ storage, now: () => clock, fetcher, eventTarget }),
    getLimitedPlants({ storage, now: () => clock, fetcher, eventTarget }),
  ]);
  assert.equal(fetchCalls, 1);
  assert.deepEqual(first.map((item) => item.id), ['L2', 'L10']);
  assert.deepEqual(second.map((item) => item.id), ['L2', 'L10']);

  // Fresh cache hit within 5 min avoids another fetch.
  clock += 30_000;
  const cached = await getLimitedPlants({ storage, now: () => clock, fetcher, eventTarget });
  assert.equal(fetchCalls, 1);
  assert.deepEqual(cached.map((item) => item.id), ['L2', 'L10']);

  // Stale-while-revalidate (> 5 min): returns stale snapshot immediately and reconciles in background.
  clock += PRODUCT_FRESH_CACHE_TTL_MS + 1_000;
  remoteItems = [
    { id: 'L2', title: 'Rare Two', price: 199, available: true },
    { id: 'L10', title: 'Rare Ten', price: 250, available: true },
  ];
  const stale = await getLimitedPlants({ storage, now: () => clock, fetcher, eventTarget });
  assert.equal(stale[0].price, 180);

  // Allow background reconciliation microtasks to flush.
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(fetchCalls, 2);
  assert.equal(dispatched.length, 1);
  assert.equal(dispatched[0].detail.reason, 'background-reconcile');

  const updated = await getLimitedPlants({ storage, now: () => clock, fetcher, eventTarget });
  assert.equal(updated[0].price, 199);
  assert.equal(fetchCalls, 2);

  // Admin read (availableOnly: false) bypasses customer cache.
  const adminRead = await getLimitedPlants({
    availableOnly: false,
    storage,
    now: () => clock,
    fetcher,
    eventTarget,
  });
  assert.equal(fetchCalls, 3);
  assert.equal(adminRead.length, 2);

  clearLimitedCache(storage);
});
