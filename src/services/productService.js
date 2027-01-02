import {
  collection,
  doc,
  getDocs,
  getDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  limit
} from 'firebase/firestore';
import { mergeProductWithLocalEnrichment } from '../utils/productSeo.js';
import { normalizeCatalogProduct } from '../utils/productPresentation.js';
import {
  PRODUCT_CACHE_PREFIX,
  PRODUCT_FRESH_CACHE_TTL_MS,
  PRODUCT_STALE_CACHE_TTL_MS,
  applyFreshProductToCatalogCache,
  clearProductCacheStorage,
  writeProductCache,
} from '../utils/productCache.js';
import { createCatalogRefreshEvent } from '../utils/catalogRefresh.js';
import { isProductReadPermissionDenied } from '../utils/navResilience.js';

let firebasePromise = null;
async function getFirebase() {
  if (!firebasePromise) {
    firebasePromise = import('../config/firebase.js');
  }
  return firebasePromise;
}

const COLLECTION_NAME = 'products';
const VALID_NUMERIC_PRODUCT_ID_RE = /^\d+$/;
const FRESH_CACHE_TTL_MS = PRODUCT_FRESH_CACHE_TTL_MS;
const STALE_CACHE_TTL_MS = PRODUCT_STALE_CACHE_TTL_MS;

let localProductsByIdPromise = null;
const localProductByIdCache = new Map();
const memoryProductCache = new Map();
const inFlightProductFetches = new Map();
const inFlightBackgroundReconciles = new Set();

function isValidNumericProductId(productId) {
  return VALID_NUMERIC_PRODUCT_ID_RE.test(String(productId ?? '').trim());
}

function getDefaultFetch() {
  return typeof fetch === 'function' ? fetch : null;
}

async function getLocalProductsById(fetchImpl = getDefaultFetch()) {
  if (localProductsByIdPromise && fetchImpl === getDefaultFetch()) {
    return localProductsByIdPromise;
  }

  const promise = (async () => {
    if (typeof fetchImpl !== 'function') return new Map();

    try {
      const response = await fetchImpl('/product-seo-index.json', { cache: 'force-cache' });
      if (!response?.ok) return new Map();
      const products = await response.json();
      return new Map((products || []).map((product) => [String(product.id), product]));
    } catch (error) {
      console.warn('Could not load local product SEO enrichment:', error);
      return new Map();
    }
  })();

  if (fetchImpl === getDefaultFetch()) {
    localProductsByIdPromise = promise;
  }

  return promise;
}

/**
 * Fetches single-product SEO metadata from `/seo/products/${id}.json` (~3-5 KB)
 * first, falling back to `/product-seo-index.json` ONLY if the per-product file
 * returns 404/fails. Skips fetching altogether for invalid/non-numeric IDs.
 */
export async function fetchLocalProductSeoById(productId, fetchImpl = getDefaultFetch()) {
  const normalizedId = String(productId ?? '').trim();
  if (!isValidNumericProductId(normalizedId)) {
    return null;
  }

  const useDefaultCache = fetchImpl === getDefaultFetch();
  if (useDefaultCache && localProductByIdCache.has(normalizedId)) {
    return localProductByIdCache.get(normalizedId);
  }

  const lookupPromise = (async () => {
    if (typeof fetchImpl !== 'function') return null;

    try {
      const response = await fetchImpl(`/seo/products/${normalizedId}.json`, {
        cache: 'force-cache',
      });
      if (response?.ok) {
        const contentType = response.headers?.get?.('content-type') || '';
        if (!contentType || contentType.toLowerCase().includes('json')) {
          const data = await response.json();
          if (data && typeof data === 'object' && !Array.isArray(data) && String(data.id ?? normalizedId) === normalizedId) {
            return data;
          }
        }
      }
    } catch {
      // Fall through to legacy index fallback below.
    }

    const localProductsById = await getLocalProductsById(fetchImpl);
    return localProductsById.get(normalizedId) || null;
  })();

  if (useDefaultCache) {
    localProductByIdCache.set(normalizedId, lookupPromise);
  }

  return lookupPromise;
}

