import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import { generateQrCodeDataUri, generateQrCodeSvg, generateQrMatrix } from '../src/utils/qrCodeSvg.js';
import { createPromoUsageHandler } from '../api/promo-usage.js';

const readRepoFile = (relPath) => readFile(new URL(`../${relPath}`, import.meta.url), 'utf8');

// 1. Firestore rules hardening
test('firestore.rules requires email_verified for isAdmin()', async () => {
  const rules = await readRepoFile('firestore.rules');
  const start = rules.indexOf('function isAdmin()');
  const end = rules.indexOf('function isValidCheckoutAttemptAdminUpdate()');
  const block = rules.slice(start, end);

  assert.match(block, /request\.auth\.token\.email_verified\s*==\s*true/);
});

test('firestore.rules restricts promoCodes listing to admins while keeping single-code get public', async () => {
  const rules = await readRepoFile('firestore.rules');
  const start = rules.indexOf('match /promoCodes/{code}');
  const end = rules.indexOf('function isValidOrderCustomer');
  const block = rules.slice(start, end);

  assert.match(block, /allow\s+get:\s*if\s+true\s*;/);
  assert.match(block, /allow\s+list:\s*if\s+isAdmin\(\)\s*;/);
  assert.doesNotMatch(block, /allow\s+read:\s*if\s+true\s*;/);
});

test('firestore.rules validates order creation and restricts customer order updates to customer + updatedAt', async () => {
  const rules = await readRepoFile('firestore.rules');
  const ordersStart = rules.indexOf('match /orders/{orderId}');
  const ordersEnd = rules.indexOf('match /checkoutAttempts/{attemptId}');
  const ordersBlock = rules.slice(ordersStart, ordersEnd);

  assert.doesNotMatch(ordersBlock, /allow\s+create:\s*if\s+true\s*;/);
  assert.match(ordersBlock, /allow\s+create:\s*if\s+isValidOrderCreate\(\)\s*;/);
  assert.match(ordersBlock, /allow\s+update:\s*if\s+isAdmin\(\)\s*\|\|\s*isValidOrderCustomerUpdate\(\)\s*;/);

  const createHelper = rules.slice(
    rules.indexOf('function isValidOrderCreate()'),
    rules.indexOf('function isValidOrderCustomerUpdate()'),
  );
  assert.match(createHelper, /data\.items\s+is\s+list/);
  assert.match(createHelper, /data\.items\.size\(\)\s*>\s*0/);
  assert.match(createHelper, /data\.items\.size\(\)\s*<=\s*100/);
  assert.match(createHelper, /data\.totalAmount\s+is\s+number/);
  assert.match(createHelper, /data\.totalAmount\s*>\s*0/);
  assert.match(createHelper, /data\.status\s*==\s*'pending'/);
  assert.match(createHelper, /data\.createdAt\s*==\s*request\.time/);

  const updateHelper = rules.slice(
    rules.indexOf('function isValidOrderCustomerUpdate()'),
    ordersStart,
  );
  assert.match(updateHelper, /diff\(resource\.data\)\.affectedKeys\(\)\.hasOnly\(\['customer',\s*'updatedAt'\]\)/);
  assert.match(updateHelper, /data\.customer\.userId\s*==\s*resource\.data\.customer\.userId/);
});

test('firestore.rules enforces timestamp bounds on visitorSessions', async () => {
  const rules = await readRepoFile('firestore.rules');
  const start = rules.indexOf('function isValidVisitorSessionBase()');
  const end = rules.indexOf('match /visitorDailyTraffic/');
  const block = rules.slice(start, end);

  assert.match(block, /data\.updatedAt\s*>=\s*data\.startedAt/);
  assert.match(block, /data\.expiresAt\s*>\s*data\.updatedAt/);
  assert.match(block, /data\.expiresAt\s*<=\s*request\.time\s*\+\s*duration\.value\(35,\s*'d'\)/);
  assert.match(block, /request\.resource\.data\.updatedAt\s*>=\s*resource\.data\.updatedAt/);
});

