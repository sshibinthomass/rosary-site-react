import test from 'node:test';
import assert from 'node:assert/strict';
import { GA_MEASUREMENT_ID, toGaItem } from '../src/utils/analytics.js';

test('GA4 measurement ID is the rosary-plant-house property', () => {
  assert.equal(GA_MEASUREMENT_ID, 'G-62G5XG8G8V');
});

test('GA item mapping', () => {
  assert.deepEqual(
    toGaItem({ id: 84, name: 'Silver Squill', price: 69, category: 'Succulent' }, 2),
    { item_id: '84', item_name: 'Silver Squill', item_category: 'Succulent', price: 69, quantity: 2 },
  );
});

