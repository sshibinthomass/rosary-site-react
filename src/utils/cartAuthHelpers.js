export const AUTH_SESSION_HINT_KEY = 'rosary_has_auth_session';
export const CHECKOUT_DRAFT_KEY = 'rosary_checkout_draft';
export const CHECKOUT_DRAFT_MAX_AGE_MS = 60 * 60 * 1000;

export const AUTH_IMMEDIATE_ROUTE_REGEX = /^\/(account|admin|orders|order|care|cart|wishlist)(\/|\.html|$)/;

const NON_REDIRECT_POPUP_CANCEL_CODES = new Set([
  'auth/popup-closed-by-user',
  'auth/cancelled-popup-request',
]);

/**
 * Return the effective customer-facing price for a product:
 * prefers a positive finite salesPrice, falling back to price.
 */
export function getEffectiveProductPrice(product) {
  if (!product) return 0;
  const rawSales = product.salesPrice;
  if (rawSales !== '' && rawSales !== null && rawSales !== undefined) {
    const sales = Number(rawSales);
    if (Number.isFinite(sales) && sales > 0) {
      return sales;
    }
  }
  const price = Number(product.price);
  return Number.isFinite(price) ? price : 0;
}

/**
 * Build the Firestore payload for a cart item, keeping the existing document shape
 * while avoiding undefined field values and always storing the effective sale price.
 */
export function buildCartItemPayload(product, quantity = 1) {
  const safeQuantity = Math.max(1, Number(quantity) || 1);
  return {
    name: product?.name ?? '',
    price: getEffectiveProductPrice(product),
    imageUrl: product?.imageUrl ?? '',
    category: product?.category ?? '',
    quantity: safeQuantity,
    addedAt: new Date(),
  };
}

/**
 * Build the Firestore payload for a wishlist item, keeping the existing document shape
 * while avoiding undefined field values and always storing the effective sale price.
 */
export function buildWishlistItemPayload(product) {
  return {
    name: product?.name ?? '',
    price: getEffectiveProductPrice(product),
    imageUrl: product?.imageUrl ?? '',
    category: product?.category ?? '',
    addedAt: new Date(),
  };
}

function getItemQuantity(item) {
  const qty = Number(item?.quantity);
  return Number.isFinite(qty) && qty > 0 ? qty : 1;
}

/**
 * Merge cloud and local carts by productId, summing quantities for duplicates.
 * Preserves cloud item ordering first, followed by new local-only items.
 */
export function computeMergedCart(cloudCart = [], localCart = []) {
  const byId = new Map();

  for (const item of cloudCart) {
    if (!item?.productId) continue;
    byId.set(item.productId, { ...item, quantity: getItemQuantity(item) });
  }

  for (const item of localCart) {
    if (!item?.productId) continue;
    const localQty = getItemQuantity(item);
    const existing = byId.get(item.productId);
    if (existing) {
      byId.set(item.productId, {
        ...existing,
        quantity: getItemQuantity(existing) + localQty,
      });
    } else {
      byId.set(item.productId, { ...item, quantity: localQty });
    }
  }

  return Array.from(byId.values());
}

/**
 * Merge cloud and local wishlists by productId, deduplicating items.
 */
export function computeMergedWishlist(cloudWishlist = [], localWishlist = []) {
  const byId = new Map();

  for (const item of cloudWishlist) {
    if (!item?.productId) continue;
    byId.set(item.productId, { ...item });
  }

  for (const item of localWishlist) {
    if (!item?.productId) continue;
    if (!byId.has(item.productId)) {
      byId.set(item.productId, { ...item });
    }
  }

  return Array.from(byId.values());
}

/**
 * Compute accurate counts for the merge modal so displayed numbers match
 * the actual merged cart/wishlist output (no double-counting duplicates).
 */
