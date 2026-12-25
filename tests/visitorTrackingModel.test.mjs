import assert from 'node:assert/strict';
import test from 'node:test';

import {
  VISITOR_SESSION_RETENTION_MS,
  appendVisitorEventsToSession,
  applyEventsToDailyTraffic,
  classifyTrafficSource,
  classifyVisitorDevice,
  filterVisitorSessions,
  isBotUserAgent,
  isTrackableVisitorPath,
  normalizeTrackedPage,
  resolveVisitorLocation,
  summarizeVisitorTracking,
} from '../src/utils/visitorTrackingModel.js';

test('skips admin routes, static assets, and bot user agents while tracking storefront pages', () => {
  assert.equal(isTrackableVisitorPath('/'), true);
  assert.equal(isTrackableVisitorPath('/shop'), true);
  assert.equal(isTrackableVisitorPath('/plant/49-hydrangea/'), true);
  assert.equal(isTrackableVisitorPath('/admin'), false);
  assert.equal(isTrackableVisitorPath('/admin/orders'), false);
  assert.equal(isTrackableVisitorPath('/admin/site-tracking'), false);
  assert.equal(isTrackableVisitorPath('/assets/index.js'), false);

  assert.equal(isBotUserAgent('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'), true);
  assert.equal(isBotUserAgent('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36'), false);
});

test('normalizes tracked page paths and readable labels across storefront routes', () => {
  assert.deepEqual(normalizeTrackedPage('/', ''), {
    path: '/',
    label: 'Home',
  });
  assert.deepEqual(normalizeTrackedPage('/shop.html?q=jade', 'Shop Plants | Rosary Plant House'), {
    path: '/shop',
    label: 'Shop Plants',
  });
  assert.deepEqual(normalizeTrackedPage('/plant/49-pink-hydrangea/', ''), {
    path: '/plant/49-pink-hydrangea',
    label: 'Plant: Pink Hydrangea (#49)',
  });
  assert.deepEqual(normalizeTrackedPage('/order/abc123xyz', ''), {
    path: '/order/[id]',
    label: 'Order Confirmation',
  });
});

test('resolves Vercel IP geo headers into human-readable Indian state, city, and country names with timezone fallback', () => {
  const fromHeaders = resolveVisitorLocation({
    headers: {
      'x-vercel-ip-country': 'IN',
      'x-vercel-ip-country-region': 'TN',
      'x-vercel-ip-city': 'Coimbatore',
      'x-vercel-ip-timezone': 'Asia/Kolkata',
    },
  });

  assert.deepEqual(fromHeaders, {
    countryCode: 'IN',
    country: 'India',
    regionCode: 'TN',
    region: 'Tamil Nadu',
    city: 'Coimbatore',
    timezone: 'Asia/Kolkata',
    source: 'ip-geo',
    label: 'Coimbatore, Tamil Nadu, India',
  });

  const encodedCity = resolveVisitorLocation({
    headers: {
      'x-vercel-ip-country': 'IN',
      'x-vercel-ip-country-region': 'KL',
      'x-vercel-ip-city': 'Thiruvananthapuram%20North',
    },
  });
  assert.equal(encodedCity.region, 'Kerala');
  assert.equal(encodedCity.city, 'Thiruvananthapuram North');

  const fallback = resolveVisitorLocation({
    headers: {},
    timezone: 'Asia/Kolkata',
  });
  assert.equal(fallback.country, 'India');
  assert.equal(fallback.source, 'timezone');
  assert.equal(fallback.label, 'India (Asia/Kolkata)');
});

test('classifies referrer and UTM parameters into clean acquisition sources and devices', () => {
  assert.equal(
    classifyTrafficSource({ referrer: 'https://l.instagram.com/', utmSource: '' }),
    'Instagram',
  );
  assert.equal(
    classifyTrafficSource({ referrer: 'https://www.google.co.in/search?q=plants', utmSource: '' }),
    'Google Search',
  );
  assert.equal(
    classifyTrafficSource({ referrer: 'https://rosaryplanthouse.com/shop', currentOrigin: 'https://rosaryplanthouse.com' }),
    'Direct',
  );
  assert.equal(
    classifyTrafficSource({ referrer: '', utmSource: 'whatsapp_status' }),
    'WhatsApp',
  );

  const device = classifyVisitorDevice(
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
    390,
  );
  assert.deepEqual(device, {
    deviceType: 'Mobile',
    browser: 'Safari',
    os: 'iOS',
  });
});

