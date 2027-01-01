import assert from 'node:assert/strict';
import test from 'node:test';

import {
  SALE_PLANT_IMAGE_VERSION,
  resolveImageUrl,
} from '../src/utils/imageCompressor.js';

test('resolveImageUrl versions local sale plant images for immutable caching', () => {
  assert.equal(
    resolveImageUrl('/sale_plants/1.jpg'),
    `/sale_plants/1.jpg?v=${SALE_PLANT_IMAGE_VERSION}`,
  );
  assert.equal(
    resolveImageUrl('public/sale_plants/views/1-front.jpg'),
    `/sale_plants/views/1-front.jpg?v=${SALE_PLANT_IMAGE_VERSION}`,
  );
  assert.equal(
    resolveImageUrl('https://rosaryplanthouse.com/sale_plants/1.jpg'),
    `https://rosaryplanthouse.com/sale_plants/1.jpg?v=${SALE_PLANT_IMAGE_VERSION}`,
  );
});

test('resolveImageUrl leaves other images and already-versioned URLs alone', () => {
  assert.equal(resolveImageUrl('https://example.com/custom.jpg'), 'https://example.com/custom.jpg');
  assert.equal(resolveImageUrl('/placeholder-plant.jpg'), '/placeholder-plant.jpg');
  assert.equal(resolveImageUrl('/sale_plants/1.jpg?v=old'), '/sale_plants/1.jpg?v=old');
  assert.equal(resolveImageUrl(''), '');
});
