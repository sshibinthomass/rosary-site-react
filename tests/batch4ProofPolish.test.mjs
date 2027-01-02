import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  buildStoreReviewsSummary,
  STORE_REVIEWS_SUMMARY,
} from '../src/utils/storeReviews.js';
import {
  checkIndianPincode,
  PINCODE_INVALID_MESSAGE,
  PINCODE_VALID_MESSAGE,
} from '../src/utils/pincodeCheck.js';
import { filterProductsForShopSearch } from '../src/utils/shopSearch.js';
import { getNextStoryIndex, getPrevStoryIndex } from '../src/utils/storyNavigation.js';
import { CONTENT_HUBS, getContentHubTopics } from '../src/utils/contentHubs.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const read = (...segments) => fs.readFileSync(path.join(root, ...segments), 'utf8');

test('store reviews summary uses real store-level review data honestly', () => {
  const reviews = JSON.parse(read('src', 'data', 'reviews.json'));
  assert.equal(STORE_REVIEWS_SUMMARY.scope, 'store');
  assert.equal(STORE_REVIEWS_SUMMARY.totalCount, reviews.length);
  assert.equal(STORE_REVIEWS_SUMMARY.totalCount, 41);
  assert.equal(STORE_REVIEWS_SUMMARY.formattedAverage, '5.0');
  assert.equal(STORE_REVIEWS_SUMMARY.badgeLabel, '5.0 · 41 store reviews');
  assert.equal(STORE_REVIEWS_SUMMARY.distribution[5], 41);
  assert.equal(STORE_REVIEWS_SUMMARY.distribution[4], 0);

  const mixed = buildStoreReviewsSummary([
    { rating: 5 },
    { rating: 4 },
    { rating: 4 },
  ]);
  assert.equal(mixed.totalCount, 3);
  assert.equal(mixed.allFiveStars, false);
  assert.equal(mixed.distribution[5], 1);
  assert.equal(mixed.distribution[4], 2);
  assert.match(mixed.badgeLabel, /store reviews$/);
});

test('reviews page shows real count, rating distribution, and one primary CTA', () => {
  const reviewsPage = read('src', 'pages', 'ReviewsPage.jsx');
  assert.match(reviewsPage, /STORE_REVIEWS_SUMMARY/);
  assert.doesNotMatch(reviewsPage, /roundedCount > 0 \? `\$\{roundedCount\}\+`/);
  assert.match(reviewsPage, /Rating distribution/);
  assert.match(reviewsPage, /Watch story reviews/);
  assert.match(reviewsPage, /review\.city/);
  assert.match(reviewsPage, /review\.date/);
  assert.match(reviewsPage, /review\.source/);
});

test('pincode check validates 6-digit Indian pincodes without inventing ETA or charges', () => {
  const valid = checkIndianPincode('643101');
  assert.equal(valid.valid, true);
  assert.equal(valid.pincode, '643101');
  assert.equal(valid.message, PINCODE_VALID_MESSAGE);
  assert.match(valid.message, /₹60–₹200 total for up to 12 plants/);
  assert.match(valid.message, /confirmed on WhatsApp/i);

  const withSpace = checkIndianPincode(' 600 001 ');
  assert.equal(withSpace.valid, true);
  assert.equal(withSpace.pincode, '600001');

  for (const bad of ['', '12345', '012345', 'abcdef', '6431012']) {
    const result = checkIndianPincode(bad);
    assert.equal(result.valid, false, `expected invalid for "${bad}"`);
    assert.equal(result.message, PINCODE_INVALID_MESSAGE);
  }
});

test('buy now flow adds to cart and navigates straight to checkout step', () => {
  const productPage = read('src', 'pages', 'ProductPage.jsx');
  const productModal = read('src', 'components', 'ProductModal.jsx');

  assert.match(productPage, /handleBuyNow/);
  assert.match(productPage, /navigate\('\/cart', \{ state: \{ checkoutStep: 'details' \} \}\)/);
  assert.match(productPage, /Buy now/);

  assert.match(productModal, /handleBuyNow/);
  assert.match(productModal, /navigate\('\/cart', \{ state: \{ checkoutStep: 'details' \} \}\)/);
  assert.match(productModal, /Buy now/);
});

test('shop and product pages expose clear failure states with Retry and WhatsApp help', () => {
  const shopPage = read('src', 'pages', 'ShopPage.jsx');
  const productPage = read('src', 'pages', 'ProductPage.jsx');

  assert.match(shopPage, /loadError/);
  assert.match(shopPage, /Could not load plants right now/);
  assert.match(shopPage, /Retry/);
  assert.match(shopPage, /Ask on WhatsApp/);

  assert.match(productPage, /viewState\.status === 'error'/);
  assert.match(productPage, /Retry/);
  assert.match(productPage, /Ask on WhatsApp/);
});

