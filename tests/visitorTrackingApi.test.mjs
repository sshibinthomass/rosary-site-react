import assert from 'node:assert/strict';
import test from 'node:test';

import {
  VISITOR_PRIMARY_USER_TOKEN_HEADER,
  createVisitorTrackingHandler,
} from '../api/visitor-tracking-core.js';

const NOW = new Date('2026-12-24T10:30:00.000Z');
const WRITER_TOKEN = 'anon-writer-1';
const OTHER_WRITER_TOKEN = 'anon-writer-2';
const CUSTOMER_TOKEN = 'customer-token';
const ADMIN_TOKEN = 'admin-token';

function createMemoryTrackingRepository() {
  const sessions = new Map();
  const dailyTraffic = new Map();
  return {
    sessions,
    dailyTraffic,
    async recordBatch({ sessionId, dateKey, mutate }) {
      const existingSession = sessions.has(sessionId) ? structuredClone(sessions.get(sessionId)) : null;
      const existingDaily = dailyTraffic.has(dateKey) ? structuredClone(dailyTraffic.get(dateKey)) : null;
      const decision = await mutate({ existingSession, existingDaily });
      if (decision.session) {
        sessions.set(sessionId, structuredClone(decision.session));
      }
      if (decision.daily) {
        dailyTraffic.set(dateKey, structuredClone(decision.daily));
      }
      return decision.response;
    },
  };
}

async function verifyTestIdToken(token) {
  if (token === WRITER_TOKEN) {
    return { uid: 'writer-uid-1', firebase: { sign_in_provider: 'anonymous' } };
  }
  if (token === OTHER_WRITER_TOKEN) {
    return { uid: 'writer-uid-2', firebase: { sign_in_provider: 'anonymous' } };
  }
  if (token === CUSTOMER_TOKEN) {
    return {
      uid: 'cust-1',
      email: 'plantlover@example.com',
      name: 'Meera Nair',
      firebase: { sign_in_provider: 'google.com' },
    };
  }
  if (token === ADMIN_TOKEN) {
    return {
      uid: 'admin-1',
      email: 'rosaryplanthouse@gmail.com',
      name: 'Rosary Admin',
      firebase: { sign_in_provider: 'google.com' },
    };
  }
  throw new Error('invalid token');
}