export function getMergeSummaryCounts({
  localCart = [],
  localWishlist = [],
  cloudCart = [],
  cloudWishlist = [],
}) {
  const mergedCart = computeMergedCart(cloudCart, localCart);
  const mergedWishlist = computeMergedWishlist(cloudWishlist, localWishlist);
  const sumQty = (list) => list.reduce((sum, item) => sum + getItemQuantity(item), 0);

  return {
    localCartItems: localCart.length,
    localCartQty: sumQty(localCart),
    localWishlistItems: localWishlist.length,
    cloudCartItems: cloudCart.length,
    cloudCartQty: sumQty(cloudCart),
    cloudWishlistItems: cloudWishlist.length,
    mergedCartItems: mergedCart.length,
    mergedCartQty: sumQty(mergedCart),
    mergedWishlistItems: mergedWishlist.length,
    mergedUniqueTotal: mergedCart.length + mergedWishlist.length,
  };
}

/**
 * Returns true for routes that should start Firebase Auth immediately.
 */
export function shouldLoadAuthImmediately(pathname = '') {
  return AUTH_IMMEDIATE_ROUTE_REGEX.test(String(pathname || ''));
}

/**
 * Fast synchronous check for a persisted Firebase Auth session hint in localStorage.
 */
export function hasPersistedFirebaseAuthHint(win = typeof window !== 'undefined' ? window : undefined) {
  try {
    const storage = win?.localStorage;
    if (!storage) return false;

    if (storage.getItem(AUTH_SESSION_HINT_KEY) === '1') {
      return true;
    }

    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key && key.startsWith('firebase:authUser:')) {
        const value = storage.getItem(key);
        if (value && value !== 'null') {
          return true;
        }
      }
    }
    return false;
  } catch {
    return false;
  }
}

export function setAuthSessionHint(isSignedIn, win = typeof window !== 'undefined' ? window : undefined) {
  try {
    const storage = win?.localStorage;
    if (!storage) return;
    if (isSignedIn) {
      storage.setItem(AUTH_SESSION_HINT_KEY, '1');
    } else {
      storage.removeItem(AUTH_SESSION_HINT_KEY);
    }
  } catch {
    // Ignore storage errors (private mode / quota).
  }
}

/**
 * Guard against falling back to full-page redirect when the user simply closed
 * or cancelled the Google sign-in popup.
 */
export function isPopupCancelledByUser(error) {
  const code = typeof error?.code === 'string' ? error.code.trim() : '';
  return NON_REDIRECT_POPUP_CANCEL_CODES.has(code);
}

export function shouldFallbackToRedirectWithoutCancel(error, baseShouldFallback) {
  if (!error || isPopupCancelledByUser(error)) {
    return false;
  }
  return typeof baseShouldFallback === 'function' ? Boolean(baseShouldFallback(error)) : false;
}

function getDefaultSessionStorage() {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

/**
 * Persist checkout draft fields so a redirect sign-in or reload does not wipe
 * what the customer already typed.
 */
export function saveCheckoutDraft(draft, storage = getDefaultSessionStorage()) {
  if (!storage || !draft) return false;
  try {
    const payload = {
      checkoutInfo: draft.checkoutInfo || {},
      sameAsPhone: Boolean(draft.sameAsPhone),
      showCheckout: Boolean(draft.showCheckout),
      promoCode: typeof draft.promoCode === 'string' ? draft.promoCode : '',
      promoInfo: draft.promoInfo || null,
      savedAt: Date.now(),
    };
    storage.setItem(CHECKOUT_DRAFT_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function loadCheckoutDraft(
  storage = getDefaultSessionStorage(),
  maxAgeMs = CHECKOUT_DRAFT_MAX_AGE_MS,
) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(CHECKOUT_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const savedAt = Number(parsed.savedAt);
    if (!Number.isFinite(savedAt) || Date.now() - savedAt > maxAgeMs) {
      storage.removeItem(CHECKOUT_DRAFT_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearCheckoutDraft(storage = getDefaultSessionStorage()) {
  if (!storage) return;
  try {
    storage.removeItem(CHECKOUT_DRAFT_KEY);
  } catch {
    // Ignore storage errors.
  }
}
