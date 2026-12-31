import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  getStorefrontProductTitle,
  getVerifiedStoredItemName,
  normalizeCatalogName,
  normalizeCatalogProduct,
  normalizeStoredCartItem,
  normalizeStoredCartItems,
  resolveOrderItemNames,
  withStorefrontProductTitle,
} from '../src/utils/productPresentation.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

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

test('storefront product title uses approved public fallbacks and never leaks internal name', () => {
  assert.equal(getStorefrontProductTitle({ commonName: 'Red tip' }), 'Red tip');
  assert.equal(getStorefrontProductTitle({ name: 'Legacy plant' }), 'Plant');
  assert.equal(getStorefrontProductTitle({ internalName: 'secretworkername', title: '   ', commonName: '' }), 'Plant');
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
  assert.equal(normalized186.title, 'Tiger Tooth Aloe (Big)');
  assert.equal(getStorefrontProductTitle(normalized186), 'Tiger Tooth Aloe (Big) – (4"-5")');
});

test('verified-name overrides replace stale Firestore identity fields for 78, 134, 145, 296, 297, 48, 74, 105 while leaving plant 1 unchanged', () => {
  const cases = [
    {
      input: {
        id: '78',
        title: 'Aloe vera',
        commonName: 'Aloe vera black',
        name: 'Aloe vera black',
        category: 'Aloe',
        size: '(2"-3")',
      },
      expectedName: 'White-spotted Gasteria Type',
      expectedTitleWithSize: 'White-spotted Gasteria Type – (2"-3")',
      expectedCategory: 'Succulent',
    },
    {
      input: {
        id: '134',
        title: 'Sedum species',
        commonName: 'Sedum Stonecrop',
        name: 'Sedum Stonecrop',
        category: 'Sedum',
        size: '(2"-3")',
      },
      expectedName: 'Baby Tears Pilea',
      expectedTitleWithSize: 'Baby Tears Pilea – (2"-3")',
      expectedCategory: 'Creeper',
    },
    {
      input: {
        id: '145',
        title: 'Aloe castilloniae Liliputana',
        commonName: 'Aloe castilloniae Liliputana',
        name: 'Aloe castilloniae Liliputana',
        category: 'Aloe',
        size: '(2"-3")',
      },
      expectedName: 'Dwarf Gasteria',
      expectedTitleWithSize: 'Dwarf Gasteria – (2"-3")',
      expectedCategory: 'Succulent',
    },
    {
      input: {
        id: '296',
        title: 'Patterned Rosette Succulent',
        commonName: 'Patterned Rosette Succulent',
        name: 'Patterned Rosette Succulent',
        category: 'Echeveria',
        size: '(2"-3")',
      },
      expectedName: 'Pincushion Euphorbia',
      expectedTitleWithSize: 'Pincushion Euphorbia – (2"-3")',
      expectedCategory: 'Succulent',
    },
    {
      input: {
        id: '297',
        title: "Crassula ovata 'Gollum' group",
        commonName: 'Gollum Jade',
        name: 'Gollum Jade',
        category: 'Echeveria',
        size: '(2"-3")',
      },
      expectedName: 'Dancing Bones Cactus',
      expectedTitleWithSize: 'Dancing Bones Cactus – (2"-3")',
      expectedCategory: 'Cactus',
    },
    {
      input: {
        id: '48',
        title: 'Peperomia caperata',
        commonName: 'Pepromia Long leaf',
        name: 'Pepromia Long leaf',
        category: 'Peperomia',
        size: '(2"-3")',
      },
      expectedName: "Peperomia 'Rosso'",
      expectedTitleWithSize: 'Peperomia \'Rosso\' – (2"-3")',
      expectedCategory: 'Peperomia',
    },
    {
      input: {
        id: '74',
        title: 'Senecio barbertonicus',
        commonName: 'Pepromia long green',
        name: 'Lemon Bean Bush',
        category: 'Succulent',
        size: '(2"-3")',
      },
      expectedName: 'Happy Bean Peperomia',
      expectedTitleWithSize: 'Happy Bean Peperomia – (2"-3")',
      expectedCategory: 'Peperomia',
    },
    {
      input: {
        id: '105',
        title: 'Walking Iris',
        commonName: 'Walking Iris',
        name: 'Walking Iris',
        category: 'Others',
        size: '(2"-3")',
      },
      expectedName: 'Variegated Iris',
      expectedTitleWithSize: 'Variegated Iris – (2"-3")',
      expectedCategory: 'Others',
    },
  ];

  for (const { input, expectedName, expectedTitleWithSize, expectedCategory } of cases) {
    const normalized = normalizeCatalogProduct(input);
    assert.equal(normalized.title, expectedName, `title mismatch for #${input.id}`);
    assert.equal(normalized.commonName, expectedName, `commonName mismatch for #${input.id}`);
    assert.equal(normalized.name, expectedName, `name mismatch for #${input.id}`);
    assert.equal(normalized.category, expectedCategory, `category mismatch for #${input.id}`);
    assert.equal(getStorefrontProductTitle(input), expectedTitleWithSize, `storefront title mismatch for #${input.id}`);
  }

  const plant1 = normalizeCatalogProduct({
    id: '1',
    title: 'Sempervivum tectorum',
    commonName: 'Red tip',
    name: 'Red tip',
    category: 'Succulent',
    size: '(1.5"-2")',
  });
  assert.equal(plant1.title, 'Sempervivum tectorum');
  assert.equal(plant1.commonName, 'Red tip');
  assert.equal(plant1.name, 'Red tip');
  assert.equal(plant1.category, 'Succulent');
  assert.equal(getStorefrontProductTitle(plant1), 'Sempervivum tectorum – (1.5"-2")');
});

