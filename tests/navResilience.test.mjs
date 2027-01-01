import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import {
  CHUNK_RELOAD_GUARD_KEY,
  BOUNDARY_FAILURE_KEY,
  isChunkLoadError,
  shouldAutoReloadOnChunkError,
  recordBoundaryFailure,
  getBoundaryFailureCount,
  clearResilienceGuards,
  retryDynamicImport,
  unregisterServiceWorkersAndClearCaches,
  isPlantDetailPath,
  buildModalLinkNavigation,
  resolveProductFetchState,
  getInstaReviewsExitAction,
  isProductReadPermissionDenied,
} from '../src/utils/navResilience.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
    _map: map,
  };
}

// ---------- H6: Chunk retry, reload guard & ErrorBoundary ----------

test('isChunkLoadError recognizes common dynamic import and chunk errors', () => {
  assert.equal(isChunkLoadError({ name: 'ChunkLoadError', message: 'boom' }), true);
  assert.equal(
    isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: https://rosaryplanthouse.com/assets/ShopPage-abc.js')),
    true
  );
  assert.equal(isChunkLoadError(new Error('Importing a module script failed.')), true);
  assert.equal(isChunkLoadError(new Error('error loading dynamically imported module')), true);
  assert.equal(isChunkLoadError(new Error('Loading chunk 42 failed.')), true);
  assert.equal(isChunkLoadError(new Error('Loading CSS chunk main failed.')), true);
  assert.equal(isChunkLoadError(new Error('Unable to preload CSS for /assets/x.css')), true);

  assert.equal(isChunkLoadError(new Error('Network timeout')), false);
  assert.equal(isChunkLoadError(new TypeError('Cannot read properties of undefined')), false);
  assert.equal(isChunkLoadError(null), false);
});

test('shouldAutoReloadOnChunkError allows one reload per URL within cooldown', () => {
  const storage = createMemoryStorage();
  const url = 'https://rosaryplanthouse.com/shop';

  assert.equal(shouldAutoReloadOnChunkError({ storage, url, now: 1000, cooldownMs: 30_000 }), true);
  assert.equal(shouldAutoReloadOnChunkError({ storage, url, now: 5000, cooldownMs: 30_000 }), false);
  // Different URL is allowed once.
  assert.equal(
    shouldAutoReloadOnChunkError({ storage, url: 'https://rosaryplanthouse.com/cart', now: 6000, cooldownMs: 30_000 }),
    true
  );
  // After cooldown, the original URL can auto-reload again.
  assert.equal(shouldAutoReloadOnChunkError({ storage, url, now: 40_000, cooldownMs: 30_000 }), true);
});

test('boundary failure counter increments for repeated failures on same URL and clears cleanly', () => {
  const storage = createMemoryStorage();
  const url = 'https://rosaryplanthouse.com/shop';

  assert.equal(getBoundaryFailureCount({ storage, url, now: 1000 }), 0);
  assert.equal(recordBoundaryFailure({ storage, url, now: 1000 }), 1);
  assert.equal(recordBoundaryFailure({ storage, url, now: 2000 }), 2);
  assert.equal(getBoundaryFailureCount({ storage, url, now: 3000 }), 2);
  assert.equal(getBoundaryFailureCount({ storage, url: 'https://rosaryplanthouse.com/other', now: 3000 }), 0);

  clearResilienceGuards(storage);
  assert.equal(storage.getItem(CHUNK_RELOAD_GUARD_KEY), null);
  assert.equal(storage.getItem(BOUNDARY_FAILURE_KEY), null);
});

test('retryDynamicImport retries transient chunk failures and resolves on success', async () => {
  let calls = 0;
  const result = await retryDynamicImport(
    async () => {
      calls += 1;
      if (calls < 3) throw new TypeError('Failed to fetch dynamically imported module');
      return { default: 'ShopPage' };
    },
    { retries: 2, delayMs: 0, getStorage: createMemoryStorage, getUrl: () => '/shop' }
  );

  assert.equal(calls, 3);
  assert.deepEqual(result, { default: 'ShopPage' });
});

