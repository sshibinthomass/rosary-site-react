import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getStorefrontProductTitle,
  normalizeCatalogName,
  normalizeCatalogProduct,
  withStorefrontProductTitle,
} from '../src/utils/productPresentation.js';

test('storefront product title prefers title and appends the offered size', () => {
  assert.equal(getStorefrontProductTitle({
    title: 'Sempervivum tectorum',
    commonName: 'Red tip',
    name: 'Red tip',
    size: '(1.5"-2")',
  }), 'Sempervivum tectorum – (1.5"-2")');
});

test('storefront product title does not append a size already in the title', () => {
  assert.equal(getStorefrontProductTitle({
    title: 'Haworthia cooperi Large Cluster',
    commonName: 'Stone',
    size: 'Large Cluster',
  }), 'Haworthia cooperi Large Cluster');
});

test('storefront product title uses approved legacy fallbacks', () => {
  assert.equal(getStorefrontProductTitle({ commonName: 'Red tip' }), 'Red tip');
  assert.equal(getStorefrontProductTitle({ name: 'Legacy plant' }), 'Legacy plant');
  assert.equal(getStorefrontProductTitle({}), 'Plant');
  assert.equal(getStorefrontProductTitle(null), 'Plant');
});

test('storefront product title ignores blank identity fields and normalizes whitespace', () => {
  assert.equal(getStorefrontProductTitle({
    title: '   ',
    commonName: '  Yellow   Flower ',
    name: 'Legacy',
    size: '  Small  ',
  }), 'Yellow Flower – Small');
});

test('storefront product snapshots replace a legacy name without mutating the source product', () => {
  const product = {
    id: '1',
    title: 'Sempervivum tectorum',
    commonName: 'Red tip',
    name: 'Red tip',
    size: 'Small',
  };

  const snapshot = withStorefrontProductTitle(product);

  assert.deepEqual(snapshot, {
    ...product,
    name: 'Sempervivum tectorum – Small',
  });
  assert.equal(product.name, 'Red tip');
});

test('catalog name normalizer fixes known nursery spelling typos', () => {
  assert.equal(normalizeCatalogName('Pepromia Long leaf'), 'Peperomia Long leaf');
  assert.equal(normalizeCatalogName('Draft Umbrella'), 'Dwarf Umbrella');
  assert.equal(normalizeCatalogName('Snake Draft Verigated'), 'Snake Dwarf Variegated');
  assert.equal(normalizeCatalogName('Portulaka variegated'), 'Portulaca variegated');
  assert.equal(normalizeCatalogName('doller'), 'Dollar');
  assert.equal(normalizeCatalogName('Chlorophytm'), 'Chlorophytum');
  assert.equal(normalizeCatalogName('Opentia yellow twist'), 'Opuntia yellow twist');
});

test('catalog name normalizer title-cases lowercase-starting plant names cleanly', () => {
  assert.equal(normalizeCatalogName('arrowhead'), 'Arrowhead');
  assert.equal(normalizeCatalogName('camp fire'), 'Camp Fire');
  assert.equal(normalizeCatalogName('jade big leaf'), 'Jade Big Leaf');
  assert.equal(normalizeCatalogName('aloe vera normal'), 'Aloe Vera');
  assert.equal(normalizeCatalogName('lilyturf'), 'Lilyturf');
  assert.equal(normalizeCatalogName('string of hearts'), 'String of Hearts');
  assert.equal(normalizeCatalogName("medusa's head"), "Medusa's Head");
  assert.equal(normalizeCatalogName('thick-leaved sedum'), 'Thick-Leaved Sedum');
});

test('curated identity overrides keep #6 as Lakshmi Kamal and #186 as Tiger Tooth Aloe', () => {
  assert.equal(
    getStorefrontProductTitle({
      id: '6',
      title: 'Sempervivum tectorum',
      commonName: 'Lakshmi Kamal',
      size: '(2"-3")',
    }),
    'Lakshmi Kamal – (2"-3")'
  );

  const normalized186 = normalizeCatalogProduct({
    id: '186',
    title: '(Big) Aloe juvenna',
    commonName: 'Tiger Tooth Aloe (Big)',
    size: '(4"-5")',
  });
  assert.equal(normalized186.title, 'Tiger Tooth Aloe');
  assert.equal(getStorefrontProductTitle(normalized186), 'Tiger Tooth Aloe – (4"-5")');
});