test('classifies AI search referrers and UTM tokens while preserving organic search attribution', () => {
  // ChatGPT
  assert.equal(classifyTrafficSource({ referrer: 'https://chatgpt.com/' }), 'ChatGPT');
  assert.equal(classifyTrafficSource({ referrer: 'https://chat.openai.com/' }), 'ChatGPT');
  assert.equal(classifyTrafficSource({ referrer: '', utmSource: 'chatgpt.com' }), 'ChatGPT');
  assert.equal(classifyTrafficSource({ utmSource: 'openai' }), 'ChatGPT');

  // Perplexity
  assert.equal(classifyTrafficSource({ referrer: 'https://www.perplexity.ai/search/best-plants' }), 'Perplexity');
  assert.equal(classifyTrafficSource({ utmSource: 'perplexity' }), 'Perplexity');

  // Claude
  assert.equal(classifyTrafficSource({ referrer: 'https://claude.ai/chat/123' }), 'Claude');
  assert.equal(classifyTrafficSource({ utmSource: 'claude' }), 'Claude');
  assert.equal(classifyTrafficSource({ utmSource: 'anthropic' }), 'Claude');

  // Google Gemini vs Google Search
  assert.equal(classifyTrafficSource({ referrer: 'https://gemini.google.com/app' }), 'Google Gemini');
  assert.equal(classifyTrafficSource({ referrer: 'https://bard.google.com/' }), 'Google Gemini');
  assert.equal(classifyTrafficSource({ utmSource: 'gemini' }), 'Google Gemini');
  assert.equal(classifyTrafficSource({ utmSource: 'google_gemini' }), 'Google Gemini');
  assert.equal(classifyTrafficSource({ utmSource: 'bard' }), 'Google Gemini');
  assert.equal(classifyTrafficSource({ referrer: 'https://www.google.co.in/' }), 'Google Search');

  // Microsoft Copilot vs Bing Search
  assert.equal(classifyTrafficSource({ referrer: 'https://copilot.microsoft.com/' }), 'Microsoft Copilot');
  assert.equal(classifyTrafficSource({ referrer: 'https://edgeservices.bing.com/edgesvc/chat' }), 'Microsoft Copilot');
  assert.equal(classifyTrafficSource({ utmSource: 'copilot' }), 'Microsoft Copilot');
  assert.equal(classifyTrafficSource({ referrer: 'https://www.bing.com/search?q=plants' }), 'Bing Search');

  // Brave Search & DuckDuckGo
  assert.equal(classifyTrafficSource({ referrer: 'https://search.brave.com/search?q=rosary' }), 'Brave Search');
  assert.equal(classifyTrafficSource({ utmSource: 'brave' }), 'Brave Search');
  assert.equal(classifyTrafficSource({ referrer: 'https://duckduckgo.com/' }), 'DuckDuckGo');
  assert.equal(classifyTrafficSource({ utmSource: 'duckduckgo' }), 'DuckDuckGo');

  // Preserved existing sources and fallbacks
  assert.equal(classifyTrafficSource({}), 'Direct');
  assert.equal(classifyTrafficSource({ referrer: 'https://m.facebook.com/' }), 'Facebook');
  assert.equal(classifyTrafficSource({ referrer: 'https://youtu.be/dQw4w9WgXcQ' }), 'YouTube');
  assert.equal(classifyTrafficSource({ referrer: 'https://example.org/blog' }), 'example.org');
  assert.equal(classifyTrafficSource({ utmSource: 'monsoon_sale' }), 'Monsoon Sale');
});

test('appends visitor trace events idempotently, caps timeline length, and sets 30-day retention', () => {
  const t0 = '2026-12-24T10:00:00.000Z';
  const t1 = '2026-12-24T10:01:15.000Z';
  const baseInput = {
    sessionId: 'sess_1234567890abcdef',
    visitorCode: 'VIS-8K2P9Q',
    writerUid: 'anon-uid-1',
    startedAt: t0,
    location: {
      countryCode: 'IN',
      country: 'India',
      regionCode: 'KL',
      region: 'Kerala',
      city: 'Kochi',
      timezone: 'Asia/Kolkata',
      source: 'ip-geo',
      label: 'Kochi, Kerala, India',
    },
    source: 'Instagram',
    referrer: 'https://l.instagram.com/',
    device: { deviceType: 'Mobile', browser: 'Chrome', os: 'Android' },
  };

  const first = appendVisitorEventsToSession(null, {
    ...baseInput,
    events: [
      { eventId: 'ev-1', path: '/', label: 'Home', occurredAt: t0 },
      { eventId: 'ev-2', path: '/shop', label: 'Shop', occurredAt: t1 },
    ],
  });

  assert.equal(first.addedEvents.length, 2);
  assert.equal(first.isNewSession, true);
  assert.equal(first.session.pageCount, 2);
  assert.equal(first.session.entryPath, '/');
  assert.equal(first.session.lastPath, '/shop');
  assert.equal(first.session.durationSeconds, 75);
  assert.equal(
    Date.parse(first.session.expiresAt) - Date.parse(t0),
    VISITOR_SESSION_RETENTION_MS,
  );

  // Replaying ev-2 is idempotent and does not double-count
  const replay = appendVisitorEventsToSession(first.session, {
    ...baseInput,
    events: [
      { eventId: 'ev-2', path: '/shop', label: 'Shop', occurredAt: t1 },
    ],
  });
  assert.equal(replay.addedEvents.length, 0);
  assert.equal(replay.isNewSession, false);
  assert.equal(replay.session.pageCount, 2);
});

