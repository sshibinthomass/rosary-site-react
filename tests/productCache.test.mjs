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