test('stored cart and wishlist normalization replaces old names for 78 and 297 while preserving size, price, quantity, id, image, and leaving plant 1 unchanged', () => {
  const storedItems = [
    {
      productId: '78',
      name: 'Aloe vera black – (2"-3")',
      category: 'Aloe',
      price: 89,
      quantity: 2,
      imageUrl: 'https://example.com/78.jpg',
    },
    {
      id: '78',
      productId: '78',
      title: 'Aloe vera',
      commonName: 'Aloe vera black',
      name: 'Aloe vera black',
      category: 'Aloe',
      price: 89,
      quantity: 1,
      imageUrl: 'https://example.com/78.jpg',
    },
    {
      productId: '297',
      name: 'Gollum Jade',
      size: '(2"-3")',
      category: 'Echeveria',
      price: 119,
      quantity: 3,
      imageUrl: 'https://example.com/297.jpg',
    },
    {
      productId: '1',
      name: 'Sempervivum tectorum – (1.5"-2")',
      category: 'Succulent',
      price: 79,
      quantity: 4,
      imageUrl: 'https://example.com/1.jpg',
    },
  ];
  const snapshotBefore = structuredClone(storedItems);

  const normalized = normalizeStoredCartItems(storedItems);

  // Source objects must never be mutated (read-only normalization).
  assert.deepEqual(storedItems, snapshotBefore);

  // Firestore-style stored cart item for 78 (no id or size field, size in name)
  assert.equal(normalized[0].name, 'White-spotted Gasteria Type – (2"-3")');
  assert.equal(normalized[0].category, 'Succulent');
  assert.equal(normalized[0].productId, '78');
  assert.equal(normalized[0].price, 89);
  assert.equal(normalized[0].quantity, 2);
  assert.equal(normalized[0].imageUrl, 'https://example.com/78.jpg');

  // Guest localStorage-style item for 78 without size
  assert.equal(normalized[1].name, 'White-spotted Gasteria Type');
  assert.equal(normalized[1].title, 'White-spotted Gasteria Type');
  assert.equal(normalized[1].commonName, 'White-spotted Gasteria Type');
  assert.equal(normalized[1].category, 'Succulent');
  assert.equal(normalized[1].id, '78');
  assert.equal(normalized[1].productId, '78');
  assert.equal(normalized[1].price, 89);
  assert.equal(normalized[1].quantity, 1);

  // Stored wishlist/cart item for 297 with explicit size
  assert.equal(normalized[2].name, 'Dancing Bones Cactus – (2"-3")');
  assert.equal(normalized[2].category, 'Cactus');
  assert.equal(normalized[2].productId, '297');
  assert.equal(normalized[2].price, 119);
  assert.equal(normalized[2].quantity, 3);
  assert.equal(normalized[2].imageUrl, 'https://example.com/297.jpg');

  // Plant 1 has no override and stays completely unchanged
  assert.deepEqual(normalized[3], snapshotBefore[3]);

  // Idempotent on already-normalized items
  assert.deepEqual(normalizeStoredCartItem(normalized[0]), normalized[0]);
  assert.deepEqual(normalizeStoredCartItem(normalized[2]), normalized[2]);

  // getStorefrontProductTitle and withStorefrontProductTitle preserve stored size via productId/name
  assert.equal(getStorefrontProductTitle(storedItems[0]), 'White-spotted Gasteria Type – (2"-3")');
  assert.equal(
    withStorefrontProductTitle({ id: '297', name: 'Gollum Jade – (2"-3")', price: 119 }).name,
    'Dancing Bones Cactus – (2"-3")'
  );
  assert.equal(getVerifiedStoredItemName(storedItems[0]), 'White-spotted Gasteria Type – (2"-3")');
  assert.equal(getVerifiedStoredItemName({ productId: '297', name: 'Gollum Jade' }), 'Dancing Bones Cactus');
  assert.equal(getVerifiedStoredItemName(storedItems[3]), 'Sempervivum tectorum – (1.5"-2")');
});