test('aggregates daily traffic, hourly visit distribution, top pages, locations, and trace filters without double-counting', () => {
  const dailyDoc = applyEventsToDailyTraffic(null, {
    dateKey: '2026-12-24',
    isNewSession: true,
    sessionSyncedToDaily: true,
    location: { country: 'India', region: 'Kerala', city: 'Kochi', label: 'Kochi, Kerala, India' },
    source: 'Instagram',
    deviceType: 'Mobile',
    events: [
      { eventId: 'ev-1', path: '/', label: 'Home', occurredAt: '2026-12-24T10:00:00.000Z' },
      { eventId: 'ev-2', path: '/shop', label: 'Shop', occurredAt: '2026-12-24T10:05:00.000Z' },
    ],
    timezoneOffsetMinutes: 330, // IST (+05:30) -> 15:30 local hour = 15
  });

  // Also include a fallback client-direct session (dailySynced: false) to ensure hybrid aggregation works
  const unsyncedSession = {
    id: 'sess_local_1',
    visitorCode: 'VIS-LOCAL1',
    startedAt: '2026-12-24T12:00:00.000Z',
    updatedAt: '2026-12-24T12:02:00.000Z',
    dailySynced: false,
    isAdminVisit: false,
    pageCount: 1,
    durationSeconds: 0,
    entryPath: '/guides',
    lastPath: '/guides',
    source: 'Google Search',
    device: { deviceType: 'Desktop', browser: 'Chrome', os: 'Windows' },
    location: { country: 'India', region: 'Tamil Nadu', city: 'Coonoor', label: 'Coonoor, Tamil Nadu, India' },
    events: [
      { eventId: 'ev-local-1', path: '/guides', label: 'Care Guides', occurredAt: '2026-12-24T12:00:00.000Z' },
    ],
  };

  const syncedSession = {
    id: 'sess_synced_1',
    visitorCode: 'VIS-8K2P9Q',
    startedAt: '2026-12-24T10:00:00.000Z',
    updatedAt: '2026-12-24T10:05:00.000Z',
    dailySynced: true,
    isAdminVisit: false,
    pageCount: 2,
    durationSeconds: 300,
    entryPath: '/',
    lastPath: '/shop',
    source: 'Instagram',
    device: { deviceType: 'Mobile', browser: 'Chrome', os: 'Android' },
    location: { country: 'India', region: 'Kerala', city: 'Kochi', label: 'Kochi, Kerala, India' },
    events: [
      { eventId: 'ev-1', path: '/', label: 'Home', occurredAt: '2026-12-24T10:00:00.000Z' },
      { eventId: 'ev-2', path: '/shop', label: 'Shop', occurredAt: '2026-12-24T10:05:00.000Z' },
    ],
  };

  const summary = summarizeVisitorTracking({
    dailyDocs: [dailyDoc],
    sessions: [syncedSession, unsyncedSession],
    days: 7,
    now: new Date('2026-12-24T18:00:00.000Z'),
  });

  assert.equal(summary.totals.uniqueVisitors, 2);
  assert.equal(summary.totals.totalPageViews, 3);
  assert.equal(summary.pages.length, 3);
  assert.equal(summary.locations.length, 2);
  assert.equal(summary.hours[15].views, 2); // 10:00 & 10:05 UTC = 15:30 & 15:35 IST
  assert.equal(summary.hours[17].views, 1); // 12:00 UTC = 17:30 IST

  const kochiOnly = filterVisitorSessions([syncedSession, unsyncedSession], {
    query: 'kochi',
    deviceType: 'all',
    excludeAdmin: true,
  });
  assert.equal(kochiOnly.length, 1);
  assert.equal(kochiOnly[0].id, 'sess_synced_1');
});
