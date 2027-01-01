import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import plantViews from '../src/data/plantViews.json' with { type: 'json' };
import { getProductGalleryImages } from '../src/utils/productViews.js';

const rootDir = path.resolve('.');

test('every manifest entry points to existing compressed extra view files', () => {
  const ids = Object.keys(plantViews);
  assert.ok(ids.length >= 250, 'expected plantViews manifest to cover multi-view plants');

  for (const id of ids) {
    const entry = plantViews[id];
    assert.ok(['best', 'front', 'top'].includes(entry.primary), `invalid primary for ${id}`);
    assert.ok(Array.isArray(entry.extras) && entry.extras.length > 0, `empty extras for ${id}`);
    assert.equal(entry.extras.includes(entry.primary), false, `primary duplicated in extras for ${id}`);
    assert.equal(fs.existsSync(path.join(rootDir, `public/sale_plants/${id}.jpg`)), true, `missing primary for ${id}`);

    for (const view of entry.extras) {
      const viewPath = path.join(rootDir, `public/sale_plants/views/${id}-${view}.jpg`);
      assert.equal(fs.existsSync(viewPath), true, `missing view file ${viewPath}`);
      assert.ok(fs.statSync(viewPath).size > 0, `empty view file ${viewPath}`);
    }
  }
});

test('getProductGalleryImages expands local primary plants with available views in order', () => {
  const full = getProductGalleryImages({ id: '1', imageUrl: 'public/sale_plants/1.jpg' });
  assert.deepEqual(full, [
    { src: '/sale_plants/1.jpg?v=20270101c', label: 'Best' },
    { src: '/sale_plants/views/1-front.jpg?v=20270101c', label: 'Front' },
    { src: '/sale_plants/views/1-top.jpg?v=20270101c', label: 'Top' },
  ]);

  const frontTop = getProductGalleryImages({ id: '44', imageUrl: '/sale_plants/44.jpg' });
  assert.deepEqual(frontTop, [
    { src: '/sale_plants/44.jpg?v=20270101c', label: 'Front' },
    { src: '/sale_plants/views/44-top.jpg?v=20270101c', label: 'Top' },
  ]);

  for (const id of ['81', '83', '84', '92', '137', '150', '152', '153', '154', '183', '190', '198', '218', '264', '268', '269']) {
    const gallery = getProductGalleryImages({ id, imageUrl: `/sale_plants/${id}.jpg` });
    assert.deepEqual(gallery, [
      { src: `/sale_plants/${id}.jpg?v=20270101c`, label: 'Best' },
      { src: `/sale_plants/views/${id}-front.jpg?v=20270101c`, label: 'Front' },
      { src: `/sale_plants/views/${id}-top.jpg?v=20270101c`, label: 'Top' },
    ]);
  }
});

test('getProductGalleryImages does not append extra views to plants without extras or custom Firebase galleries', () => {
  const oldOnly = getProductGalleryImages({ id: '25', imageUrl: '/sale_plants/25.jpg' });
  assert.deepEqual(oldOnly, [{ src: '/sale_plants/25.jpg?v=20270101c', label: null }]);

  const customSingle = getProductGalleryImages({ id: '1', imageUrl: 'https://example.com/custom.jpg' });
  assert.deepEqual(customSingle, [{ src: 'https://example.com/custom.jpg', label: null }]);

  const customMulti = getProductGalleryImages({
    id: '1',
    imageUrls: ['https://example.com/a.jpg', 'https://example.com/b.jpg'],
  });
  assert.deepEqual(customMulti, [
    { src: 'https://example.com/a.jpg', label: 'Photo 1' },
    { src: 'https://example.com/b.jpg', label: 'Photo 2' },
  ]);
});
