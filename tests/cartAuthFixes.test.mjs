import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  AUTH_SESSION_HINT_KEY,
  CHECKOUT_DRAFT_KEY,
  buildCartItemPayload,
  buildWishlistItemPayload,
  clearCheckoutDraft,
  computeMergedCart,
  computeMergedWishlist,
  getEffectiveProductPrice,
  getMergeSummaryCounts,
  hasPersistedFirebaseAuthHint,
  isPopupCancelledByUser,
  loadCheckoutDraft,
  saveCheckoutDraft,
  setAuthSessionHint,
  shouldFallbackToRedirectWithoutCancel,
  shouldLoadAuthImmediately,
} from '../src/utils/cartAuthHelpers.js';
import { shouldFallbackToRedirect } from '../src/utils/webGoogleAuth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const readSrc = (...parts) => fs.readFileSync(path.join(__dirname, '..', 'src', ...parts), 'utf8');

const cartServiceSrc = readSrc('services', 'cartService.js');
const wishlistServiceSrc = readSrc('services', 'wishlistService.js');
const cartContextSrc = readSrc('context', 'CartContext.jsx');
const authContextSrc = readSrc('context', 'AuthContext.jsx');
const mergeModalSrc = readSrc('components', 'MergeDataModal.jsx');
const cartPageSrc = readSrc('pages', 'CartPage.jsx');
const wishlistPageSrc = readSrc('pages', 'WishlistPage.jsx');
const accountPageSrc = readSrc('pages', 'AccountPage.jsx');

function createMemoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    get length() {
      return data.size;
    },
    key(index) {
      return Array.from(data.keys())[index] ?? null;
    },
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      data.set(key, String(value));
    },
    removeItem(key) {
      data.delete(key);
    },
  };
}

// ---------- H1: cart/wishlist sale price & atomic quantity increment ----------

test('H1: getEffectiveProductPrice prefers positive finite salesPrice over regular price', () => {
  assert.equal(getEffectiveProductPrice({ price: 500, salesPrice: 350 }), 350);
  assert.equal(getEffectiveProductPrice({ price: 500, salesPrice: '299' }), 299);
  assert.equal(getEffectiveProductPrice({ price: 500, salesPrice: 0 }), 500);
  assert.equal(getEffectiveProductPrice({ price: 500, salesPrice: null }), 500);
  assert.equal(getEffectiveProductPrice({ price: 500, salesPrice: '' }), 500);
  assert.equal(getEffectiveProductPrice({ price: 500 }), 500);
  assert.equal(getEffectiveProductPrice({}), 0);
});

test('H1: cart and wishlist payloads store effective sale price and avoid undefined fields', () => {
  const cartPayload = buildCartItemPayload({
    id: 'P1',
    name: 'Echeveria Elegans',
    price: 450,
    salesPrice: 320,
    imageUrl: 'https://example.com/a.jpg',
    category: undefined,
  }, 2);
  assert.equal(cartPayload.price, 320);
  assert.equal(cartPayload.quantity, 2);
  assert.equal(cartPayload.category, '');
  assert.ok(cartPayload.addedAt instanceof Date);

  const wishlistPayload = buildWishlistItemPayload({
    id: 'P1',
    name: 'Echeveria Elegans',
    price: 450,
    salesPrice: 320,
    imageUrl: undefined,
  });
  assert.equal(wishlistPayload.price, 320);
  assert.equal(wishlistPayload.imageUrl, '');
  assert.equal(wishlistPayload.category, '');
});

