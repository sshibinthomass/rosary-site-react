import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  runTransaction,
  serverTimestamp
} from 'firebase/firestore';
import { ref, deleteObject } from 'firebase/storage';
import {
  LIMITED_CACHE_KEY,
  PRODUCT_CACHE_PREFIX,
  PRODUCT_FRESH_CACHE_TTL_MS,
  PRODUCT_STALE_CACHE_TTL_MS,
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

const COLLECTION_NAME = 'limited';
const COUNTERS_COLLECTION = 'counters';
const COUNTER_DOC_ID = 'limited';

let memoryLimitedCache = null;
let inFlightLimitedFetch = null;
let inFlightBackgroundReconcile = false;

function getLimitedCacheStorage() {
  return typeof localStorage === 'undefined' ? null : localStorage;
}

function sortLimitedPlants(items) {
  if (!Array.isArray(items)) return [];
  return [...items].sort((a, b) => {
    const na = parseInt((a?.id || '').replace(/^L/i, ''), 10);
    const nb = parseInt((b?.id || '').replace(/^L/i, ''), 10);
    if (Number.isNaN(na) || Number.isNaN(nb)) return 0;
    return na - nb;
  });
}

function getLimitedSignature(items = []) {
  return items
    .map((item) => `${item.id}:${item.salesPrice ?? item.price ?? ''}:${item.available ?? ''}:${item.qtyAvailable ?? ''}:${item.inStock ?? ''}:${item.title ?? ''}`)
    .join('|');
}

function readRawLimitedCache(storage = getLimitedCacheStorage()) {
  if (memoryLimitedCache && Array.isArray(memoryLimitedCache.data)) {
    return memoryLimitedCache;
  }
  if (!storage) return null;

  try {
    const raw = storage.getItem(`${PRODUCT_CACHE_PREFIX}${LIMITED_CACHE_KEY}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed?.data) && typeof parsed?.timestamp === 'number') {
      memoryLimitedCache = parsed;
      return parsed;
    }
  } catch {
    // Ignore malformed entries.
  }

  return null;
}

function setLimitedCache(items, now = Date.now(), storage = getLimitedCacheStorage()) {
  const sorted = sortLimitedPlants(items);
  memoryLimitedCache = { timestamp: now, data: sorted };
  writeProductCache(storage, LIMITED_CACHE_KEY, sorted, now);
  return sorted;
}

export function clearLimitedCache(storage = getLimitedCacheStorage()) {
  memoryLimitedCache = null;
  inFlightLimitedFetch = null;
  inFlightBackgroundReconcile = false;
  if (!storage) return;
  try {
    storage.removeItem(`${PRODUCT_CACHE_PREFIX}${LIMITED_CACHE_KEY}`);
  } catch {
    // Ignore storage cleanup errors.
  }
}

async function fetchLimitedPlantsFromFirestore({ availableOnly = true } = {}) {
  const { db } = await getFirebase();
  let q = collection(db, COLLECTION_NAME);

  if (availableOnly) {
    q = query(q, where('available', '==', true));
  }

  const snapshot = await getDocs(q);
  const items = snapshot.docs.map((d) => ({
    id: d.id,
    ...d.data()
  }));

  return sortLimitedPlants(items);
}

function reconcileLimitedInBackground(previousData, {
  fetcher = () => fetchLimitedPlantsFromFirestore({ availableOnly: true }),
  storage = getLimitedCacheStorage(),
  now = () => Date.now(),
  eventTarget = typeof window !== 'undefined' ? window : null,
} = {}) {
  if (inFlightBackgroundReconcile) return;
  inFlightBackgroundReconcile = true;

  Promise.resolve()
    .then(() => fetcher())
    .then((freshItems) => {
      const stored = setLimitedCache(freshItems, now(), storage);
      if (
        eventTarget?.dispatchEvent &&
        getLimitedSignature(previousData) !== getLimitedSignature(stored)
      ) {
        eventTarget.dispatchEvent(createCatalogRefreshEvent('background-reconcile'));
      }
    })
    .catch((error) => {
      console.warn('Background limited catalog reconciliation skipped:', error);
    })
    .finally(() => {
      inFlightBackgroundReconcile = false;
    });
}

/**
 * Get the next numeric sequence for limited plants and
 * return the Firestore document ID in the format L<number>.
 * Ensures IDs are unique and strictly ascending.
 */
async function getNextLimitedId() {
  const { db } = await getFirebase();
  const counterRef = doc(db, COUNTERS_COLLECTION, COUNTER_DOC_ID);

  const nextId = await runTransaction(db, async (transaction) => {
    const counterSnap = await transaction.get(counterRef);
    let current = 0;

    if (counterSnap.exists()) {
      current = counterSnap.data().lastNumber || 0;
    }

    const next = current + 1;
    transaction.set(counterRef, { lastNumber: next }, { merge: true });
    return next;
  });

  // Format like "L1", "L2", ... (no zero padding required)
  return `L${nextId}`;
}

/**
 * Get a single limited plant by its document ID (e.g. "L5").
 */
export async function getLimitedById(limitedId) {
  const { db } = await getFirebase();
  const docRef = doc(db, COLLECTION_NAME, limitedId);
  let snap;
  try {
    snap = await getDoc(docRef);
  } catch (error) {
    // Missing/hidden limited plant: rules deny the read = not found.
    if (isProductReadPermissionDenied(error)) return null;
    throw error;
  }
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

/**
 * Get all limited plants.
 * By default returns only available plants, cached with the same fresh/stale
 * TTLs and stale-while-revalidate pattern as normal products.
 * Admin reads (availableOnly: false) always query Firestore directly.
 */
export async function getLimitedPlants({
  availableOnly = true,
  forceRevalidate = false,
  storage = getLimitedCacheStorage(),
  now = () => Date.now(),
  fetcher = null,
  eventTarget = typeof window !== 'undefined' ? window : null,
} = {}) {
  const loadFromSource = fetcher || (() => fetchLimitedPlantsFromFirestore({ availableOnly }));

  if (!availableOnly) {
    return loadFromSource();
  }

  const currentTime = now();
  const entry = readRawLimitedCache(storage);

  if (entry && currentTime - entry.timestamp < PRODUCT_FRESH_CACHE_TTL_MS) {
    const freshData = sortLimitedPlants(entry.data);
    if (forceRevalidate) {
      reconcileLimitedInBackground(freshData, {
        fetcher: loadFromSource,
        storage,
        now,
        eventTarget,
      });
    }
    return freshData;
  }

  if (entry && currentTime - entry.timestamp < PRODUCT_STALE_CACHE_TTL_MS) {
    const staleData = sortLimitedPlants(entry.data);
    reconcileLimitedInBackground(staleData, {
      fetcher: loadFromSource,
      storage,
      now,
      eventTarget,
    });
    return staleData;
  }

  if (entry) {
    clearLimitedCache(storage);
  }

  if (inFlightLimitedFetch) {
    return inFlightLimitedFetch;
  }

  const fetchPromise = Promise.resolve()
    .then(() => loadFromSource())
    .then((items) => setLimitedCache(items, now(), storage))
    .finally(() => {
      inFlightLimitedFetch = null;
    });

  inFlightLimitedFetch = fetchPromise;
  return fetchPromise;
}

/**
 * Get a paginated page of limited plants.
 * Returns { items, hasMore }.
 * Pagination is done in-memory to avoid composite indexes.
 */
export async function getLimitedPlantsPage(pageSize = 20, { availableOnly = true } = {}) {
  const all = await getLimitedPlants({ availableOnly });
  const hasMore = all.length > pageSize;
  const items = all.slice(0, pageSize);

  return { items, hasMore };
}

/**
 * Add a new limited-stock plant.
 *
 * Fields supported:
 * - available (boolean)
 * - commonName
 * - title
 * - price
 * - size
 * - sunlight
 * - watering
 * - transit
 * - imageUrl (primary image)
 * - imageUrls (array of image URLs for multiple images)
 */
export async function addLimitedPlant(data) {
  const { db } = await getFirebase();
  const limitedId = await getNextLimitedId();

  const now = serverTimestamp();

  const payload = {
    // Core fields
    available: data.available ?? true,
    commonName: data.commonName || '',
    title: data.title || '',
    price: data.price ?? null,
    size: data.size || '',
    sunlight: data.sunlight || '',
    watering: data.watering || '',
    transit: data.transit || '',

    // Images: support single + multiple
    imageUrl: data.imageUrl || (Array.isArray(data.imageUrls) && data.imageUrls[0]) || '',
    imageUrls: Array.isArray(data.imageUrls) ? data.imageUrls : (data.imageUrl ? [data.imageUrl] : []),

    // Metadata
    createdAt: now,
    updatedAt: now
  };

  const docRef = doc(db, COLLECTION_NAME, limitedId);
  await setDoc(docRef, payload);
  clearLimitedCache();

  return { id: limitedId, ...payload };
}

/**
 * Update an existing limited plant.
 * Accepts the same fields as addLimitedPlant (except id/createdAt).
 */
export async function updateLimitedPlant(limitedId, data) {
  const { db } = await getFirebase();
  const docRef = doc(db, COLLECTION_NAME, limitedId);

  const updates = {
    ...data,
    updatedAt: serverTimestamp()
  };

  // Keep imageUrl in sync with imageUrls if needed
  if (Array.isArray(data.imageUrls) && data.imageUrls.length > 0) {
    updates.imageUrl = data.imageUrl || data.imageUrls[0];
  }

  await updateDoc(docRef, updates);
  clearLimitedCache();
  return { id: limitedId, ...updates };
}

/**
 * Delete a limited plant document and (best-effort) delete associated images from Storage.
 */
export async function deleteLimitedPlant(limitedId, imageUrls = []) {
  const { db, storage } = await getFirebase();
  const docRef = doc(db, COLLECTION_NAME, limitedId);

  const urls = Array.isArray(imageUrls)
    ? imageUrls
    : (imageUrls ? [imageUrls] : []);

  for (const url of urls) {
    if (!url) continue;
    try {
      const imageRef = ref(storage, url);
      await deleteObject(imageRef);
    } catch (err) {
      console.warn('Failed to delete limited image from Storage:', err);
    }
  }

  await deleteDoc(docRef);
  clearLimitedCache();
  return limitedId;
}

