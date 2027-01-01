import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  createLatestRequestGuard,
  mergeAllShopProducts,
  normalizeLimitedCatalogItems,
  observeLoadMoreSentinel,
  shouldShowShopSkeleton,
} from '../src/utils/shopLoadState.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.join(__dirname, '..');
const shopPageSource = fs.readFileSync(path.join(projectRoot, 'src', 'pages', 'ShopPage.jsx'), 'utf8');
const productCardSource = fs.readFileSync(path.join(projectRoot, 'src', 'components', 'ProductCard.jsx'), 'utf8');
const appLifecycleSource = fs.readFileSync(path.join(projectRoot, 'src', 'components', 'AppLifecycle.jsx'), 'utf8');

test('shouldShowShopSkeleton only shows skeletons on initial load with nothing displayed', () => {
  assert.equal(shouldShowShopSkeleton({ hasDisplayedProducts: false, silent: false }), true);
  assert.equal(shouldShowShopSkeleton({ hasDisplayedProducts: true, silent: false }), false);
  assert.equal(shouldShowShopSkeleton({ hasDisplayedProducts: false, silent: true }), false);
  assert.equal(shouldShowShopSkeleton({ hasDisplayedProducts: true, silent: true }), false);
});

test('createLatestRequestGuard prevents older slower loadProducts responses from winning', () => {
  const guard = createLatestRequestGuard();
  const first = guard.next();
  const second = guard.next();

  assert.equal(guard.isCurrent(first), false);
  assert.equal(guard.isCurrent(second), true);

  guard.invalidate();
  assert.equal(guard.isCurrent(second), false);
});

test('mergeAllShopProducts shows normal plants even if limited fetch is slow or failed', () => {
  const normal = [{ id: '1', title: 'Echeveria' }, { id: '2', title: 'Aloe' }];
  const limited = [{ id: 'L1', title: 'Rare Haworthia' }];

  // Initial load where limited is still pending or failed.
  assert.deepEqual(
    mergeAllShopProducts({ normalProducts: normal, limitedProducts: null }),
    normal
  );

  // Silent refresh where limited is still pending preserves previously shown limited plants.
  const previous = [...normalizeLimitedCatalogItems(limited), ...normal];
  assert.deepEqual(
    mergeAllShopProducts({
      normalProducts: [{ id: '1', title: 'Echeveria Updated' }],
      limitedProducts: null,
      previousProducts: previous,
      preservePreviousLimited: true,
    }),
    [
      { id: 'L1', title: 'Rare Haworthia', category: 'Limited' },
      { id: '1', title: 'Echeveria Updated' },
    ]
  );

  // Both resolved: limited plants get default Limited category and precede normal plants.
  assert.deepEqual(
    mergeAllShopProducts({ normalProducts: normal, limitedProducts: limited }),
    [
      { id: 'L1', title: 'Rare Haworthia', category: 'Limited' },
      ...normal,
    ]
  );
});

test('observeLoadMoreSentinel re-attaches when sentinel node remounts and disconnects cleanly', () => {
  const instances = [];

  class FakeIntersectionObserver {
    constructor(callback, options) {
      this.callback = callback;
      this.options = options;
      this.observed = [];
      this.disconnected = false;
      instances.push(this);
    }
    observe(node) {
      this.observed.push(node);
    }
    disconnect() {
      this.disconnected = true;
    }
    trigger(isIntersecting) {
      this.callback([{ isIntersecting }]);
    }
  }

  let loadCount = 0;
  const nodeA = { id: 'sentinel-a' };
  const nodeB = { id: 'sentinel-b' };

  const disconnectA = observeLoadMoreSentinel({
    node: nodeA,
    hasMore: true,
    onLoadMore: () => { loadCount += 1; },
    ObserverClass: FakeIntersectionObserver,
  });

  assert.equal(instances.length, 1);
  assert.deepEqual(instances[0].observed, [nodeA]);
  assert.equal(instances[0].options.rootMargin, '200px');

  instances[0].trigger(false);
  assert.equal(loadCount, 0);
  instances[0].trigger(true);
  assert.equal(loadCount, 1);

  // Simulate remounted sentinel element (same list length / hasMore).
  disconnectA();
  assert.equal(instances[0].disconnected, true);

  const disconnectB = observeLoadMoreSentinel({
    node: nodeB,
    hasMore: true,
    onLoadMore: () => { loadCount += 1; },
    ObserverClass: FakeIntersectionObserver,
  });

  assert.equal(instances.length, 2);
  assert.deepEqual(instances[1].observed, [nodeB]);
  instances[1].trigger(true);
  assert.equal(loadCount, 2);
  disconnectB();
  assert.equal(instances[1].disconnected, true);

  // Does not construct an observer when hasMore is false or node is missing.
  observeLoadMoreSentinel({
    node: nodeB,
    hasMore: false,
    onLoadMore: () => { loadCount += 1; },
    ObserverClass: FakeIntersectionObserver,
  });
  observeLoadMoreSentinel({
    node: null,
    hasMore: true,
    onLoadMore: () => { loadCount += 1; },
    ObserverClass: FakeIntersectionObserver,
  });
  assert.equal(instances.length, 2);
});

test('ShopPage wires silent catalog refresh, callback-ref sentinel, fallback button, and isolated search', () => {
  assert.match(shopPageSource, /loadProducts\(\{\s*silent:\s*true/);
  assert.match(shopPageSource, /const \[sentinelNode, setSentinelNode\] = useState\(null\)/);
  assert.match(shopPageSource, /ref=\{setSentinelNode\}/);
  assert.match(shopPageSource, /observeLoadMoreSentinel/);
  assert.match(shopPageSource, />\s*Load more plants\s*</);
  assert.doesNotMatch(shopPageSource, /Loading more plants\.\.\./);
  assert.match(shopPageSource, /const ShopSearchSection = memo\(/);
  assert.match(shopPageSource, /createLatestRequestGuard/);
});

test('ProductCard is memoized while keeping CartContext subscription', () => {
  assert.match(productCardSource, /const ProductCard = memo\(/);
  assert.match(productCardSource, /useCart\(\)/);
});

test('AppLifecycle gates refresh through createCatalogRefreshController without clearing cache on every focus', () => {
  assert.match(appLifecycleSource, /createCatalogRefreshController/);
  assert.doesNotMatch(appLifecycleSource, /clearProductCacheStorage/);
});