test('order item display resolver prefers verified override over Firestore product.title and stored item.name without mutating records', () => {
  const orderItem78 = {
    productId: '78',
    name: 'Aloe vera black',
    price: 89,
    quantity: 2,
  };
  const staleFirestore78 = {
    id: '78',
    title: 'Aloe vera',
    commonName: 'Aloe vera black',
  };
  assert.deepEqual(resolveOrderItemNames(orderItem78, staleFirestore78), {
    title: 'White-spotted Gasteria Type',
    commonName: 'White-spotted Gasteria Type',
  });
  assert.equal(orderItem78.name, 'Aloe vera black');
  assert.equal(orderItem78.price, 89);
  assert.equal(orderItem78.quantity, 2);

  // Historical order for 297 when product is missing/not loaded yet, preserving size suffix
  const orderItem297 = {
    productId: '297',
    name: 'Gollum Jade – (2"-3")',
    price: 119,
    quantity: 1,
  };
  assert.deepEqual(resolveOrderItemNames(orderItem297, null), {
    title: 'Dancing Bones Cactus – (2"-3")',
    commonName: 'Dancing Bones Cactus – (2"-3")',
  });

  // Plant 1 retains normal Firestore title/commonName and stored fallback behavior
  const orderItem1 = {
    productId: '1',
    name: 'Sempervivum tectorum – (1.5"-2")',
    price: 79,
    quantity: 1,
  };
  assert.deepEqual(
    resolveOrderItemNames(orderItem1, { id: '1', title: 'Sempervivum tectorum', commonName: 'Red tip' }),
    { title: 'Sempervivum tectorum', commonName: 'Red tip' }
  );
  assert.deepEqual(resolveOrderItemNames(orderItem1, null), {
    title: 'Sempervivum tectorum – (1.5"-2")',
    commonName: 'Sempervivum tectorum – (1.5"-2")',
  });
});

test('customer cart, wishlist, order, and account surfaces wire verified stored-item normalization', () => {
  const readSrc = (...parts) => fs.readFileSync(path.join(__dirname, '..', 'src', ...parts), 'utf8');

  const cartContextSrc = readSrc('context', 'CartContext.jsx');
  assert.match(cartContextSrc, /normalizeStoredCartItems\(JSON\.parse\(data\)\)/);
  assert.match(cartContextSrc, /normalizeStoredCartItems\(rawCloudCart\)/);
  assert.match(cartContextSrc, /normalizeStoredCartItems\(rawCloudWishlist\)/);
  assert.match(cartContextSrc, /setCart\(normalizeStoredCartItems\(cartData\)\)/);
  assert.match(cartContextSrc, /setWishlist\(normalizeStoredCartItems\(wishlistData\)\)/);

  const orderPageSrc = readSrc('pages', 'OrderPage.jsx');
  assert.match(orderPageSrc, /resolveOrderItemNames\(item,\s*product\)/);
  assert.match(orderPageSrc, /if \(!names\) return resolveOrderItemNames\(item\)\.title;/);
  assert.match(orderPageSrc, /alt=\{getItemName\(item\)\}/);

  const orderCardSrc = readSrc('components', 'OrderCard.jsx');
  assert.match(orderCardSrc, /alt=\{getVerifiedStoredItemName\(item\) \|\| 'Plant'\}/);

  const wishlistPageSrc = readSrc('pages', 'WishlistPage.jsx');
  assert.match(wishlistPageSrc, /product \? getStorefrontProductTitle\(product\) : getVerifiedStoredItemName\(item\)/);

  const accountPageSrc = readSrc('pages', 'AccountPage.jsx');
  assert.match(accountPageSrc, /name:\s*getVerifiedStoredItemName\(item\)/);

  const userOrdersPageSrc = readSrc('pages', 'UserOrdersPage.jsx');
  assert.match(userOrdersPageSrc, /name:\s*getVerifiedStoredItemName\(item\)/);
});