// 2 & 3. Stored DOM XSS, inline print script removal, pincode fix, QR leak removal
test('admin print and PDF flows escape HTML, remove inline print scripts, fix pincode, and drop api.qrserver.com', async () => {
  const files = [
    'src/pages/AdminOrdersPage.jsx',
    'src/utils/pdfGenerator.js',
    'src/pages/AdminDashboard.jsx',
    'src/pages/AdminExportPage.jsx',
  ];

  for (const file of files) {
    const src = await readRepoFile(file);
    assert.match(src, /escapeHtml/, `${file} must use escapeHtml`);
    assert.doesNotMatch(src, /<script>[\s\S]*?window\.onload/, `${file} must not embed inline window.onload script`);
  }

  const adminOrders = await readRepoFile('src/pages/AdminOrdersPage.jsx');
  assert.doesNotMatch(adminOrders, /api\.qrserver\.com/);
  assert.match(adminOrders, /generateQrCodeDataUri/);
  assert.doesNotMatch(adminOrders, /643101/);
  assert.match(adminOrders, /Pincode :<\/span>\s*643102/);
});

// 4. Zero-dependency QR Code SVG generator
test('generateQrMatrix produces valid QR dimensions, finder patterns, and dark module', () => {
  const matrixV1 = generateQrMatrix('HELLO');
  assert.equal(matrixV1.length, 21);
  for (const row of matrixV1) {
    assert.equal(row.length, 21);
  }
  // Check top-left 7x7 finder pattern border and center
  assert.equal(matrixV1[0][0], 1);
  assert.equal(matrixV1[0][6], 1);
  assert.equal(matrixV1[6][0], 1);
  assert.equal(matrixV1[6][6], 1);
  assert.equal(matrixV1[3][3], 1);
  assert.equal(matrixV1[1][1], 0);
  // Check always-dark module at (4*version + 9, 8) => (13, 8) for V1
  assert.equal(matrixV1[13][8], 1);

  // Typical order URL (~55 bytes) fits cleanly in Version 4 (33x33)
  const orderMatrix = generateQrMatrix('https://rosaryplanthouse.com/order/p9IhfP2nJsgsx6S5Kx1r');
  assert.equal(orderMatrix.length, 33);
  assert.equal(orderMatrix[4 * 4 + 9][8], 1);

  assert.throws(() => generateQrMatrix('x'.repeat(250)), RangeError);
});

test('generateQrCodeSvg and generateQrCodeDataUri generate local SVG output', () => {
  const svg = generateQrCodeSvg('https://instagram.com/rosary_plant_house', { size: 80 });
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="80" height="80"/);
  assert.match(svg, /<path d="M/);
  assert.match(svg, /<\/svg>$/);

  const uri = generateQrCodeDataUri('https://rosaryplanthouse.com/order/abc123', { size: 150 });
  assert.ok(uri.startsWith('data:image/svg+xml;utf8,'));
  assert.ok(decodeURIComponent(uri.slice('data:image/svg+xml;utf8,'.length)).includes('width="150"'));
});

// 5. Cryptographic PRNG in orderService.js
test('orderService.js uses crypto.getRandomValues for generateOrderId()', async () => {
  const src = await readRepoFile('src/services/orderService.js');
  const start = src.indexOf('export function generateOrderId()');
  const end = src.indexOf('export async function createOrder');
  const block = src.slice(start, end);

  assert.match(block, /cryptoObj\.getRandomValues/);
});