test('retryDynamicImport does not retry or reload non-chunk errors', async () => {
  let calls = 0;
  let reloaded = 0;
  await assert.rejects(
    () =>
      retryDynamicImport(
        async () => {
          calls += 1;
          throw new Error('Syntax error in component');
        },
        {
          retries: 2,
          delayMs: 0,
          getStorage: createMemoryStorage,
          getUrl: () => '/shop',
          onReload: () => {
            reloaded += 1;
          },
        }
      ),
    /Syntax error in component/
  );
  assert.equal(calls, 1);
  assert.equal(reloaded, 0);
});

test('retryDynamicImport triggers at most one guarded reload on exhausted chunk errors', async () => {
  const storage = createMemoryStorage();
  let reloaded = 0;

  // First exhaustion: calls onReload() and returns a pending promise so ErrorBoundary does not flash.
  const firstAttempt = retryDynamicImport(
    async () => {
      throw new TypeError('Failed to fetch dynamically imported module');
    },
    {
      retries: 1,
      delayMs: 0,
      getStorage: () => storage,
      getUrl: () => 'https://rosaryplanthouse.com/shop',
      onReload: () => {
        reloaded += 1;
      },
      now: () => 1000,
    }
  );

  const settled = await Promise.race([
    firstAttempt.then(() => 'resolved', () => 'rejected'),
    new Promise((resolve) => setTimeout(() => resolve('pending'), 20)),
  ]);
  assert.equal(settled, 'pending');
  assert.equal(reloaded, 1);

  // Second exhaustion on the same URL within cooldown: must NOT reload again; throws to ErrorBoundary.
  await assert.rejects(
    () =>
      retryDynamicImport(
        async () => {
          throw new TypeError('Failed to fetch dynamically imported module');
        },
        {
          retries: 1,
          delayMs: 0,
          getStorage: () => storage,
          getUrl: () => 'https://rosaryplanthouse.com/shop',
          onReload: () => {
            reloaded += 1;
          },
          now: () => 2000,
        }
      ),
    /Failed to fetch dynamically imported module/
  );
  assert.equal(reloaded, 1);
});

test('unregisterServiceWorkersAndClearCaches tolerates partial failures', async () => {
  let unregistered = 0;
  const deleted = [];
  const nav = {
    serviceWorker: {
      async getRegistrations() {
        return [
          { async unregister() { unregistered += 1; return true; } },
          { async unregister() { throw new Error('sw unregister failed'); } },
        ];
      },
    },
  };
  const cachesApi = {
    async keys() {
      return ['workbox-precache-v2', 'images-cache'];
    },
    async delete(key) {
      if (key === 'images-cache') throw new Error('delete failed');
      deleted.push(key);
      return true;
    },
  };

  await unregisterServiceWorkersAndClearCaches({ nav, cachesApi });
  assert.equal(unregistered, 1);
  assert.deepEqual(deleted, ['workbox-precache-v2']);
});

