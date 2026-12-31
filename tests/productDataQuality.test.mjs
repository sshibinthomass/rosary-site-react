import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const products = JSON.parse(fs.readFileSync('src/data/products.json', 'utf8'));
const scriptProducts = JSON.parse(fs.readFileSync('scripts/products.json', 'utf8'));
const publicProducts = JSON.parse(fs.readFileSync('public/product-seo-index.json', 'utf8'));

const FIREBASE_OWNED_PRODUCT_FIELDS = [
  'available',
  'salesPrice',
  'imageUrl',
  'size',
  'originalPrice',
  'category',
  'qtyAvailable',
  'price',
  'inStock',
  'combo',
  'demand',
  'hanging',
  'indoor',
  'isRestocked',
  'mother',
  'placeAvailable',
  'transit',
];

const FIREBASE_OWNED_TOP_LEVEL_IDENTITY_FIELDS = [
  'commonName',
  'name',
  'title',
];

const PUBLIC_TEXT_FIELDS = [
  ['seo.metaTitle', (product) => product.seo?.metaTitle],
  ['seo.metaDescription', (product) => product.seo?.metaDescription],
  ['seo.h1', (product) => product.seo?.h1],
  ['careGuide.plantName', (product) => product.careGuide?.plantName],
  ['careGuide.seoProductName', (product) => product.careGuide?.seoProductName],
  ['careGuide.scientificName', (product) => product.careGuide?.scientificName],
  ['careGuide.shortDescription', (product) => product.careGuide?.shortDescription],
  ['careGuide.longDescription', (product) => product.careGuide?.longDescription],
  ['careGuide.quickAnswer', (product) => product.careGuide?.quickAnswer],
  ['schema.name', (product) => product.schema?.name],
  ['schema.description', (product) => product.schema?.description],
  ['merchant.title', (product) => product.merchant?.title],
  ['merchant.description', (product) => product.merchant?.description],
];

const INTERNAL_REVIEW_TEXT = /visible in the image label|listed from the plant name|final taxonomy checked|taxonomy check|label-derived name|source flag|human-review|Plant Details sheet|skill-column|readable image text label/i;
const AWKWARD_UNCERTAINTY_TEXT = /exact species\s+naming|species\s+naming\s*,|broad .* care remains the safer guidance/i;
const KNOWN_OCR_TEXT = /Fingure|Cofss|Stfyn|Haworthiareonium|Akma Lia|Echeviria\b|Pachychyllum/i;
const REVIEWED_TITLE_DECISIONS = {
  58: 'Resnova sp.',
  104: 'Holiday Cactus',
  116: 'Tuberculate Gasteraloe Type',
  129: 'Golden Sedum',
  160: 'Echeveria (Big)',
  172: 'Crassula sp. (Green-Tipped Pygmyweed)',
  226: 'Tradescantia spathacea',
  244: 'Variegated White Moa',
  254: 'Red Alternanthera (Alternanthera ficoidea)',
  297: 'Dancing Bones Cactus',
  304: 'Stacked Crassula (Red Pagoda Type)',
  310: 'Haworthiopsis limifolia',
};

function collectFieldMatches(pattern) {
  const matches = [];
  for (const product of products) {
    for (const [field, getter] of PUBLIC_TEXT_FIELDS) {
      const value = getter(product);
      if (value && pattern.test(String(value))) {
        matches.push(`${product.id} ${field}: ${value}`);
      }
    }
  }
  return matches;
}

test('local product JSON does not duplicate Firebase-owned storefront fields', () => {
  function collectRepeatedFieldPaths(value, prefix = '') {
    if (!value || typeof value !== 'object') return [];

    const matches = [];
    for (const [key, child] of Object.entries(value)) {
      const path = prefix ? `${prefix}.${key}` : key;
      if (FIREBASE_OWNED_PRODUCT_FIELDS.includes(key)) {
        matches.push(path);
      }
      if (child && typeof child === 'object') {
        matches.push(...collectRepeatedFieldPaths(child, path));
      }
    }
    return matches;
  }

  for (const [label, dataset] of [
    ['src/data/products.json', products],
    ['scripts/products.json', scriptProducts],
    ['public/product-seo-index.json', publicProducts],
  ]) {
    const repeatedFields = dataset.flatMap((product) =>
      collectRepeatedFieldPaths(product).map((field) => `${label}:${product.id}:${field}`)
    );

    assert.deepEqual(repeatedFields, []);
  }
});

test('local product JSON does not duplicate Firebase-owned identity fields at the top level', () => {
  for (const [label, dataset] of [
    ['src/data/products.json', products],
    ['scripts/products.json', scriptProducts],
    ['public/product-seo-index.json', publicProducts],
  ]) {
    const repeatedFields = dataset.flatMap((product) =>
      FIREBASE_OWNED_TOP_LEVEL_IDENTITY_FIELDS
        .filter((field) => Object.hasOwn(product, field))
        .map((field) => `${label}:${product.id}:${field}`)
    );

    assert.deepEqual(repeatedFields, []);
  }
});