/** Test/admin helper to clear in-memory single-product SEO lookup caches. */
export function resetLocalProductSeoCache() {
  localProductsByIdPromise = null;
  localProductByIdCache.clear();
}

async function getLocalProductById(productId) {
  return fetchLocalProductSeoById(productId);
}

function getProductCacheStorage() {
  return typeof localStorage === 'undefined' ? null : localStorage;
}

function normalizeProductList(products) {
  if (!Array.isArray(products)) return [];
  return products.map((product) => normalizeCatalogProduct(product));
}

function filterProductsByCategory(products, category) {
  if (!category || category === 'All') return products;
  const lowerCategory = category.toLowerCase();
  if (['indoor', 'hanging', 'mother', 'combo'].includes(lowerCategory)) {
    return products.filter((product) => product?.[lowerCategory] === true);
  }
  return products.filter((product) => product?.category === category);
}

function readRawCacheEntry(cacheKey) {
  const memEntry = memoryProductCache.get(cacheKey);
  if (memEntry && Array.isArray(memEntry.data)) {
    return memEntry;
  }

  const storage = getProductCacheStorage();
  if (!storage) return null;

  try {
    const raw = storage.getItem(`${PRODUCT_CACHE_PREFIX}${cacheKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.data) && typeof parsed?.timestamp === 'number') {
      memoryProductCache.set(cacheKey, parsed);
      return parsed;
    }
  } catch {
    // Ignore malformed cache entries; readProductCache handles cleanup.
  }

  return null;
}

/** Call this after adding/updating/deleting products to keep the cache fresh. */
export function clearProductCache() {
  memoryProductCache.clear();
  clearProductCacheStorage(getProductCacheStorage());
}

/** Internal helper: Gets valid fresh parsed cache or null without deleting SWR entries */
function getLocalCache(cacheKey, now = Date.now()) {
  const entry = readRawCacheEntry(cacheKey);
  if (entry && now - entry.timestamp < FRESH_CACHE_TTL_MS) {
    return normalizeProductList(entry.data);
  }

  return null;
}

/** Internal helper: Gets stale-while-revalidate snapshot up to 24h old */
function getStaleLocalCache(cacheKey, now = Date.now()) {
  const entry = readRawCacheEntry(cacheKey);
  if (!entry) return null;
  if (now - entry.timestamp < STALE_CACHE_TTL_MS) {
    return normalizeProductList(entry.data);
  }

  memoryProductCache.delete(cacheKey);
  try {
    getProductCacheStorage()?.removeItem(`${PRODUCT_CACHE_PREFIX}${cacheKey}`);
  } catch {
    // Ignore storage cleanup errors.
  }
  return null;
}

/** Internal helper: Sets both memory and localStorage cache */
function setLocalCache(cacheKey, data, now = Date.now()) {
  const normalized = normalizeProductList(data);
  memoryProductCache.set(cacheKey, { timestamp: now, data: normalized });
  writeProductCache(getProductCacheStorage(), cacheKey, normalized, now);
  return normalized;
}

/**
 * Writes one freshly fetched product back into the cached 'All' catalog,
 * preserving the catalog timestamp (the rest of the list may still be
 * stale). Dispatches a catalog refresh when price/stock/title changed so
 * views rendered from the stale cache update without a manual reload.
 */
function reconcileCachedCatalogProduct(freshProduct) {
  const entry = readRawCacheEntry('All');
  if (!entry || !Array.isArray(entry.data)) return;
  const { products, changed } = applyFreshProductToCatalogCache(
    normalizeProductList(entry.data),
    freshProduct,
  );
  memoryProductCache.set('All', { timestamp: entry.timestamp, data: products });
  writeProductCache(getProductCacheStorage(), 'All', products, entry.timestamp);
  if (changed && typeof window !== 'undefined') {
    window.dispatchEvent(createCatalogRefreshEvent('product-reconcile'));
  }
}

/**
 * Synchronous cache hydration helper for storefront views.
 * Returns normalized cached products immediately (fresh or stale) or null.
 */
export function getCachedProductsSync(category = null) {
  const cacheKey = category || 'All';
  const direct = getLocalCache(cacheKey) || getStaleLocalCache(cacheKey);
  if (direct) return direct;

  if (cacheKey !== 'All') {
    const allCached = getLocalCache('All') || getStaleLocalCache('All');
    if (allCached) {
      return filterProductsByCategory(allCached, category);
    }
  }

  return null;
}

/**
 * Synchronous single-product cache hydration helper.
 */
export function getCachedProductByIdSync(productId) {
  const normalizedId = String(productId ?? '').trim();
  if (!normalizedId) return null;

  const allCached = getCachedProductsSync(null);
  if (!allCached) return null;

  const match = allCached.find((product) => String(product.id) === normalizedId);
  return match ? normalizeCatalogProduct(match) : null;
}

function getCatalogSignature(products = []) {
  return products
    .map((p) => `${p.id}:${p.salesPrice ?? p.price ?? ''}:${p.available ?? ''}:${p.qtyAvailable ?? ''}:${p.inStock ?? ''}:${p.title ?? ''}`)
    .join('|');
}

async function fetchProductsFromFirestore(category = null) {
  const { db } = await getFirebase();
  let q = collection(db, COLLECTION_NAME);

  if (category && category !== 'All') {
    const lowerCategory = category.toLowerCase();
    if (['indoor', 'hanging', 'mother', 'combo'].includes(lowerCategory)) {
      q = query(q, where(lowerCategory, '==', true), where('available', '==', true));
    } else {
      q = query(q, where('category', '==', category), where('available', '==', true));
    }
  } else {
    q = query(q, where('available', '==', true));
  }

  const snapshot = await getDocs(q);
  const products = snapshot.docs.map((docSnap) =>
    normalizeCatalogProduct({
      id: docSnap.id,
      ...docSnap.data(),
    })
  );
  return products.sort((a, b) => parseInt(a.id, 10) - parseInt(b.id, 10));
}

function reconcileProductsInBackground(category, cacheKey, previousData) {
  if (inFlightBackgroundReconciles.has(cacheKey)) return;
  inFlightBackgroundReconciles.add(cacheKey);

  fetchProductsFromFirestore(category)
    .then((freshProducts) => {
      const stored = setLocalCache(cacheKey, freshProducts);
      if (
        typeof window !== 'undefined' &&
        getCatalogSignature(previousData) !== getCatalogSignature(stored)
      ) {
        window.dispatchEvent(createCatalogRefreshEvent('background-reconcile'));
      }
    })
    .catch((error) => {
      console.warn('Background catalog reconciliation skipped:', error);
    })
    .finally(() => {
      inFlightBackgroundReconciles.delete(cacheKey);
    });
}

/**
 * Fast first-page fetch using Firestore limit().
 * Fetches pageSize+1 docs — the extra one tells us if more exist
 * without needing a separate count query.
 * Returns { products: [...], hasMore: boolean }
 */
export async function getProductsPage(category = null, pageSize = 20) {
  const cachedAll = getCachedProductsSync(category);
  if (cachedAll && cachedAll.length > 0) {
    return {
      products: cachedAll.slice(0, pageSize),
      hasMore: cachedAll.length > pageSize,
    };
  }

  try {
    const { db } = await getFirebase();
    const constraints = [where('available', '==', true), limit(pageSize + 1)];
    if (category && category !== 'All') {
      const lowerCategory = category.toLowerCase();
      if (['indoor', 'hanging', 'mother', 'combo'].includes(lowerCategory)) {
        constraints.unshift(where(lowerCategory, '==', true));
      } else {
        constraints.unshift(where('category', '==', category));
      }
    }
    const q = query(collection(db, COLLECTION_NAME), ...constraints);
    const snapshot = await getDocs(q);
    const all = snapshot.docs.map((docSnap) =>
      normalizeCatalogProduct({ id: docSnap.id, ...docSnap.data() })
    );
    const hasMore = all.length > pageSize;
    // Slice to pageSize then sort numerically by ID
    const products = all
      .slice(0, pageSize)
      .sort((a, b) => parseInt(a.id, 10) - parseInt(b.id, 10));
    return { products, hasMore };
  } catch (error) {
    console.error('Error getting products page:', error);
    throw error;
  }
}

// Get all products (for customers - only available products)
export async function getProducts(category = null, { forceRevalidate = false } = {}) {
  const cacheKey = category || 'All';

  // 1. Return fresh cached result immediately (or trigger background revalidate on native resume)
  const cachedData = getLocalCache(cacheKey);
  if (cachedData) {
    if (forceRevalidate) {
      reconcileProductsInBackground(category, cacheKey, cachedData);
    }
    return cachedData;
  }

  // 2. If requesting a specific category and 'All' is freshly cached, filter in-memory
  if (cacheKey !== 'All') {
    const freshAll = getLocalCache('All');
    if (freshAll) {
      const filtered = filterProductsByCategory(freshAll, category);
      if (forceRevalidate) {
        reconcileProductsInBackground(category, cacheKey, filtered);
      }
      return filtered;
    }
  }

  // 3. Stale-while-revalidate: return stale snapshot immediately to avoid blank
  //    skeletons, then silently reconcile with fresh Firestore data in background.
  const staleData = getStaleLocalCache(cacheKey)
    || (cacheKey !== 'All' ? (() => {
      const staleAll = getStaleLocalCache('All');
      return staleAll ? filterProductsByCategory(staleAll, category) : null;
    })() : null);

  if (staleData) {
    reconcileProductsInBackground(category, cacheKey, staleData);
    return staleData;
  }

  // 4. Deduplicate concurrent cold fetches for the same cacheKey
  if (inFlightProductFetches.has(cacheKey)) {
    return inFlightProductFetches.get(cacheKey);
  }

  const fetchPromise = fetchProductsFromFirestore(category)
    .then((sorted) => setLocalCache(cacheKey, sorted))
    .catch((error) => {
      console.error('Error getting products:', error);
      throw error;
    })
    .finally(() => {
      inFlightProductFetches.delete(cacheKey);
    });

  inFlightProductFetches.set(cacheKey, fetchPromise);
  return fetchPromise;
}

// Get ALL products (for admin - includes unavailable)
export async function getAllProducts() {
  try {
    const { db } = await getFirebase();
    const snapshot = await getDocs(collection(db, COLLECTION_NAME));
    const products = snapshot.docs.map((docSnap) =>
      normalizeCatalogProduct({
        id: docSnap.id,
        ...docSnap.data(),
      })
    );
    // Sort by ID (numeric)
    return products.sort((a, b) => parseInt(a.id, 10) - parseInt(b.id, 10));
  } catch (error) {
    console.error('Error getting all products:', error);
    throw error;
  }
}

// Get single product by ID
export async function getProductById(productId) {
  const normalizedId = String(productId ?? '').trim();
  if (!normalizedId) return null;

  try {
    const cachedProduct = getCachedProductByIdSync(normalizedId);

    // Always read the Firestore document so price/stock on the product page
    // are current even for returning visitors with a stale catalog cache.
    // The cached catalog / local SEO JSON are only fallbacks if that read
    // fails (e.g. offline).
    const [localResult, docResult] = await Promise.allSettled([
      getLocalProductById(normalizedId),
      getFirebase().then(({ db }) => getDoc(doc(db, COLLECTION_NAME, normalizedId))),
    ]);

    const localProduct = localResult.status === 'fulfilled' ? localResult.value : null;

    if (docResult.status === 'fulfilled' && docResult.value.exists()) {
      const merged = mergeProductWithLocalEnrichment(
        { id: docResult.value.id, ...docResult.value.data() },
        localProduct
      );
      const freshProduct = normalizeCatalogProduct(merged);
      reconcileCachedCatalogProduct(freshProduct);
      return freshProduct;
    }

    if (cachedProduct) {
      return normalizeCatalogProduct(
        mergeProductWithLocalEnrichment(cachedProduct, localProduct)
      );
    }

    if (localProduct) {
      return normalizeCatalogProduct(localProduct);
    }

    if (docResult.status === 'rejected') {
      // Missing/hidden plant: rules deny the read. Publicly that is
      // "Plant Not Found", not a connection error.
      if (isProductReadPermissionDenied(docResult.reason)) return null;
      throw docResult.reason;
    }

    return null;
  } catch (error) {
    console.error('Error getting product:', error);
    throw error;
  }
}

// Add new product (Admin only)
export async function addProduct(productData) {
  try {
    const normalized = {
      ...productData,
      imageUrls: Array.isArray(productData.imageUrls) && productData.imageUrls.length
        ? productData.imageUrls
        : (productData.imageUrl ? [productData.imageUrl] : []),
    };
    normalized.imageUrl = normalized.imageUrls.length ? normalized.imageUrls[0] : (productData.imageUrl || '');

    const { db } = await getFirebase();
    const docRef = await addDoc(collection(db, COLLECTION_NAME), {
      ...normalized,
      createdAt: new Date(),
      updatedAt: new Date()
    });
    clearProductCache();
    return { id: docRef.id, ...normalized };
  } catch (error) {
    console.error('Error adding product:', error);
    throw error;
  }
}

// Update product (Admin only)
export async function updateProduct(productId, productData) {
  try {
    const normalized = { ...productData };

    // Only update image data if it was provided in the update payload
    if ('imageUrls' in productData || 'imageUrl' in productData) {
      normalized.imageUrls = Array.isArray(productData.imageUrls) && productData.imageUrls.length
        ? productData.imageUrls
        : (productData.imageUrl ? [productData.imageUrl] : []);
      normalized.imageUrl = normalized.imageUrls.length ? normalized.imageUrls[0] : (productData.imageUrl || '');
    }

    const { db } = await getFirebase();
    const docRef = doc(db, COLLECTION_NAME, productId);
    await updateDoc(docRef, {
      ...normalized,
      updatedAt: new Date()
    });
    clearProductCache();
    return { id: productId, ...normalized };
  } catch (error) {
    console.error('Error updating product:', error);
    throw error;
  }
}

/** Returns true only for files hosted in Firebase Storage (not external URLs). */
function isFirebaseStorageUrl(url) {
  return typeof url === 'string' && url.includes('firebasestorage.googleapis.com');
}

/** Deletes an array of Firebase Storage image URLs. Silently skips non-Storage URLs. */
export async function deleteStorageImages(imageUrls = []) {
  const urls = Array.isArray(imageUrls) ? imageUrls : [imageUrls];
  const storageUrls = urls.filter(isFirebaseStorageUrl);
  if (storageUrls.length === 0) return;
  const [{ storage }, { ref, deleteObject }] = await Promise.all([
    import('../config/firebaseStorage.js'),
    import('firebase/storage'),
  ]);
  await Promise.all(
    storageUrls.map(async (url) => {
      try {
        await deleteObject(ref(storage, url));
      } catch (err) {
        console.warn('Could not delete image from Storage:', url, err);
      }
    })
  );
}

// Delete product (Admin only). Also deletes all associated images from Storage.
export async function deleteProduct(productId, imageUrls) {
  try {
    const urls = Array.isArray(imageUrls)
      ? imageUrls
      : imageUrls ? [imageUrls] : [];
    await deleteStorageImages(urls);

    const { db } = await getFirebase();
    const docRef = doc(db, COLLECTION_NAME, productId);
    await deleteDoc(docRef);
    clearProductCache();
    return productId;
  } catch (error) {
    console.error('Error deleting product:', error);
    throw error;
  }
}

/** Plant ids are strings like "12" or "L3", so compare on the number only. */
function getNumericProductId(product) {
  const digits = String(product?.id ?? '').replace(/[^0-9]/g, '');
  return digits ? Number(digits) : 0;
}

/**
 * The plants that arrived on the bench most recently, newest first.
 *
 * Firestore orders document ids lexicographically, so a server-side limit would
 * return "99" before "313". Numeric order needs the whole catalogue, which is
 * the same cached read the shop page performs.
 */
export async function getLatestProducts(count = 6) {
  const products = await getProducts();

  return [...products]
    .filter(product => product.available !== false && (product.qtyAvailable !== 'NA' || product.inStock))
    .sort((a, b) => getNumericProductId(b) - getNumericProductId(a))
    .slice(0, count);
}