function buildRequest(body, headers = {}, method = 'POST') {
  return {
    method,
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${WRITER_TOKEN}`,
      'user-agent': 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36',
      'x-vercel-ip-country': 'IN',
      'x-vercel-ip-country-region': 'TN',
      'x-vercel-ip-city': 'Coonoor',
      'x-vercel-ip-timezone': 'Asia/Kolkata',
      ...headers,
    },
    body,
  };
}

test('records visitor trace with Vercel geo headers and updates daily traffic atomically', async () => {
  const repository = createMemoryTrackingRepository();
  const handler = createVisitorTrackingHandler({
    repository,
    verifyIdToken: verifyTestIdToken,
    now: () => NOW,
  });

  const payload = {
    sessionId: 'sess_0000000000000001',
    visitorCode: 'VIS-4M7P2K',
    startedAt: '2026-12-24T10:29:00.000Z',
    referrer: 'https://l.instagram.com/',
    utmSource: '',
    timezone: 'Asia/Kolkata',
    screenWidth: 390,
    events: [
      { eventId: 'ev-1', path: '/', title: 'Rosary Plant House', occurredAt: '2026-12-24T10:29:00.000Z' },
      { eventId: 'ev-2', path: '/plant/49-hydrangea/', title: 'Hydrangea | Rosary Plant House', occurredAt: '2026-12-24T10:29:45.000Z' },
    ],
  };

  const first = await handler(buildRequest(payload));
  assert.equal(first.status, 200);
  assert.equal(first.body.recordedEvents, 2);

  const storedSession = repository.sessions.get('sess_0000000000000001');
  assert.equal(storedSession.location.city, 'Coonoor');
  assert.equal(storedSession.location.region, 'Tamil Nadu');
  assert.equal(storedSession.location.country, 'India');
  assert.equal(storedSession.source, 'Instagram');
  assert.equal(storedSession.device.deviceType, 'Mobile');
  assert.equal(storedSession.pageCount, 2);
  assert.equal(storedSession.dailySynced, true);

  const daily = repository.dailyTraffic.get('2026-12-24');
  assert.equal(daily.uniqueVisitors, 1);
  assert.equal(daily.totalViews, 2);

  // Replaying duplicate events is idempotent
  const replay = await handler(buildRequest(payload));
  assert.equal(replay.status, 200);
  assert.equal(replay.body.recordedEvents, 0);
  assert.equal(repository.dailyTraffic.get('2026-12-24').totalViews, 2);
});

test('prevents another anonymous writer from hijacking an existing sessionId', async () => {
  const repository = createMemoryTrackingRepository();
  const handler = createVisitorTrackingHandler({
    repository,
    verifyIdToken: verifyTestIdToken,
    now: () => NOW,
  });

  const payload = {
    sessionId: 'sess_0000000000000002',
    visitorCode: 'VIS-4M7P2K',
    startedAt: '2026-12-24T10:29:00.000Z',
    referrer: '',
    utmSource: '',
    timezone: 'Asia/Kolkata',
    screenWidth: 1280,
    events: [
      { eventId: 'ev-1', path: '/', title: 'Home', occurredAt: '2026-12-24T10:29:00.000Z' },
    ],
  };

  await handler(buildRequest(payload));
  const hijack = await handler(buildRequest({
    ...payload,
    events: [{ eventId: 'ev-2', path: '/shop', title: 'Shop', occurredAt: '2026-12-24T10:30:00.000Z' }],
  }, {
    authorization: `Bearer ${OTHER_WRITER_TOKEN}`,
  }));

  assert.equal(hijack.status, 403);
  assert.equal(hijack.body.error.code, 'writer-mismatch');
});

test('attaches verified customer identity while isolating admin visits from daily customer rollups', async () => {
  const repository = createMemoryTrackingRepository();
  const handler = createVisitorTrackingHandler({
    repository,
    verifyIdToken: verifyTestIdToken,
    now: () => NOW,
  });

  const customerRes = await handler(buildRequest({
    sessionId: 'sess_customer_000001',
    visitorCode: 'VIS-CUST01',
    startedAt: '2026-12-24T10:29:00.000Z',
    referrer: '',
    utmSource: 'whatsapp',
    timezone: 'Asia/Kolkata',
    screenWidth: 412,
    events: [{ eventId: 'ev-c1', path: '/shop', title: 'Shop', occurredAt: '2026-12-24T10:29:00.000Z' }],
  }, {
    [VISITOR_PRIMARY_USER_TOKEN_HEADER]: CUSTOMER_TOKEN,
  }));
  assert.equal(customerRes.status, 200);
  assert.equal(repository.sessions.get('sess_customer_000001').userEmail, 'plantlover@example.com');
  assert.equal(repository.dailyTraffic.get('2026-12-24').uniqueVisitors, 1);

  const adminRes = await handler(buildRequest({
    sessionId: 'sess_admin_000000001',
    visitorCode: 'VIS-ADMN01',
    startedAt: '2026-12-24T10:29:30.000Z',
    referrer: '',
    utmSource: '',
    timezone: 'Asia/Kolkata',
    screenWidth: 1440,
    events: [{ eventId: 'ev-a1', path: '/shop', title: 'Shop', occurredAt: '2026-12-24T10:29:30.000Z' }],
  }, {
    [VISITOR_PRIMARY_USER_TOKEN_HEADER]: ADMIN_TOKEN,
  }));
  assert.equal(adminRes.status, 200);
  assert.equal(repository.sessions.get('sess_admin_000000001').isAdminVisit, true);
  assert.equal(repository.sessions.get('sess_admin_000000001').dailySynced, false);
  // Daily rollup stays 1 customer visitor (admin visit not mixed into dailyTraffic)
  assert.equal(repository.dailyTraffic.get('2026-12-24').uniqueVisitors, 1);
});

test('skips bot traffic and rejects non-POST methods', async () => {
  const repository = createMemoryTrackingRepository();
  const handler = createVisitorTrackingHandler({
    repository,
    verifyIdToken: verifyTestIdToken,
    now: () => NOW,
  });

  const getRes = await handler(buildRequest({}, {}, 'GET'));
  assert.equal(getRes.status, 405);

  const botRes = await handler(buildRequest({
    sessionId: 'sess_bot_00000000001',
    visitorCode: 'VIS-BOT001',
    startedAt: '2026-12-24T10:29:00.000Z',
    referrer: '',
    utmSource: '',
    timezone: 'UTC',
    screenWidth: 1024,
    events: [{ eventId: 'ev-b1', path: '/', title: 'Home', occurredAt: '2026-12-24T10:29:00.000Z' }],
  }, {
    'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  }));

  assert.equal(botRes.status, 202);
  assert.equal(botRes.body.skipped, 'bot');
  assert.equal(repository.sessions.size, 0);
});
