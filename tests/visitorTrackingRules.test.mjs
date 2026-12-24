import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const rulesUrl = new URL('../firestore.rules', import.meta.url);
const indexesUrl = new URL('../firestore.indexes.json', import.meta.url);

test('restricts visitorDailyTraffic and visitorSessions reads to admins and forbids deletes', async () => {
  const source = await readFile(rulesUrl, 'utf8');

  assert.match(source, /match\s+\/visitorDailyTraffic\/\{dateKey\}\s*\{/);
  assert.match(source, /match\s+\/visitorSessions\/\{sessionId\}\s*\{/);
  assert.match(source, /collection\s*!=\s*['"]visitorSessions['"]/);
  assert.match(source, /collection\s*!=\s*['"]visitorDailyTraffic['"]/);

  const dailyStart = source.indexOf('match /visitorDailyTraffic/{dateKey}');
  const dailyBlock = source.slice(dailyStart, source.indexOf('match /visitorSessions/{sessionId}'));
  assert.match(dailyBlock, /allow\s+get,\s*list:\s*if\s+isAdmin\(\)\s*;/);
  assert.match(dailyBlock, /allow\s+create,\s*update,\s*delete:\s*if\s+false\s*;/);

  const sessionStart = source.indexOf('match /visitorSessions/{sessionId}');
  const sessionBlock = source.slice(sessionStart, source.indexOf('match /{collection}/{document=**}'));
  assert.match(sessionBlock, /allow\s+get,\s*list:\s*if\s+isAdmin\(\)\s*;/);
  assert.match(sessionBlock, /allow\s+create:\s*if\s+isValidVisitorSessionClientCreate\(\)\s*;/);
  assert.match(sessionBlock, /allow\s+update:\s*if\s+isValidVisitorSessionClientUpdate\(\)\s*;/);
  assert.match(sessionBlock, /allow\s+delete:\s*if\s+false\s*;/);
});

test('enables Firestore TTL on visitorSessions.expiresAt alongside checkoutAttempts', async () => {
  const indexes = JSON.parse(await readFile(indexesUrl, 'utf8'));
  const ttlCollections = indexes.fieldOverrides
    .filter((entry) => entry.fieldPath === 'expiresAt' && entry.ttl === true)
    .map((entry) => entry.collectionGroup);

  assert.deepEqual(ttlCollections, ['checkoutAttempts', 'visitorSessions']);
});