test('App.jsx uses lazyWithRetry and scoped ErrorBoundary for routes and modal', () => {
  const source = fs.readFileSync('src/App.jsx', 'utf8');
  assert.match(source, /function lazyWithRetry/);
  assert.match(source, /retryDynamicImport/);
  assert.match(source, /<ErrorBoundary scope="route" resetKey=\{routeResetKey\}>/);
  assert.match(source, /<ErrorBoundary scope="modal" resetKey=\{modalResetKey\}>/);
  assert.doesNotMatch(source, /=\s*lazy\(\(\) => import\(/);
});

test('ErrorBoundary supports same-URL reload and cache/SW recovery', () => {
  const source = fs.readFileSync('src/components/ErrorBoundary.jsx', 'utf8');
  assert.match(source, /window\.location\.reload\(\)/);
  assert.match(source, /unregisterServiceWorkersAndClearCaches/);
  assert.match(source, /Clear cache & reload/);
});

// ---------- H7: Plant modal single navigation ----------

test('isPlantDetailPath matches only /plant/<slug> routes', () => {
  assert.equal(isPlantDetailPath('/plant/55-aloe-vera'), true);
  assert.equal(isPlantDetailPath('/plant/L12-rare-cactus?ref=bench'), true);
  assert.equal(isPlantDetailPath('/plant/'), false);
  assert.equal(isPlantDetailPath('/category/Succulents'), false);
  assert.equal(isPlantDetailPath('/guides/watering'), false);
});

test('buildModalLinkNavigation swaps plant links in-place and leaves category/guide links normal', () => {
  const backgroundLocation = { pathname: '/shop', search: '?sort=new' };
  const plant = { id: '55', commonName: 'Aloe' };

  const plantNav = buildModalLinkNavigation({
    targetPath: '/plant/55-aloe',
    backgroundLocation,
    product: plant,
  });
  assert.equal(plantNav.replace, true);
  assert.deepEqual(plantNav.state, { backgroundLocation, product: plant });

  const categoryNav = buildModalLinkNavigation({
    targetPath: '/category/Succulents',
    backgroundLocation,
  });
  assert.equal(categoryNav.replace, false);
  assert.equal(categoryNav.state, undefined);

  const nonModalPlantNav = buildModalLinkNavigation({
    targetPath: '/plant/55-aloe',
    backgroundLocation: undefined,
    product: plant,
  });
  assert.equal(nonModalPlantNav.replace, false);
  assert.equal(nonModalPlantNav.state, undefined);
});

test('ProductModal never combines onClose with Link navigation', () => {
  const modalSource = fs.readFileSync('src/components/ProductModal.jsx', 'utf8');
  assert.doesNotMatch(modalSource, /onNavigate=\{onClose\}/);
  assert.doesNotMatch(modalSource, /to=\{`\/category\/[^`]+`\}[\s\S]{0,120}onClick=\{onClose\}/);
  assert.match(modalSource, /backgroundLocation=\{backgroundLocation\}/);
});

test('ProductModalWrapper keys product state by cleanId and passes backgroundLocation', () => {
  const wrapperSource = fs.readFileSync('src/components/ProductModalWrapper.jsx', 'utf8');
  assert.match(wrapperSource, /fetchedRecord/);
  assert.match(wrapperSource, /String\(fetchedRecord\.id\) === String\(cleanId\)/);
  assert.match(wrapperSource, /String\(stateProduct\.id\) === String\(cleanId\)/);
  assert.match(wrapperSource, /backgroundLocation=\{backgroundLocation\}/);
});

// ---------- H8: ProductPage state keying & error vs not-found ----------

test('resolveProductFetchState never leaks previous plant A under plant B URL', () => {
  const plantA = { id: 'A', commonName: 'Plant A' };
  const recordA = { id: 'A', data: plantA };

  // Switching to B before useEffect even runs: must show loading, NOT plant A.
  assert.deepEqual(
    resolveProductFetchState({ requestedId: 'B', record: recordA, loading: false, error: null }),
    { status: 'loading', product: null, error: null }
  );

  // Fetching B: must show loading, NOT plant A.
  assert.deepEqual(
    resolveProductFetchState({ requestedId: 'B', record: recordA, loading: true, error: null }),
    { status: 'loading', product: null, error: null }
  );

  // Fetch for B failed: must show error with null product, NOT plant A and NOT not_found.
  const err = new Error('offline');
  assert.deepEqual(
    resolveProductFetchState({ requestedId: 'B', record: recordA, loading: false, error: err }),
    { status: 'error', product: null, error: err }
  );
});

test('resolveProductFetchState distinguishes error from true not_found', () => {
  const err = new Error('Firestore unavailable');

  assert.deepEqual(
    resolveProductFetchState({ requestedId: 'L99', record: null, loading: false, error: err }),
    { status: 'error', product: null, error: err }
  );

  assert.deepEqual(
    resolveProductFetchState({
      requestedId: 'L99',
      record: { id: 'L99', data: null },
      loading: false,
      error: null,
    }),
    { status: 'not_found', product: null, error: null }
  );

  const plantB = { id: 'L99', commonName: 'Rare Cactus' };
  assert.deepEqual(
    resolveProductFetchState({
      requestedId: 'L99',
      record: { id: 'L99', data: plantB },
      loading: false,
      error: null,
    }),
    { status: 'ready', product: plantB, error: null }
  );
});

test('ProductPage keys state by requestedId and exposes Retry UI on fetch error', () => {
  const source = fs.readFileSync('src/pages/ProductPage.jsx', 'utf8');
  assert.match(source, /resolveProductFetchState/);
  assert.match(source, /Couldn't load this plant/);
  assert.match(source, /handleRetry/);
  assert.match(source, /viewState\.status === 'not_found'/);
});

// ---------- H9: InstaReviews exit without history loop ----------

test('getInstaReviewsExitAction pops history when arrived in-app and replaces /reviews on cold open', () => {
  assert.deepEqual(
    getInstaReviewsExitAction({
      locationState: { from: '/reviews' },
      historyIdx: 0,
      historyLength: 1,
      referrer: '',
      origin: 'https://rosaryplanthouse.com',
    }),
    { type: 'back' }
  );

  assert.deepEqual(
    getInstaReviewsExitAction({
      locationState: null,
      historyIdx: 2,
      historyLength: 3,
      referrer: '',
      origin: 'https://rosaryplanthouse.com',
    }),
    { type: 'back' }
  );

  assert.deepEqual(
    getInstaReviewsExitAction({
      locationState: null,
      historyIdx: 0,
      historyLength: 2,
      referrer: 'https://rosaryplanthouse.com/reviews',
      origin: 'https://rosaryplanthouse.com',
    }),
    { type: 'back' }
  );

  assert.deepEqual(
    getInstaReviewsExitAction({
      locationState: null,
      historyIdx: 0,
      historyLength: 1,
      referrer: 'https://www.instagram.com/',
      origin: 'https://rosaryplanthouse.com',
    }),
    { type: 'replace', to: '/reviews' }
  );
});

test('InstaReviewsPage uses exitStories instead of pushing /reviews links', () => {
  const source = fs.readFileSync('src/pages/InstaReviewsPage.jsx', 'utf8');
  assert.match(source, /getInstaReviewsExitAction/);
  assert.match(source, /navigate\(-1\)/);
  assert.match(source, /navigate\(action\.to, \{ replace: true \}\)/);
  assert.doesNotMatch(source, /<Link[^>]*to="\/reviews"/);
  assert.doesNotMatch(source, /navigate\(fromPath\)/);
});

test('missing/hidden plant permission-denied is not-found, other errors are not', () => {
  assert.equal(isProductReadPermissionDenied({ code: 'permission-denied' }), true);
  assert.equal(isProductReadPermissionDenied({ code: 'firestore/permission-denied' }), true);
  assert.equal(isProductReadPermissionDenied({ code: 'unavailable' }), false);
  assert.equal(isProductReadPermissionDenied(new Error('offline')), false);
  assert.equal(isProductReadPermissionDenied(null), false);
  const productService = fs.readFileSync('src/services/productService.js', 'utf8');
  assert.match(productService, /isProductReadPermissionDenied\(docResult\.reason\)\) return null/);
  const limitedService = fs.readFileSync('src/services/limitedService.js', 'utf8');
  assert.match(limitedService, /isProductReadPermissionDenied\(error\)\) return null/);
});