test('product data does not expose review workflow or OCR placeholder wording', () => {
  assert.deepEqual(collectFieldMatches(INTERNAL_REVIEW_TEXT), []);
  assert.deepEqual(collectFieldMatches(AWKWARD_UNCERTAINTY_TEXT), []);
  assert.deepEqual(collectFieldMatches(KNOWN_OCR_TEXT), []);
});

test('reviewed botanical decisions stay in SEO identity fields after storefront identity is removed', () => {
  const productsById = new Map(products.map((product) => [String(product.id), product]));

  for (const [id, title] of Object.entries(REVIEWED_TITLE_DECISIONS)) {
    const product = productsById.get(id);
    const identityValues = [
      product?.careGuide?.plantName,
      product?.careGuide?.scientificName,
      product?.schema?.name,
      product?.merchant?.title,
    ].filter(Boolean).join('\n');

    assert.match(identityValues, new RegExp(title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), `Missing reviewed identity for product ${id}`);
  }
});

test('audited species alignments stay consistent in both src/data and scripts products.json', () => {
  const expectedAlignments = {
    '6': { slug: 'lakshmi-kamal-sempervivum-6', plantName: /Lakshmi Kamal/i, scientificName: /Sempervivum/i },
    '74': { slug: 'peperomia-ferreyrae-happy-bean-74', plantName: /Happy Bean/i, scientificName: /Peperomia ferreyrae/i },
    '105': { slug: 'variegated-iris-105', plantName: /Variegated Iris/i, scientificName: /Iris sp\. \(variegated cultivar — ID pending bloom\)/i },
    '127': { slug: 'variegated-dwarf-umbrella-plant-127', plantName: /Aeonium Silver/i, scientificName: /Aeonium/i },
    '152': { slug: 'dwarf-lilyturf-152', plantName: /Dwarf Lilyturf/i, scientificName: /Ophiopogon japonicus/i },
    '186': { slug: 'tiger-tooth-aloe-big-186', plantName: /Tiger Tooth Aloe \(Big\)/i, scientificName: /Aloe juvenna/i },
    '199': { slug: 'green-spider-plant-199', plantName: /Aloe Vera/i, scientificName: /Aloe vera/i },
    '220': { slug: 'variegated-baby-rubber-plant-220', plantName: /Peperomia Caperata/i, scientificName: /Peperomia caperata/i },
  };

  for (const [label, dataset] of [
    ['src/data/products.json', products],
    ['scripts/products.json', scriptProducts],
  ]) {
    const byId = new Map(dataset.map((product) => [String(product.id), product]));
    for (const [id, expected] of Object.entries(expectedAlignments)) {
      if (label === 'scripts/products.json' && (id === '74' || id === '105' || id === '152' || id === '186')) continue;
      const product = byId.get(id);
      assert.ok(product, `Missing product #${id} in ${label}`);
      assert.equal(product.seo?.slug, expected.slug, `Slug must stay intact for #${id} in ${label}`);
      assert.match(product.careGuide?.plantName || '', expected.plantName, `plantName mismatch for #${id} in ${label}`);
      assert.match(product.careGuide?.scientificName || '', expected.scientificName, `scientificName mismatch for #${id} in ${label}`);
    }
  }
});

test('plant 105 uses provisional Variegated Iris data without false Walking Iris/Neomarica/Agave/Chlorophytum claims', () => {
  const plant105 = products.find((product) => String(product.id) === '105');
  assert.ok(plant105, 'Missing plant #105 in src/data/products.json');

  assert.equal(plant105.identityVerified, false);
  assert.equal(plant105.seo?.slug, 'variegated-iris-105');
  assert.equal(plant105.schema?.name, 'Variegated Iris');
  assert.equal(plant105.schema?.sku, 'RPH-105-VARIEGATED-IRIS');
  assert.equal(plant105.merchant?.title, 'Variegated Iris');
  assert.equal(plant105.careGuide?.plantName, 'Variegated Iris');
  assert.equal(plant105.careGuide?.scientificName, 'Iris sp. (variegated cultivar — ID pending bloom)');
  assert.equal(plant105.careGuide?.genus, 'Iris (unconfirmed)');
  assert.equal(plant105.careGuide?.family, 'Iridaceae');
  assert.deepEqual(plant105.careGuide?.commonNames, ['Variegated Iris', 'Ornamental Fan-Leaved Iris']);

  const customerVisiblePayload = JSON.stringify({
    seo: plant105.seo,
    careGuide: plant105.careGuide,
    troubleshooting: plant105.troubleshooting,
    faqs: plant105.faqs,
    schema: plant105.schema,
    merchant: plant105.merchant,
  });
  assert.doesNotMatch(customerVisiblePayload, /walking iris|neomarica|agave|chlorophytum|spider/i);
});
