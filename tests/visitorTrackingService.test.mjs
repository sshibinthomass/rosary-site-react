import assert from 'node:assert/strict';
import test from 'node:test';

import { createVisitorSessionTracker } from '../src/services/visitorTrackingService.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  };
}

test('batches storefront page views within a session, skips admin paths, and avoids duplicate consecutive views', async () => {
  const sessionStorage = createMemoryStorage();
  const sentBatches = [];
  let currentMs = Date.parse('2026-12-24T10:00:00.000Z');

  const tracker = createVisitorSessionTracker({
    sessionStorage,
    now: () => new Date(currentMs),
    randomUUID: () => `uuid-${currentMs}`,
    userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/126.0 Mobile Safari/537.36',
    referrer: 'https://l.instagram.com/',
    timezone: 'Asia/Kolkata',
    screenWidth: 390,
    sendApiBatch: async (payload) => {
      sentBatches.push(structuredClone(payload));
      return { ok: true, recordedEvents: payload.events.length };
    },
    writeFallbackSession: async () => {
      throw new Error('fallback should not run when API succeeds');
    },
  });

  tracker.trackPageView({ path: '/', search: '?utm_source=instagram', title: 'Rosary Plant House' });
  // Immediate duplicate of '/' within 2 seconds is ignored
  currentMs += 500;
  tracker.trackPageView({ path: '/', search: '?utm_source=instagram', title: 'Rosary Plant House' });
  // Admin path is always skipped
  currentMs += 1_000;
  tracker.trackPageView({ path: '/admin/site-tracking', search: '', title: 'Admin' });
  // Second storefront route
  currentMs += 3_000;
  tracker.trackPageView({ path: '/shop', search: '', title: 'Shop | Rosary Plant House' });

  await tracker.flush();

  assert.equal(sentBatches.length, 1);
  assert.equal(sentBatches[0].utmSource, 'instagram');
  assert.equal(sentBatches[0].events.length, 2);
  assert.equal(sentBatches[0].events[0].path, '/');
  assert.equal(sentBatches[0].events[1].path, '/shop');

  // Flushing again with no new events sends nothing
  await tracker.flush();
  assert.equal(sentBatches.length, 1);
});

test('falls back to direct session write when Vercel API endpoint is unavailable in local dev or native runtime', async () => {
  const sessionStorage = createMemoryStorage();
  const fallbackWrites = [];

  const tracker = createVisitorSessionTracker({
    sessionStorage,
    now: () => new Date('2026-12-24T11:00:00.000Z'),
    randomUUID: () => 'ev-fallback-1',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0',
    referrer: '',
    timezone: 'Asia/Kolkata',
    screenWidth: 1440,
    sendApiBatch: async () => ({ ok: false, unavailable: true }),
    writeFallbackSession: async (sessionSnapshot) => {
      fallbackWrites.push(structuredClone(sessionSnapshot));
    },
  });

  tracker.trackPageView({ path: '/guides', search: '', title: 'Care Guides' });
  await tracker.flush();

  assert.equal(fallbackWrites.length, 1);
  assert.equal(fallbackWrites[0].entryPath, '/guides');
  assert.equal(fallbackWrites[0].dailySynced, false);
  assert.equal(fallbackWrites[0].location.country, 'India');
  assert.equal(fallbackWrites[0].events.length, 1);
});
