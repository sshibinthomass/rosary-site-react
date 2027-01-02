import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  filterProductsForShopSearch,
  getShopSearchMatchScore,
} from '../src/utils/shopSearch.js';
import { buildWhatsAppCheckoutMessage } from '../src/utils/whatsappCheckoutMessage.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const read = (...segments) => fs.readFileSync(path.join(root, ...segments), 'utf8');

test('checkout pushes history state for delivery step and syncs on Back/Forward with title update', () => {
  const cartPage = read('src', 'pages', 'CartPage.jsx');

  assert.match(cartPage, /checkoutStep:\s*'details'/);
  assert.match(cartPage, /handleContinueToCheckout/);
  assert.match(cartPage, /handleBackToCart/);
  assert.match(cartPage, /location\.state\?\.checkoutStep === 'details'/);
  assert.match(cartPage, /title=\{showCheckout \? 'Delivery Details' : 'Your Cart'\}/);
});

test('shop quick filters stack via URL ?filters= param with removable chips and Clear all', () => {
  const shopPage = read('src', 'pages', 'ShopPage.jsx');
  const storefront = read('src', 'components', 'storefront.jsx');

  assert.match(shopPage, /searchParams\.get\('filters'\)/);
  assert.match(shopPage, /nextParams\.set\('filters',\s*serialized\)/);
  assert.match(shopPage, /aria-label="Applied filters"/);
  assert.match(shopPage, /Remove \$\{filter\.label\} filter/);
  assert.match(shopPage, />\s*Clear all\s*</);
  assert.match(storefront, /const isMulti = Array\.isArray\(values\)/);

  // Sort logic and URL params must remain untouched.
  assert.doesNotMatch(shopPage, /searchParams\.get\('sort'\)/);
  assert.doesNotMatch(shopPage, /nextParams\.set\('sort'/);
  assert.match(shopPage, /const SORT_OPTIONS = Object\.freeze\(\[\s*\{ id: 'oldest'/);
});

test('typo-tolerant search finds near-miss plant names and ranks exact matches first', () => {
  const catalog = [
    {
      id: '10',
      title: 'Haworthia Zebra',
      category: 'Haworthia',
      salesPrice: 90,
      careGuide: { scientificName: 'Haworthiopsis attenuata' },
    },
    {
      id: '11',
      title: 'Echeveria Elegans',
      category: 'Echeveria',
      salesPrice: 110,
      careGuide: { scientificName: 'Echeveria elegans' },
    },
    {
      id: '12',
      title: 'Jade Plant',
      category: 'Jade',
      salesPrice: 60,
      careGuide: { scientificName: 'Crassula ovata' },
    },
  ];

  // Transposed letters: echeverai -> Echeveria
  const transposed = filterProductsForShopSearch(catalog, 'echeverai');
  assert.equal(transposed.length, 1);
  assert.equal(transposed[0].id, '11');

  // Missing letter: hawortha -> Haworthia
  const missing = filterProductsForShopSearch(catalog, 'hawortha');
  assert.equal(missing.length, 1);
  assert.equal(missing[0].id, '10');

  // Extra letter: echeverria -> Echeveria
  const extra = filterProductsForShopSearch(catalog, 'echeverria');
  assert.equal(extra.length, 1);
  assert.equal(extra[0].id, '11');

  // Exact match ranks strictly before typo match
  const exactScore = getShopSearchMatchScore(catalog[1], 'echeveria');
  const typoScore = getShopSearchMatchScore(catalog[1], 'echeverai');
  assert.equal(exactScore, 0);
  assert.ok(typoScore > exactScore, 'exact match should score lower (rank higher) than typo match');

  // Plant #id and botanical name still match accurately, and numeric IDs do not fuzzy match
  assert.equal(filterProductsForShopSearch(catalog, '12')[0]?.id, '12');
  assert.equal(filterProductsForShopSearch(catalog, 'crassula')[0]?.id, '12');
  assert.equal(filterProductsForShopSearch(catalog, '13').length, 0);
});

test('WhatsApp checkout message includes optional landmark only when filled', () => {
  const items = [{ productId: '5', name: 'Jade Plant', price: 80, quantity: 1 }];

  const withLandmark = buildWhatsAppCheckoutMessage(
    items,
    80,
    {
      name: 'Asha',
      phone: '9876543210',
      address: '12 Hill Road',
      landmark: 'Near Botanical Garden Gate',
      district: 'The Nilgiris',
      state: 'Tamil Nadu',
      pincode: '643102',
    },
    'https://rosaryplanthouse.com/order/xyz',
    'RPH-TEST-1',
    null,
    'INR '
  );
  assert.match(withLandmark, /12 Hill Road\nLandmark: Near Botanical Garden Gate\nThe Nilgiris, Tamil Nadu, 643102/);

  const withoutLandmark = buildWhatsAppCheckoutMessage(
    items,
    80,
    {
      name: 'Asha',
      phone: '9876543210',
      address: '12 Hill Road',
      landmark: '   ',
      district: 'The Nilgiris',
      state: 'Tamil Nadu',
      pincode: '643102',
    },
    'https://rosaryplanthouse.com/order/xyz',
    'RPH-TEST-2',
    null,
    'INR '
  );
  assert.doesNotMatch(withoutLandmark, /Landmark:/);
  assert.match(withoutLandmark, /12 Hill Road\nThe Nilgiris, Tamil Nadu, 643102/);
});

test('checkout orderService appends landmark inside address to preserve Firestore rules allowed keys', () => {
  const orderService = read('src', 'services', 'orderService.js');
  assert.match(orderService, /Landmark: \$\{trimmedLandmark\}/);
  // Must not introduce an unapproved top-level customer.landmark key
  assert.doesNotMatch(orderService, /customer:\s*\{[\s\S]*?\blandmark:\s*orderData\.customerInfo\.landmark/);
});

test('checkout fields include optional landmark, pincode attributes, autocomplete, and readable autofill fields', () => {
  const cartPage = read('src', 'pages', 'CartPage.jsx');

  assert.match(cartPage, /id="checkout-landmark"/);
  assert.match(cartPage, /\(optional\)/);
  assert.match(cartPage, /id="checkout-pincode"[\s\S]*?inputMode="numeric"/);
  assert.match(cartPage, /id="checkout-pincode"[\s\S]*?autoComplete="postal-code"/);
  assert.match(cartPage, /id="checkout-pincode"[\s\S]*?maxLength=\{6\}/);
  assert.match(cartPage, /id="checkout-pincode"[\s\S]*?placeholder="6-digit pincode"/);
  assert.doesNotMatch(cartPage, /placeholder="643102"/);

  assert.match(cartPage, /id="checkout-name"[\s\S]*?autoComplete="name"/);
  assert.match(cartPage, /id="checkout-phone"[\s\S]*?autoComplete="tel"/);
  assert.match(cartPage, /id="checkout-whatsapp"[\s\S]*?autoComplete="tel"/);
  assert.match(cartPage, /id="checkout-address"[\s\S]*?autoComplete="street-address"/);
  assert.match(cartPage, /id="checkout-district"[\s\S]*?autoComplete="address-level2"[\s\S]*?placeholder="Fills from pincode"/);
  assert.match(cartPage, /id="checkout-state"[\s\S]*?autoComplete="address-level1"[\s\S]*?placeholder="Fills from pincode"/);

  // Mobile stacks phone/whatsapp full width
  assert.match(cartPage, /grid-cols-1 gap-3 sm:grid-cols-2/);
});

test('mobile shop uses 2 compact columns and key interactive controls meet 44px tap target minimum', () => {
  const shopPage = read('src', 'pages', 'ShopPage.jsx');
  const card = read('src', 'components', 'ProductCard.jsx');
  const storefront = read('src', 'components', 'storefront.jsx');
  const footer = read('src', 'components', 'Footer.jsx');
  const css = read('src', 'index.css');

  assert.match(shopPage, /grid-cols-2 gap-2\.5 md:grid-cols-2 md:gap-5 lg:grid-cols-3/);
  assert.match(card, /min-h-\[44px\] min-w-\[44px\]/);
  assert.match(card, /line-clamp-2 font-display/);
  assert.match(card, /Bare-root no pot/);
  assert.match(css, /\.chip\s*\{[\s\S]*?min-height:\s*44px;/);
  assert.match(storefront, /const button = 'h-\[44px\] w-\[44px\]'/);
  assert.match(footer, /min-h-\[44px\] items-center/);
});
