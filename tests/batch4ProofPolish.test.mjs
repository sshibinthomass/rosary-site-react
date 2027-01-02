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
import {
  CONTENT_HUBS,
  getContentHubBySlug,
  getContentHubTableProducts,
  getContentHubTopics,
  GUIDE_TOPICS,
} from '../src/utils/contentHubs.js';
import {
  getBuyNowHistorySteps,
  getBuyNowNavigation,
  navigateBuyNow,
} from '../src/utils/navResilience.js';
import { SEARCH_PLACEHOLDER } from '../src/config/constants.js';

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
  assert.match(valid.message, /Delivering to 643101/);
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

test('buy now flow adds to cart and navigates straight to checkout step without modal close race', () => {
  const productPage = read('src', 'pages', 'ProductPage.jsx');
  const productModal = read('src', 'components', 'ProductModal.jsx');
  const loginPopup = read('src', 'components', 'LoginPopup.jsx');

  assert.deepEqual(getBuyNowNavigation({ fromModal: false }), {
    to: '/cart',
    options: { state: { checkoutStep: 'details' }, replace: false },
  });
  assert.deepEqual(getBuyNowNavigation({ fromModal: true }), {
    to: '/cart',
    options: { state: { checkoutStep: 'details' }, replace: true },
  });

  assert.match(productPage, /handleBuyNow/);
  assert.match(productPage, /navigateBuyNow\(navigate,\s*\{ fromModal: false \}\)/);
  assert.match(productPage, /Buy now/);

  assert.match(productModal, /handleBuyNow/);
  assert.match(productModal, /navigateBuyNow\(navigate,\s*\{ fromModal: Boolean\(backgroundLocation\) \}\)/);
  assert.match(productModal, /Buy now/);
  const modalBuyNowBlock = productModal.match(/const handleBuyNow = async \(\) => \{[\s\S]*?\n {2}\};/)?.[0] || '';
  assert.ok(modalBuyNowBlock.length > 0, 'expected handleBuyNow block in ProductModal');
  assert.doesNotMatch(modalBuyNowBlock, /onClose\?\.\(\)|navigate\(-1\)/);

  // History stack regression: Buy Now places cart step directly beneath delivery details.
  const runSimulatedHistory = (initialStack, fromModal) => {
    const stack = [...initialStack];
    let idx = stack.length - 1;
    const navigate = (to, options = {}) => {
      const entry = { to, state: options.state };
      if (options.replace) {
        stack[idx] = entry;
      } else {
        stack.splice(idx + 1);
        stack.push(entry);
        idx += 1;
      }
    };
    const steps = navigateBuyNow(navigate, { fromModal });
    assert.equal(steps.length, 2);
    return {
      stack,
      current: () => stack[idx],
      back: () => {
        idx -= 1;
        return stack[idx];
      },
      forward: () => {
        idx += 1;
        return stack[idx];
      },
    };
  };

  assert.deepEqual(getBuyNowHistorySteps({ fromModal: false }), [
    { to: '/cart', options: { state: { checkoutStep: 'cart' }, replace: false } },
    { to: '/cart', options: { state: { checkoutStep: 'details' }, replace: false } },
  ]);
  assert.deepEqual(getBuyNowHistorySteps({ fromModal: true }), [
    { to: '/cart', options: { state: { checkoutStep: 'cart' }, replace: true } },
    { to: '/cart', options: { state: { checkoutStep: 'details' }, replace: false } },
  ]);

  // From ProductPage: Back -> cart step, Forward -> delivery details, Back again -> product page.
  const fromPage = runSimulatedHistory([{ to: '/plant/101', state: null }], false);
  assert.deepEqual(fromPage.current(), { to: '/cart', state: { checkoutStep: 'details' } });
  assert.deepEqual(fromPage.back(), { to: '/cart', state: { checkoutStep: 'cart' } });
  assert.deepEqual(fromPage.forward(), { to: '/cart', state: { checkoutStep: 'details' } });
  fromPage.back();
  assert.deepEqual(fromPage.back(), { to: '/plant/101', state: null });

  // From ProductModal over /shop: modal entry is replaced by cart step, Back -> cart, Back again -> /shop.
  const fromModal = runSimulatedHistory(
    [{ to: '/shop', state: null }, { to: '/plant/101', state: { backgroundLocation: '/shop' } }],
    true,
  );
  assert.equal(fromModal.stack.length, 3);
  assert.deepEqual(fromModal.current(), { to: '/cart', state: { checkoutStep: 'details' } });
  assert.deepEqual(fromModal.back(), { to: '/cart', state: { checkoutStep: 'cart' } });
  assert.deepEqual(fromModal.forward(), { to: '/cart', state: { checkoutStep: 'details' } });
  fromModal.back();
  assert.deepEqual(fromModal.back(), { to: '/shop', state: null });

  // Dismissing the sign-in popup as guest must never navigate away from checkout details.
  assert.doesNotMatch(loginPopup, /useNavigate|navigate\(/);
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

test('guides pests filter returns pest/rot/disease guides only, other topics filter, and priced table includes up to 8 in-stock plants', () => {
  const pestGuides = CONTENT_HUBS.filter((hub) =>
    getContentHubTopics(hub).some((topic) => topic.id === 'pests')
  ).map((hub) => hub.slug);

  assert.deepEqual(
    [...pestGuides].sort(),
    ['monsoon-succulent-care', 'root-rot-succulent-care'],
    'pests filter must contain exactly Monsoon + Root Rot guides'
  );
  assert.equal(pestGuides.includes('succulent-sunlight-leggy-growth'), false, 'Sunlight/Leggy guide must not leak into pests filter');
  assert.equal(pestGuides.includes('snake-plant-care-india'), false, 'Snake Plant guide must not leak into pests filter');
  assert.equal(pestGuides.includes('plant-delivery-mumbai'), false, 'delivery guides must not leak into pests filter');
  assert.equal(pestGuides.includes('plant-delivery-delhi-ncr'), false, 'delivery guides must not leak into pests filter');
  assert.equal(pestGuides.includes('online-plant-store-kerala'), false, 'regional store guides must not leak into pests filter');

  // Every topic must match slug/title/H1 only, never metaDescription blurbs.
  const metaOnlyWatering = getContentHubTopics({
    slug: 'window-light-guide',
    title: 'Window Light Guide for Indoor Plants',
    h1: 'Window light guide',
    metaDescription: 'Includes watering schedule, monsoon care, beginner tips, buy online and delivery in Bangalore.',
  }).map((topic) => topic.id);
  assert.deepEqual(metaOnlyWatering, [], 'metaDescription alone must not trigger any topic');

  const wateringGuides = CONTENT_HUBS.filter((hub) =>
    getContentHubTopics(hub).some((topic) => topic.id === 'watering')
  ).map((hub) => hub.slug);
  assert.ok(wateringGuides.includes('succulent-watering-guide-india'), 'expected watering guide in watering filter');
  assert.equal(wateringGuides.includes('plant-delivery-bangalore'), false, 'delivery guide must not leak into watering filter');
  assert.equal(wateringGuides.includes('succulents-in-india'), false, 'general guide must not leak into watering filter');
  assert.ok(wateringGuides.length <= 10, `expected watering filter to be focused, got ${wateringGuides.length}`);

  const corePestTopics = getContentHubTopics({
    slug: 'succulent-mould-fix',
    title: 'Succulent Mould and Fungal Disease Fix',
    h1: 'Fixing mould and fungal disease',
    metaDescription: '',
  }).map((topic) => topic.id);
  assert.ok(corePestTopics.includes('pests'), 'slug/title/H1 about mould/fungal/disease must match pests topic');

  // Every configured topic must filter to a strict subset of guides.
  for (const topic of GUIDE_TOPICS) {
    const matched = CONTENT_HUBS.filter((hub) =>
      getContentHubTopics(hub).some((entry) => entry.id === topic.id)
    );
    assert.ok(matched.length > 0 && matched.length < CONTENT_HUBS.length, `expected topic "${topic.id}" to filter guides`);
  }

  const guidesPage = read('src', 'pages', 'GuidesPage.jsx');
  assert.match(guidesPage, /useSearchParams/);
  assert.match(guidesPage, /searchParams\.get\('topic'\)/);
  assert.match(guidesPage, /replace: false/);
  assert.match(guidesPage, /getGuideSearchRank/);
  assert.match(guidesPage, /entry\.titleText\.startsWith\(q\)/);

  const hubPage = read('src', 'pages', 'ContentHubPage.jsx');
  assert.match(hubPage, /Plant #ID/);
  assert.match(hubPage, /Recommended plants with live catalogue prices/);
  assert.match(hubPage, /getContentHubTableProducts/);
  assert.match(hubPage, /View plant/);

  const budgetHub = getContentHubBySlug('best-succulents-under-99-india');
  const sampleCatalog = Array.from({ length: 10 }, (_, idx) => ({
    id: String(idx + 1),
    title: `Succulent ${idx + 1}`,
    category: 'Succulent',
    salesPrice: 49 + idx * 5,
    available: true,
    qtyAvailable: '10',
    seoStatus: idx === 0 ? 'published' : 'needs_review',
    identityVerified: idx === 0,
  }));
  const tableRows = getContentHubTableProducts(budgetHub, sampleCatalog, { limit: 8 });
  assert.equal(tableRows.length, 8, 'priced guide table should fill up to 8 matching in-stock plants');
  assert.ok(tableRows.every((item) => item.salesPrice <= 99));
});

test('home and shop avoid bench jargon, use shared static search placeholder, and keep modal header non-overlapping', () => {
  const homePage = read('src', 'pages', 'HomePage.jsx');
  const shopPage = read('src', 'pages', 'ShopPage.jsx');
  const productModal = read('src', 'components', 'ProductModal.jsx');
  const productPage = read('src', 'pages', 'ProductPage.jsx');

  assert.equal(SEARCH_PLACEHOLDER, 'Search plants — e.g. Jade');
  assert.match(homePage, /placeholder=\{SEARCH_PLACEHOLDER\}/);
  assert.match(shopPage, /placeholder=\{SEARCH_PLACEHOLDER\}/);
  assert.doesNotMatch(homePage, /TYPEWRITER_HINT_DELAYS|animatedSearchHint|typewriterHint/);
  assert.doesNotMatch(homePage, /Nilgiris bench|Coonoor benches/i);
  assert.doesNotMatch(shopPage, /from our own bench|plants on the bench today|outside our bench|This bench is empty/i);

  // Related plants render as cards on both direct product page and modal.
  assert.match(productPage, /<ProductRelatedLinks\s+product=\{product\}\s*\/>/);
  assert.match(productModal, /<RelatedPlantsCards\s+product=\{product\}/);

  // Modal top controls sit in a shrink-0 bar above the scroll viewport so price is never overlapped.
  assert.match(productModal, /shrink-0 items-center justify-between[\s\S]*?ref=\{detailsRef\} className="flex-1 overflow-y-auto"/);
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

  // No remaining user-facing "bench" jargon on badges, cards, or nursery copy.
  const productCard = read('src', 'components', 'ProductCard.jsx');
  const productModal = read('src', 'components', 'ProductModal.jsx');
  const productPage = read('src', 'pages', 'ProductPage.jsx');
  const aboutPage = read('src', 'pages', 'AboutPage.jsx');
  const notFoundPage = read('src', 'pages', 'NotFoundPage.jsx');
  const wishlistPage = read('src', 'pages', 'WishlistPage.jsx');
  const orderCard = read('src', 'components', 'OrderCard.jsx');
  const nurseryMessages = read('src', 'utils', 'nurseryMessages.js');
  const contentHubPage = read('src', 'pages', 'ContentHubPage.jsx');
  const careSignals = read('src', 'components', 'ProductCareSignals.jsx');
  const careInference = read('src', 'utils', 'careInference.js');

  for (const [name, source] of [
    ['ProductCard', productCard],
    ['ProductModal', productModal],
    ['ProductPage', productPage],
  ]) {
    assert.doesNotMatch(source, /Back on the bench|Off the bench/i, `${name} should use plain in-stock/out-of-stock badges`);
    assert.match(source, /Back in stock/);
    assert.match(source, /Out of stock/);
  }
  assert.doesNotMatch(aboutPage, /bench/i);
  assert.doesNotMatch(notFoundPage, /bench/i);
  assert.doesNotMatch(wishlistPage, /on the bench/i);
  assert.doesNotMatch(orderCard, /on the bench/i);
  assert.doesNotMatch(nurseryMessages, /on the bench/i);
  assert.doesNotMatch(contentHubPage, /on the bench/i);
  assert.doesNotMatch(careSignals, /On the bench right now|Other plants on the bench/i);
  assert.doesNotMatch(careInference, /on the bench/i);
});
