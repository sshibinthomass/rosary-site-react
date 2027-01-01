import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import plantViews from '../src/data/plantViews.json' with { type: 'json' };
import { SALE_PLANT_IMAGE_VERSION } from '../src/utils/imageCompressor.js';
import { getProductGalleryImages } from '../src/utils/productViews.js';

const rootDir = path.resolve('.');
const VIEW_LABELS = { best: 'Best', front: 'Front', top: 'Top' };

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

test('every extra view file on disk is registered in plantViews.json', () => {
  const viewsDir = path.join(rootDir, 'public/sale_plants/views');
  const files = fs.readdirSync(viewsDir).filter((name) => name.endsWith('.jpg'));
  assert.ok(files.length > 0, 'expected view files in public/sale_plants/views');

  for (const file of files) {
    const match = file.match(/^(\d+)-(best|front|top)\.jpg$/);
    assert.ok(match, `unexpected view filename ${file}`);
    const [, id, view] = match;
    const entry = plantViews[id];
    assert.ok(entry, `view file ${file} is missing plant "${id}" in src/data/plantViews.json`);
    assert.ok(
      entry.extras.includes(view),
      `view file ${file} is not listed in extras for plant "${id}" in src/data/plantViews.json`
    );
  }
});

test('getProductGalleryImages expands every local primary plant in plantViews.json with available views in order', () => {
  const versionSuffix = `?v=${SALE_PLANT_IMAGE_VERSION}`;

  for (const [id, entry] of Object.entries(plantViews)) {
    const expected = [
      { src: `/sale_plants/${id}.jpg${versionSuffix}`, label: VIEW_LABELS[entry.primary] },
      ...entry.extras.map((view) => ({
        src: `/sale_plants/views/${id}-${view}.jpg${versionSuffix}`,
        label: VIEW_LABELS[view],
      })),
    ];

    assert.deepEqual(
      getProductGalleryImages({ id, imageUrl: `/sale_plants/${id}.jpg` }),
      expected,
      `gallery mismatch for plant ${id}`
    );
  }

  assert.deepEqual(
    getProductGalleryImages({ id: '1', imageUrl: 'public/sale_plants/1.jpg' }),
    [
      { src: `/sale_plants/1.jpg${versionSuffix}`, label: 'Best' },
      { src: `/sale_plants/views/1-front.jpg${versionSuffix}`, label: 'Front' },
      { src: `/sale_plants/views/1-top.jpg${versionSuffix}`, label: 'Top' },
    ]
  );

  assert.deepEqual(
    getProductGalleryImages({ id: '84', imageUrl: 'https://rosaryplanthouse.com/sale_plants/84.jpg' }),
    [
      { src: `https://rosaryplanthouse.com/sale_plants/84.jpg${versionSuffix}`, label: 'Best' },
      { src: `/sale_plants/views/84-front.jpg${versionSuffix}`, label: 'Front' },
      { src: `/sale_plants/views/84-top.jpg${versionSuffix}`, label: 'Top' },
    ]
  );
});

test('getProductGalleryImages does not append extra views to plants without extras or custom Firebase galleries', () => {
  const oldOnly = getProductGalleryImages({ id: '9999', imageUrl: '/sale_plants/9999.jpg' });
  assert.deepEqual(oldOnly, [{ src: `/sale_plants/9999.jpg?v=${SALE_PLANT_IMAGE_VERSION}`, label: null }]);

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