test('direct sun filter excludes SUN=Medium, Moderate, and Low plants', () => {
  const catalog = [
    {
      id: 'sun-high',
      title: 'Barrel Cactus',
      category: 'Cactus',
      sunlight: 'High',
      careGuide: { sunlight: 'Bright light with several hours of direct sun.' },
    },
    {
      id: 'sun-medium',
      title: 'Rosette Succulent',
      category: 'Echeveria',
      sunlight: 'Medium',
      careGuide: { sunlight: 'Bright sunny window with 4-6 hours of direct morning sun.' },
    },
    {
      id: 'sun-moderate',
      title: 'Crassula Mix',
      category: 'Crassula',
      sunlight: 'Moderate',
      careGuide: { sunlight: 'Enjoys strong direct sun once acclimated.' },
    },
    {
      id: 'sun-low',
      title: 'Haworthia',
      category: 'Haworthia',
      sunlight: 'Low',
      careGuide: { sunlight: 'Full sun mention in notes.' },
    },
  ];

  const matched = filterProductsForShopSearch(catalog, 'direct sun').map((p) => p.id);
  assert.deepEqual(matched, ['sun-high']);
});

test('story navigation advances strictly by one and guards against double-advance/cropping', () => {
  assert.equal(getNextStoryIndex(0, 5), 1);
  assert.equal(getNextStoryIndex(1, 5), 2);
  assert.equal(getNextStoryIndex(4, 5), null);
  assert.equal(getNextStoryIndex(0, 0), null);
  assert.equal(getPrevStoryIndex(0), 0);
  assert.equal(getPrevStoryIndex(3), 2);

  const instaPage = read('src', 'pages', 'InstaReviewsPage.jsx');
  assert.match(instaPage, /ADVANCE_GUARD_MS/);
  assert.match(instaPage, /object-contain/);
  assert.doesNotMatch(instaPage, /scale-\[1\.14\]/);
  assert.match(instaPage, /closest\('button, a'\)/);
});

test('guides pests filter returns pest/rot guides, uses URL filters, and renders priced plant tables', () => {
  const pestGuides = CONTENT_HUBS.filter((hub) =>
    getContentHubTopics(hub).some((topic) => topic.id === 'pests')
  ).map((hub) => hub.slug);

  assert.ok(pestGuides.includes('root-rot-succulent-care'), 'expected root-rot-succulent-care in pests filter');
  assert.ok(pestGuides.includes('monsoon-succulent-care'), 'expected monsoon-succulent-care in pests filter');

  const guidesPage = read('src', 'pages', 'GuidesPage.jsx');
  assert.match(guidesPage, /useSearchParams/);
  assert.match(guidesPage, /searchParams\.get\('topic'\)/);

  const hubPage = read('src', 'pages', 'ContentHubPage.jsx');
  assert.match(hubPage, /Plant #ID/);
  assert.match(hubPage, /Recommended plants with live catalogue prices/);
  assert.match(hubPage, /View plant/);
});

test('Batch 4 polish: wording, icons, badges, announcement height, and cart helpers', () => {
  const layout = read('src', 'components', 'Layout.jsx');
  const shopPage = read('src', 'pages', 'ShopPage.jsx');
  const homePage = read('src', 'pages', 'HomePage.jsx');
  const cartPage = read('src', 'pages', 'CartPage.jsx');

  // Shop icon is not map-pin
  assert.doesNotMatch(layout, /const ShopIcon[\s\S]*?name="map-pin"/);
  // Bottom-nav centre bag has Cart label
  assert.match(layout, />\s*Cart\s*<\/span>/);
  // Fixed height announcement bar
  assert.match(layout, /flex h-9 shrink-0 items-center justify-center/);
  // Wishlist badge present
  assert.match(layout, /wishlistCount/);

  // Wording fixes
  assert.match(shopPage, /No pot included unless mentioned/);
  assert.doesNotMatch(shopPage, /until mentioned/i);
  assert.match(homePage, /New arrivals/);
  assert.doesNotMatch(homePage, /New on the bench/);
  assert.match(homePage, /Previous review/);
  assert.match(homePage, /Next review/);
  assert.match(cartPage, /Browse all plants/);
  assert.match(cartPage, /PincodeCheckBox/);
  assert.match(cartPage, /MULTILINGUAL_HELP_LINE/);
});
