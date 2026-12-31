import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

import {
  UNVERIFIED_IDENTITY_PRODUCT_IDS,
  getProductRobots,
  getSeoReviewSeed,
  getSeoStatus,
  isIdentityVerified,
  isSeoIndexable,
} from '../src/utils/seoPolicy.js';

const VERIFICATION_CSV_PATH = '/home/hatch/workspace/goals/rosary-plant-by-plant-verification/files/plant-verification.csv';

function parseCsvRows(csvText) {
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i += 1) {
    const ch = csvText[i];
    if (inQuotes) {
      if (ch === '"' && csvText[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (ch !== '\r') {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  const [header, ...dataRows] = rows;
  return dataRows
    .filter((cols) => cols.length > 1 || cols[0] !== '')
    .map((cols) => Object.fromEntries(header.map((name, idx) => [name, cols[idx] ?? ''])));
}

const dataFiles = [
  'src/data/products.json',
  'scripts/products.json',
  'public/product-seo-index.json',
];

test('isSeoIndexable requires availability, verified identity, and published SEO status', () => {
  assert.equal(isSeoIndexable({
    id: '1',
    available: true,
    seoStatus: 'published',
    identityVerified: true,
  }), true);

  assert.equal(isSeoIndexable({
    id: '1',
    available: true,
    seoStatus: 'needs_review',
    identityVerified: true,
  }), false);

  assert.equal(isSeoIndexable({
    id: '1',
    available: true,
    seoStatus: 'published',
    identityVerified: false,
  }), false);

  assert.equal(isSeoIndexable({
    id: '1',
    available: false,
    seoStatus: 'published',
    identityVerified: true,
  }), false);
});

test('getSeoStatus defaults future rows without explicit status to needs_review', () => {
  assert.equal(getSeoStatus({ id: 'new-row' }), 'needs_review');
  assert.equal(getSeoStatus({ id: '1', seoStatus: 'approved' }), 'approved');
  assert.equal(getSeoStatus({ id: '1', seo: { status: 'published' } }), 'published');
  assert.equal(getSeoStatus({ id: '1', seoStatus: 'bad-value' }), 'needs_review');
});

test('isIdentityVerified accepts only explicit verification', () => {
  assert.equal(isIdentityVerified({ identityVerified: true }), true);
  assert.equal(isIdentityVerified({ identityVerified: false }), false);
  assert.equal(isIdentityVerified({ identity: { verified: true } }), true);
  assert.equal(isIdentityVerified({ identity: { verified: false } }), false);
  assert.equal(isIdentityVerified({ id: '1' }), false);
});

test('getProductRobots indexes approved pages and keeps review pages discoverable', () => {
  assert.equal(getProductRobots({
    id: '1',
    available: true,
    seoStatus: 'approved',
    identityVerified: true,
  }), 'index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1');

  assert.equal(getProductRobots({
    id: '2',
    available: true,
    seoStatus: 'needs_review',
    identityVerified: false,
  }), 'noindex,follow');
});

test('getSeoReviewSeed starts future products in human review', () => {
  assert.deepEqual(getSeoReviewSeed(), {
    seoStatus: 'needs_review',
    identityVerified: false,
    seoReviewReason: 'Plant has not been reviewed for SEO publishing.',
  });
});

test('local SEO product rows are published; only gated identities may be unverified', () => {
  for (const filePath of dataFiles) {
    const products = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const unverified = products
      .filter((product) => product.seoStatus !== 'published'
        || (product.identityVerified !== true && !UNVERIFIED_IDENTITY_PRODUCT_IDS.has(String(product.id))))
      .map((product) => product.id);

    assert.deepEqual(unverified, [], `${filePath} has unverified non-gated products`);
  }
});

test('isIdentityVerified and isSeoIndexable gate incorrect and uncertain plants despite stored flag', () => {
  // Sample incorrect verdict (id 32)
  assert.equal(isIdentityVerified({ id: '32', identityVerified: true }), false);
  assert.equal(isIdentityVerified({ id: 32, identity: { verified: true } }), false);
  assert.equal(isSeoIndexable({ id: '32', available: true, seoStatus: 'published', identityVerified: true }), false);
  assert.equal(getProductRobots({ id: '32', available: true, seoStatus: 'published', identityVerified: true }), 'noindex,follow');

  // Sample uncertain verdict (id 4)
  assert.equal(isIdentityVerified({ id: '4', identityVerified: true }), false);
  assert.equal(isIdentityVerified({ id: 4, identity: { verified: true } }), false);
  assert.equal(isSeoIndexable({ id: '4', available: true, seoStatus: 'published', identityVerified: true }), false);
  assert.equal(getProductRobots({ id: '4', available: true, seoStatus: 'published', identityVerified: true }), 'noindex,follow');

  // Sample correct verdict (id 1) and likely_correct verdict (id 2) remain indexable
  assert.equal(isIdentityVerified({ id: '1', identityVerified: true }), true);
  assert.equal(isSeoIndexable({ id: '1', available: true, seoStatus: 'published', identityVerified: true }), true);
  assert.equal(
    getProductRobots({ id: '1', available: true, seoStatus: 'published', identityVerified: true }),
    'index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1'
  );
  assert.equal(isIdentityVerified({ id: '2', identityVerified: true }), true);
  assert.equal(isSeoIndexable({ id: '2', available: true, seoStatus: 'published', identityVerified: true }), true);
});

test('gated identity IDs cover 110 catalogue plants matching the verification CSV', () => {
  const catalogue = JSON.parse(fs.readFileSync('src/data/products.json', 'utf8'));
  const gatedCatalogueIds = catalogue
    .filter((product) => !isIdentityVerified(product))
    .map((product) => String(product.id).trim());

  assert.equal(UNVERIFIED_IDENTITY_PRODUCT_IDS.size, 110);
  assert.equal(gatedCatalogueIds.length, 110);
  assert.deepEqual(new Set(gatedCatalogueIds), UNVERIFIED_IDENTITY_PRODUCT_IDS);

  if (fs.existsSync(VERIFICATION_CSV_PATH)) {
    const csvRows = parseCsvRows(fs.readFileSync(VERIFICATION_CSV_PATH, 'utf8'));
    const csvGatedIds = new Set(
      csvRows
        .filter((row) => ['incorrect', 'uncertain'].includes(String(row.identity_verdict || '').trim()))
        .map((row) => String(row.plant_id || '').trim())
    );
    assert.equal(csvGatedIds.size, 133);
    // Step-2 fixed plants are removed from gating, so UNVERIFIED is a subset of the CSV gated set.
    for (const id of UNVERIFIED_IDENTITY_PRODUCT_IDS) {
      assert.ok(csvGatedIds.has(id), `Gated ID ${id} is missing from csvGatedIds`);
    }
  }
});
