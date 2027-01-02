import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const read = (...segments) => fs.readFileSync(path.join(root, ...segments), 'utf8');

test('display font uses Georgia serif stack and Caprasimo is removed from index.html', () => {
  const indexHtml = read('index.html');
  const indexCss = read('src', 'index.css');

  assert.doesNotMatch(indexHtml, /Caprasimo/i);
  assert.match(indexHtml, /Figtree/);
  assert.match(indexCss, /--font-family-display:\s*Georgia,\s*'Times New Roman',\s*serif;/);
  assert.doesNotMatch(indexCss, /Caprasimo/i);
});

test('sticky bars are opaque with no translucent backgrounds', () => {
  const indexCss = read('src', 'index.css');
  const layout = read('src', 'components', 'Layout.jsx');

  assert.match(indexCss, /\.glass\s*\{\s*background:\s*var\(--bg-primary\);\s*\}/);
  assert.doesNotMatch(indexCss, /rgba\(245,\s*234,\s*216,\s*0\.94\)/);
  assert.doesNotMatch(layout, /bg-\[#faf6ef\]\/95/);
  assert.doesNotMatch(layout, /backdrop-blur-md/);
});

test('toast is positioned at the bottom above sticky bars instead of the header', () => {
  const toast = read('src', 'components', 'Toast.jsx');
  assert.match(toast, /bottom-\[calc\(9\.25rem\+env\(safe-area-inset-bottom,0px\)\)\]/);
  assert.doesNotMatch(toast, /\btop-4\b/);
});

test('delivery wording constants use ₹60–₹200 total for up to 12 plants', () => {
  const constants = read('src', 'config', 'constants.js');
  assert.match(
    constants,
    /DELIVERY_STRIP_TEXT = 'Delivery ₹60–₹200 total for up to 12 plants · confirmed on WhatsApp before you pay\.'/
  );
  assert.match(
    constants,
    /DELIVERY_RANGE_LABEL = '₹60–₹200 total for up to 12 plants'/
  );
  assert.match(
    constants,
    /DELIVERY_NOTE_PAYMENT = 'No COD · UPI\/netbanking after confirmation · nothing is charged now'/
  );
});

test('shop page renders one slim delivery strip and clean cards with Plant #id and bare-root copy', () => {
  const shop = read('src', 'pages', 'ShopPage.jsx');
  const card = read('src', 'components', 'ProductCard.jsx');

  assert.match(shop, /\{DELIVERY_STRIP_TEXT\}/);
  assert.match(card, /Plant #\$\{plantId\}/);
  assert.match(card, /Bare-root, no pot/);
  assert.doesNotMatch(card, /CARE_TILES/);
  assert.doesNotMatch(card, /DELIVERY_STRIP_TEXT/);
});

test('product page and modal render Plant #id and shared trust rows reusing SITE_POLICY', () => {
  const trustRows = read('src', 'components', 'ProductTrustRows.jsx');
  const productPage = read('src', 'pages', 'ProductPage.jsx');
  const productModal = read('src', 'components', 'ProductModal.jsx');

  assert.match(trustRows, /Bare-root plant, no pot/);
  assert.match(trustRows, /DELIVERY_RANGE_LABEL/);
  assert.match(trustRows, /No COD/);
  assert.match(trustRows, /SITE_POLICY\.damageSupport\.replacement/);
  assert.match(trustRows, /SITE_POLICY\.damageSupport\.refund/);
  assert.match(productPage, /<ProductTrustRows/);
  assert.match(productPage, /Plant #\{product\.id\}/);
  assert.match(productModal, /<ProductTrustRows/);
  assert.match(productModal, /Plant #\{plantId\}/);
});

test('cart and checkout show Plant #id, delivery range, Pay later total, and amount on WhatsApp CTA', () => {
  const cart = read('src', 'pages', 'CartPage.jsx');

  assert.match(cart, /Plant #\$\{item\.productId\}/);
  assert.match(cart, /Plant #\{item\.productId\}/);
  assert.match(cart, /checkoutOrderSummaryCard/);
  assert.match(cart, /Pay later/);
  assert.match(cart, /\{CURRENCY\}\{plantsTotal\.toLocaleString\('en-IN'\)\} \+ delivery/);
  assert.match(cart, /DELIVERY_NOTE_PAYMENT/);
  assert.match(cart, /Send order on WhatsApp · \$\{CURRENCY\}\$\{plantsTotal\.toLocaleString\('en-IN'\)\} \+ delivery/);
});

test('footer Delivery and Damage links land on PoliciesPage anchors with scroll offset', () => {
  const footer = read('src', 'components', 'Footer.jsx');
  const policies = read('src', 'pages', 'PoliciesPage.jsx');
  const scrollToTop = read('src', 'components', 'ScrollToTop.jsx');

  assert.match(footer, /path:\s*'\/policies#delivery'/);
  assert.match(footer, /path:\s*'\/policies#damage'/);
  assert.match(policies, /id:\s*'delivery'/);
  assert.match(policies, /anchorId:\s*'damage'/);
  assert.match(policies, /scroll-mt-24/);
  const sitePolicy = read('src', 'utils', 'sitePolicy.js');
  assert.match(policies, /SITE_POLICY\.shipping\.deliveryCharge/);
  assert.match(sitePolicy, /₹60–₹200/);
  assert.doesNotMatch(policies, /₹60–₹150/);
  assert.match(scrollToTop, /if \(hash\)/);
  assert.match(scrollToTop, /scrollIntoView/);
});