test('normalizeCatalogProduct preserves raw internalName while customer snapshots and cart normalization strip it', () => {
  const raw285 = {
    id: '285',
    name: '  pencil  ',
    title: 'Delosperma echinatum',
    commonName: 'pencil',
    category: 'Cactus',
  };
  const normalized285 = normalizeCatalogProduct(raw285);
  assert.equal(normalized285.internalName, 'pencil');
  assert.equal(normalized285.title, 'Pickle Plant');
  assert.equal(normalized285.commonName, 'Pickle Plant');
  assert.equal(normalized285.name, 'Pickle Plant');
  assert.equal(normalized285.category, 'Succulent');
  assert.equal(raw285.internalName, undefined);

  // Preserves already-present internalName on re-normalization
  assert.equal(normalizeCatalogProduct(normalized285).internalName, 'pencil');

  const rawNonOverride = {
    id: '999',
    name: '  secretWorkerName  ',
    title: 'Ficus lyrata',
    commonName: 'Fiddle Leaf Fig',
    category: 'Indoor',
  };
  const normalizedNonOverride = normalizeCatalogProduct(rawNonOverride);
  assert.equal(normalizedNonOverride.internalName, 'secretWorkerName');
  assert.equal(normalizedNonOverride.title, 'Ficus lyrata');
  assert.equal(normalizedNonOverride.commonName, 'Fiddle Leaf Fig');
  assert.equal(normalizedNonOverride.name, 'Secretworkername');

  // withStorefrontProductTitle never carries internalName
  const snap285 = withStorefrontProductTitle(normalized285);
  assert.equal('internalName' in snap285, false);
  assert.equal(snap285.name, 'Pickle Plant');
  const snapNonOverride = withStorefrontProductTitle(normalizedNonOverride);
  assert.equal('internalName' in snapNonOverride, false);
  assert.equal(snapNonOverride.name, 'Ficus lyrata');

  // normalizeStoredCartItem strips internalName from both override and non-override items without mutating source
  const storedOverride = { productId: '285', name: 'Pickle Plant', internalName: 'pencil', price: 99, quantity: 1 };
  const cleanedOverride = normalizeStoredCartItem(storedOverride);
  assert.equal('internalName' in cleanedOverride, false);
  assert.equal(storedOverride.internalName, 'pencil');

  const storedNonOverride = { productId: '999', name: 'Fiddle Leaf Fig', internalName: 'secretWorkerName', price: 199, quantity: 1 };
  const cleanedNonOverride = normalizeStoredCartItem(storedNonOverride);
  assert.equal('internalName' in cleanedNonOverride, false);
  assert.equal(storedNonOverride.internalName, 'secretWorkerName');

  // resolveOrderItemNames drops internal product.name while keeping stored item.name
  assert.deepEqual(
    resolveOrderItemNames(
      { productId: '999', name: 'Fiddle Leaf Fig' },
      { id: '999', name: 'secretWorkerName', title: '', commonName: '' }
    ),
    { title: 'Fiddle Leaf Fig', commonName: 'Fiddle Leaf Fig' }
  );
  assert.deepEqual(
    resolveOrderItemNames(
      { productId: '999' },
      { id: '999', name: 'secretWorkerName', title: '', commonName: '' }
    ),
    { title: '', commonName: '' }
  );
});
