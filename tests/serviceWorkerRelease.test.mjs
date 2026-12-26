import assert from 'node:assert/strict';
import test from 'node:test';

import { checkForServiceWorkerRelease } from '../src/utils/serviceWorkerRelease.js';

function createHarness(initialSource = 'release-a') {
  let source = initialSource;
  const registrations = [];
  const stored = new Map();
  const serviceWorker = {
    controller: null,
    async register(url) {
      registrations.push(url);
      serviceWorker.controller = {};
      return { scope: '/' };
    },
  };

  return {
    registrations,
    serviceWorker,
    storage: {
      getItem: key => stored.get(key) ?? null,
      setItem: (key, value) => stored.set(key, value),
    },
    fetcher: async (_url, options) => {
      assert.equal(options.cache, 'no-store');
      return { ok: true, text: async () => source };
    },
    digestSource: async value => `hash-${value}`,
    setSource(value) {
      source = value;
    },
  };
}

test('the same service-worker release registers only once across page reloads', async () => {
  const harness = createHarness();
  const options = {
    serviceWorker: harness.serviceWorker,
    storage: harness.storage,
    fetcher: harness.fetcher,
    digestSource: harness.digestSource,
    now: () => 123,
  };

  const first = await checkForServiceWorkerRelease(options);
  const second = await checkForServiceWorkerRelease(options);

  assert.equal(first.updated, true);
  assert.equal(second.updated, false);
  assert.deepEqual(harness.registrations, ['/sw.js?release=hash-release-a']);
});

test('a changed service-worker release bypasses caches and registers a new URL', async () => {
  const harness = createHarness();
  const options = {
    serviceWorker: harness.serviceWorker,
    storage: harness.storage,
    fetcher: harness.fetcher,
    digestSource: harness.digestSource,
    now: () => 456,
  };

  await checkForServiceWorkerRelease(options);
  harness.setSource('release-b');
  const result = await checkForServiceWorkerRelease(options);

  assert.equal(result.updated, true);
  assert.deepEqual(harness.registrations, [
    '/sw.js?release=hash-release-a',
    '/sw.js?release=hash-release-b',
  ]);
});

test('a page without a controlling worker repairs registration even when the hash is stored', async () => {
  const harness = createHarness();
  harness.storage.setItem('rosary-service-worker-release', 'hash-release-a');

  const result = await checkForServiceWorkerRelease({
    serviceWorker: harness.serviceWorker,
    storage: harness.storage,
    fetcher: harness.fetcher,
    digestSource: harness.digestSource,
    now: () => 789,
  });

  assert.equal(result.updated, true);
  assert.deepEqual(harness.registrations, ['/sw.js?release=hash-release-a']);
});

test('service-worker checks are throttled via sessionStorage within 10 minutes when controlled', async () => {
  const harness = createHarness();
  const sessionMap = new Map();
  let fetchCount = 0;
  let clock = 1_000_000;
  const sessionStorage = {
    getItem: key => sessionMap.get(key) ?? null,
    setItem: (key, value) => sessionMap.set(key, value),
  };
  const fetcher = async (url, options) => {
    fetchCount += 1;
    return harness.fetcher(url, options);
  };

  const first = await checkForServiceWorkerRelease({
    serviceWorker: harness.serviceWorker,
    storage: harness.storage,
    sessionStorage,
    fetcher,
    digestSource: harness.digestSource,
    now: () => clock,
  });
  assert.equal(first.updated, true);
  assert.equal(fetchCount, 1);

  clock += 5 * 60 * 1000;
  const throttled = await checkForServiceWorkerRelease({
    serviceWorker: harness.serviceWorker,
    storage: harness.storage,
    sessionStorage,
    fetcher,
    digestSource: harness.digestSource,
    now: () => clock,
  });
  assert.equal(throttled.updated, false);
  assert.equal(throttled.throttled, true);
  assert.equal(fetchCount, 1);

  clock += 6 * 60 * 1000;
  harness.setSource('release-b');
  const afterWindow = await checkForServiceWorkerRelease({
    serviceWorker: harness.serviceWorker,
    storage: harness.storage,
    sessionStorage,
    fetcher,
    digestSource: harness.digestSource,
    now: () => clock,
  });
  assert.equal(afterWindow.updated, true);
  assert.equal(fetchCount, 2);
});