test('H1: cartService atomically increments quantity and wishlistService uses payload builder', () => {
  assert.match(cartServiceSrc, /increment\(payload\.quantity\)/);
  assert.match(cartServiceSrc, /buildCartItemPayload\(product,\s*quantity\)/);
  assert.match(cartServiceSrc, /export async function setCartItem\(/);
  assert.match(wishlistServiceSrc, /buildWishlistItemPayload\(product\)/);
});

// ---------- H3: merge math, safe ordering, busy lock, error handling ----------

test('H3: computeMergedCart sums duplicate quantities without losing items', () => {
  const cloudCart = [
    { productId: 'A', name: 'Plant A', price: 100, quantity: 2 },
    { productId: 'B', name: 'Plant B', price: 200, quantity: 1 },
  ];
  const localCart = [
    { productId: 'A', name: 'Plant A', price: 100, quantity: 3 },
    { productId: 'C', name: 'Plant C', price: 150, quantity: 1 },
  ];

  const merged = computeMergedCart(cloudCart, localCart);
  assert.equal(merged.length, 3);
  assert.deepEqual(
    merged.map((item) => [item.productId, item.quantity]),
    [['A', 5], ['B', 1], ['C', 1]],
  );
});

test('H3: computeMergedWishlist deduplicates items and summary counts match actual merged result', () => {
  const cloudWishlist = [{ productId: 'W1' }, { productId: 'W2' }];
  const localWishlist = [{ productId: 'W2' }, { productId: 'W3' }];
  const mergedWishlist = computeMergedWishlist(cloudWishlist, localWishlist);
  assert.deepEqual(mergedWishlist.map((i) => i.productId), ['W1', 'W2', 'W3']);

  const counts = getMergeSummaryCounts({
    localCart: [{ productId: 'A', quantity: 3 }, { productId: 'C', quantity: 1 }],
    localWishlist,
    cloudCart: [{ productId: 'A', quantity: 2 }, { productId: 'B', quantity: 1 }],
    cloudWishlist,
  });
  assert.equal(counts.mergedCartItems, 3);
  assert.equal(counts.mergedCartQty, 7);
  assert.equal(counts.mergedWishlistItems, 3);
  assert.equal(counts.mergedUniqueTotal, 6);
});

test('H3: keep-local upserts local before deleting cloud-only cart AND wishlist items', () => {
  const keepLocalStart = cartContextSrc.indexOf('const handleKeepLocal = async () => {');
  const keepLocalEnd = cartContextSrc.indexOf('const handleKeepCloud = async () => {', keepLocalStart);
  const keepLocalBody = cartContextSrc.slice(keepLocalStart, keepLocalEnd);

  const upsertCartIdx = keepLocalBody.indexOf('cartService.setCartItem(uid');
  const upsertWishIdx = keepLocalBody.indexOf('wishlistService.addToWishlist(uid');
  const deleteCartIdx = keepLocalBody.indexOf('cartService.removeFromCart(uid');
  const deleteWishIdx = keepLocalBody.indexOf('wishlistService.removeFromWishlist(uid');

  assert.ok(upsertCartIdx > 0 && upsertWishIdx > 0);
  assert.ok(deleteCartIdx > upsertCartIdx && deleteCartIdx > upsertWishIdx);
  assert.ok(deleteWishIdx > upsertCartIdx && deleteWishIdx > upsertWishIdx);
  assert.match(keepLocalBody, /mergeActionRef\.current/);
  assert.match(keepLocalBody, /setMergeError\(/);
  assert.match(keepLocalBody, /mergeHadErrorRef\.current = true/);
});

test('H3: MergeDataModal disables buttons while busy and displays error + real merged counts', () => {
  assert.match(mergeModalSrc, /getMergeSummaryCounts\(/);
  assert.match(mergeModalSrc, /disabled=\{mergeBusy\}/);
  assert.match(mergeModalSrc, /mergeError\s*&&/);
  assert.match(mergeModalSrc, /role="alert"/);
});

// ---------- H4: auth-immediate routes, session hint, sync guest cart, skeletons ----------

test('H4: cart and wishlist are auth-immediate routes alongside existing account/order routes', () => {
  for (const route of ['/cart', '/wishlist', '/account', '/orders', '/order/123', '/admin', '/care']) {
    assert.equal(shouldLoadAuthImmediately(route), true, `Expected immediate auth for ${route}`);
  }
  assert.equal(shouldLoadAuthImmediately('/'), false);
  assert.equal(shouldLoadAuthImmediately('/shop'), false);
  assert.match(authContextSrc, /account\|admin\|orders\|order\|care/);
  assert.match(authContextSrc, /cart\|wishlist/);
});

test('H4: persisted Firebase session hint detects explicit marker or firebase:authUser:* key', () => {
  const emptyWin = { localStorage: createMemoryStorage() };
  assert.equal(hasPersistedFirebaseAuthHint(emptyWin), false);

  setAuthSessionHint(true, emptyWin);
  assert.equal(emptyWin.localStorage.getItem(AUTH_SESSION_HINT_KEY), '1');
  assert.equal(hasPersistedFirebaseAuthHint(emptyWin), true);

  setAuthSessionHint(false, emptyWin);
  assert.equal(hasPersistedFirebaseAuthHint(emptyWin), false);

  const firebaseKeyWin = {
    localStorage: createMemoryStorage({
      'firebase:authUser:AIzaTest:[DEFAULT]': '{"uid":"u1"}',
    }),
  };
  assert.equal(hasPersistedFirebaseAuthHint(firebaseKeyWin), true);

  const nullFirebaseKeyWin = {
    localStorage: createMemoryStorage({
      'firebase:authUser:AIzaTest:[DEFAULT]': 'null',
    }),
  };
  assert.equal(hasPersistedFirebaseAuthHint(nullFirebaseKeyWin), false);
});

test('H4: CartContext initializes guest state synchronously and queues mutations while authPending', () => {
  assert.match(cartContextSrc, /useState\(\(\) => getLocalCart\(\)\)/);
  assert.match(cartContextSrc, /useState\(\(\) => getLocalWishlist\(\)\)/);
  assert.match(cartContextSrc, /if \(authPending\)/);
  assert.match(cartContextSrc, /queuedActionsRef\.current\.push\(/);
  assert.match(cartPageSrc, /if \(cartLoading\)/);
  assert.match(wishlistPageSrc, /if \(cartLoading\)/);
});

// ---------- H5: account switch A->B and logout-during-login guards ----------

test('H5: CartContext keys auth effect on userUid, clears state on A->B switch, and guards async completions by epoch', () => {
  assert.match(cartContextSrc, /const userUid = user\?\.uid \|\| null;/);
  assert.match(cartContextSrc, /if \(prevUid !== null && nextUid !== null\)/);
  assert.match(cartContextSrc, /sessionEpochRef\.current \+= 1;/);
  assert.match(cartContextSrc, /isSessionCurrent\(uid,\s*epoch\)/);
  assert.match(cartContextSrc, /\}, \[userUid,\s*handleUserLogin,\s*resetMergeState\]\);/);
});

// ---------- H10: never redirect on user-closed popup + checkout draft persistence ----------

test('H10: never falls back to redirect on popup-closed-by-user or cancelled-popup-request', () => {
  assert.equal(isPopupCancelledByUser({ code: 'auth/popup-closed-by-user' }), true);
  assert.equal(isPopupCancelledByUser({ code: 'auth/cancelled-popup-request' }), true);
  assert.equal(isPopupCancelledByUser({ code: 'auth/popup-blocked' }), false);

  assert.equal(
    shouldFallbackToRedirectWithoutCancel({ code: 'auth/popup-closed-by-user' }, shouldFallbackToRedirect),
    false,
  );
  assert.equal(
    shouldFallbackToRedirectWithoutCancel({ code: 'auth/cancelled-popup-request' }, shouldFallbackToRedirect),
    false,
  );
  assert.equal(
    shouldFallbackToRedirectWithoutCancel({ code: 'auth/popup-blocked' }, shouldFallbackToRedirect),
    true,
  );
  assert.equal(
    shouldFallbackToRedirectWithoutCancel(new TypeError('window.open is not a function'), shouldFallbackToRedirect),
    true,
  );
});

test('H10: checkout draft saves, restores within TTL, expires, and clears cleanly', () => {
  const storage = createMemoryStorage();
  const saved = saveCheckoutDraft({
    checkoutInfo: { name: 'Asha', phone: '9876543210', pincode: '643102' },
    sameAsPhone: true,
    showCheckout: true,
    promoCode: 'PLANT10',
    promoInfo: { code: 'PLANT10', discount: 50 },
  }, storage);
  assert.equal(saved, true);

  const loaded = loadCheckoutDraft(storage);
  assert.equal(loaded.checkoutInfo.name, 'Asha');
  assert.equal(loaded.sameAsPhone, true);
  assert.equal(loaded.showCheckout, true);
  assert.equal(loaded.promoCode, 'PLANT10');
  assert.equal(loaded.promoInfo.discount, 50);

  // Expired draft returns null and removes key
  storage.setItem(CHECKOUT_DRAFT_KEY, JSON.stringify({ ...loaded, savedAt: Date.now() - 10_000 }));
  assert.equal(loadCheckoutDraft(storage, 1_000), null);
  assert.equal(storage.getItem(CHECKOUT_DRAFT_KEY), null);

  saveCheckoutDraft({ checkoutInfo: { name: 'B' }, showCheckout: true }, storage);
  clearCheckoutDraft(storage);
  assert.equal(loadCheckoutDraft(storage), null);
});

test('H10: AuthContext guards redirect fallback and Cart/Account/Wishlist disable sign-in buttons while pending', () => {
  assert.match(authContextSrc, /isPopupCancelledByUser\(error\)/);
  assert.match(authContextSrc, /shouldFallbackToRedirectWithoutCancel\(error,\s*shouldFallbackToRedirect\)/);
  assert.match(cartPageSrc, /saveCheckoutDraft\(/);
  assert.match(cartPageSrc, /loadCheckoutDraft\(/);
  assert.match(cartPageSrc, /clearCheckoutDraft\(\)/);
  assert.match(accountPageSrc, /disabled=\{signingIn\}/);
  assert.match(wishlistPageSrc, /disabled=\{signingIn\}/);
});
