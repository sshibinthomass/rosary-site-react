import assert from 'node:assert/strict';
import test from 'node:test';

import {
  CATALOG_REFRESH_EVENT,
  createCatalogRefreshController,
  createCatalogRefreshEvent,
  getRefreshReasonsForAppState,
  shouldDispatchCatalogRefresh,
} from '../src/utils/catalogRefresh.js';
import {
  PRODUCT_FRESH_CACHE_TTL_MS,
  writeProductCache,
} from '../src/utils/productCache.js';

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
  };
}

test('catalog refresh is requested when the Android app opens or resumes', () => {
  assert.deepEqual(getRefreshReasonsForAppState({ isActive: true }), ['app-active']);
  assert.deepEqual(getRefreshReasonsForAppState({ isActive: false }), []);
  assert.deepEqual(getRefreshReasonsForAppState(null), []);
});

test('catalog refresh event carries a stable event name and reason', () => {
  const event = createCatalogRefreshEvent('app-active');

  assert.equal(event.type, CATALOG_REFRESH_EVENT);
  assert.equal(event.detail.reason, 'app-active');
});

test('focus and visibilitychange do not dispatch refresh when cached catalog is still fresh', () => {
  const storage = createStorage();
  const baseTime = 1_000_000;
  writeProductCache(storage, 'All', [{ id: '1', price: 100 }], baseTime);

  const dispatched = [];
  const target = { dispatchEvent: (event) => dispatched.push(event) };
  let clock = baseTime;
  const controller = createCatalogRefreshController({
    target,
    storage,
    now: () => clock,
  });

  // Tab switch away 5s and back fires visibilitychange + focus.
  clock += 5_000;
  assert.equal(controller.requestRefresh('visible'), false);
  assert.equal(controller.requestRefresh('focus'), false);
  assert.equal(dispatched.length, 0);
});

test('stale visibilitychange + focus burst dispatches only one coalesced refresh', () => {
  const storage = createStorage();
  const baseTime = 1_000_000;
  writeProductCache(storage, 'All', [{ id: '1', price: 100 }], baseTime);

  const dispatched = [];
  const target = { dispatchEvent: (event) => dispatched.push(event) };
  let clock = baseTime;
  const controller = createCatalogRefreshController({
    target,
    storage,
    now: () => clock,
  });

  // After TTL expires, visibilitychange + focus arrive back-to-back.
  clock += PRODUCT_FRESH_CACHE_TTL_MS + 1_000;
  assert.equal(controller.requestRefresh('visible'), true);
  clock += 10;
  assert.equal(controller.requestRefresh('focus'), false);
  assert.equal(dispatched.length, 1);
  assert.equal(dispatched[0].detail.reason, 'visible');

  // Another focus 5 seconds later is still suppressed until TTL elapses again.
  clock += 5_000;
  assert.equal(controller.requestRefresh('focus'), false);
  assert.equal(dispatched.length, 1);
});

test('app-open refreshes only when existing cached catalog data is genuinely stale', () => {
  const storage = createStorage();
  const baseTime = 2_000_000;

  // Empty storage: ShopPage will cold-fetch on mount; no redundant app-open refresh needed.
  assert.equal(
    shouldDispatchCatalogRefresh({ reason: 'app-open', storage, now: baseTime }),
    false
  );

  // Fresh cache: no refresh.
  writeProductCache(storage, 'All', [{ id: '1', price: 100 }], baseTime - 30_000);
  assert.equal(
    shouldDispatchCatalogRefresh({ reason: 'app-open', storage, now: baseTime }),
    false
  );

  // Stale cache: refresh fires.
  writeProductCache(storage, 'All', [{ id: '1', price: 100 }], baseTime - PRODUCT_FRESH_CACHE_TTL_MS - 1_000);
  assert.equal(
    shouldDispatchCatalogRefresh({ reason: 'app-open', storage, now: baseTime }),
    true
  );
});

test('Capacitor native resume and app-active still trigger refresh while coalescing bursts', () => {
  const storage = createStorage();
  const baseTime = 3_000_000;
  writeProductCache(storage, 'All', [{ id: '1', price: 100 }], baseTime);

  const dispatched = [];
  const target = { dispatchEvent: (event) => dispatched.push(event) };
  let clock = baseTime + 10_000;
  const controller = createCatalogRefreshController({
    target,
    storage,
    now: () => clock,
  });

  // Android resume often emits app-active + resume + visible + focus within milliseconds.
  assert.equal(controller.requestRefresh('app-active'), true);
  clock += 20;
  assert.equal(controller.requestRefresh('resume'), false);
  clock += 20;
  assert.equal(controller.requestRefresh('visible'), false);
  clock += 20;
  assert.equal(controller.requestRefresh('focus'), false);
  assert.equal(dispatched.length, 1);
  assert.equal(dispatched[0].detail.reason, 'app-active');

  // After the coalesce window, a subsequent native resume works again.
  clock += 3_000;
  assert.equal(controller.requestRefresh('resume'), true);
  assert.equal(dispatched.length, 2);
  assert.equal(dispatched[1].detail.reason, 'resume');
});

test('tabs without product cache (e.g. cart or product page) skip quick focus switches and refresh after TTL', () => {
  const storage = createStorage();
  const dispatched = [];
  const target = { dispatchEvent: (event) => dispatched.push(event) };
  let clock = 5_000_000;
  const controller = createCatalogRefreshController({
    target,
    storage,
    now: () => clock,
  });

  clock += 5_000;
  assert.equal(controller.requestRefresh('focus'), false);
  assert.equal(dispatched.length, 0);

  clock += PRODUCT_FRESH_CACHE_TTL_MS;
  assert.equal(controller.requestRefresh('visible'), true);
  assert.equal(dispatched.length, 1);
});