// 6. Promo usage API endpoint + promoService.js client
function createMockFirestore(initialCollections = {}) {
  const store = new Map();
  for (const [colName, docs] of Object.entries(initialCollections)) {
    const colMap = new Map();
    for (const [id, data] of Object.entries(docs)) {
      colMap.set(id, structuredClone(data));
    }
    store.set(colName, colMap);
  }

  const getColMap = (colName) => {
    if (!store.has(colName)) store.set(colName, new Map());
    return store.get(colName);
  };

  const makeDocRef = (colName, id) => ({
    colName,
    id,
    async get() {
      const data = getColMap(colName).get(id);
      return {
        exists: data !== undefined,
        id,
        ref: makeDocRef(colName, id),
        data: () => (data !== undefined ? structuredClone(data) : undefined),
      };
    },
  });

  const firestore = {
    collection(colName) {
      return {
        doc: (id) => makeDocRef(colName, id),
        where(field, op, value) {
          assert.equal(op, '==');
          return {
            limit(n) {
              return {
                async get() {
                  const docs = [];
                  for (const [id, data] of getColMap(colName).entries()) {
                    if (data[field] === value) {
                      docs.push({
                        exists: true,
                        id,
                        ref: makeDocRef(colName, id),
                        data: () => structuredClone(data),
                      });
                      if (docs.length >= n) break;
                    }
                  }
                  return { empty: docs.length === 0, docs };
                },
              };
            },
          };
        },
      };
    },
    async runTransaction(fn) {
      const pendingUpdates = [];
      const transaction = {
        async get(ref) {
          return ref.get();
        },
        update(ref, patch) {
          pendingUpdates.push({ ref, patch });
        },
      };
      const result = await fn(transaction);
      for (const { ref, patch } of pendingUpdates) {
        const colMap = getColMap(ref.colName);
        const current = colMap.get(ref.id) || {};
        const next = { ...current };
        for (const [key, val] of Object.entries(patch)) {
          if (val && typeof val === 'object' && val.__increment) {
            next[key] = (Number(current[key]) || 0) + val.__increment;
          } else {
            next[key] = val;
          }
        }
        colMap.set(ref.id, next);
      }
      return result;
    },
    _dump: (colName, id) => getColMap(colName).get(id),
  };

  return firestore;
}

test('api/promo-usage validates method, payload, order existence, promo match, and increments idempotently', async () => {
  const firestore = createMockFirestore({
    orders: {
      'doc-1': { orderId: 'RPH-20261226-ABC123', promoCode: 'GREEN10' },
      'doc-2': { orderId: 'RPH-20261226-XYZ999', promoCode: 'OTHER20' },
    },
    promoCodes: {
      GREEN10: { code: 'GREEN10', usageCount: 4 },
    },
  });

  const handler = createPromoUsageHandler({
    firestore,
    incrementValue: () => ({ __increment: 1 }),
  });

  // Non-POST rejected
  const getRes = await handler({ method: 'GET' });
  assert.equal(getRes.status, 405);

  // Invalid payload rejected
  const badRes = await handler({ method: 'POST', body: { code: '', orderId: '' } });
  assert.equal(badRes.status, 400);

  // Missing order -> 404
  const missingOrderRes = await handler({
    method: 'POST',
    body: { code: 'GREEN10', orderId: 'does-not-exist' },
  });
  assert.equal(missingOrderRes.status, 404);

  // Mismatched promo code -> 400
  const mismatchRes = await handler({
    method: 'POST',
    body: { code: 'GREEN10', orderId: 'doc-2' },
  });
  assert.equal(mismatchRes.status, 400);
  assert.equal(firestore._dump('promoCodes', 'GREEN10').usageCount, 4);

  // Valid request by business orderId increments usageCount once and marks order
  const okRes = await handler({
    method: 'POST',
    body: { code: 'green10', orderId: 'RPH-20261226-ABC123' },
  });
  assert.equal(okRes.status, 200);
  assert.equal(okRes.body.ok, true);
  assert.equal(firestore._dump('promoCodes', 'GREEN10').usageCount, 5);
  assert.equal(firestore._dump('orders', 'doc-1').promoUsageRecorded, true);

  // Repeated request is idempotent (does not double-increment)
  const repeatRes = await handler({
    method: 'POST',
    body: { code: 'GREEN10', orderId: 'doc-1' },
  });
  assert.equal(repeatRes.status, 200);
  assert.equal(repeatRes.body.alreadyRecorded, true);
  assert.equal(firestore._dump('promoCodes', 'GREEN10').usageCount, 5);
});

test('promoService.js calls /api/promo-usage instead of direct client Firestore increment', async () => {
  const src = await readRepoFile('src/services/promoService.js');
  const start = src.indexOf('export async function incrementPromoUsage');
  const block = src.slice(start);

  assert.match(block, /fetch\('\/api\/promo-usage'/);
  assert.doesNotMatch(block, /updateDoc\(/);
});
