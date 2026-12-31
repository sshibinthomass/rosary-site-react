import { resolveOrderItemNames } from './productPresentation.js';

export const ADMIN_NAME_DISPLAY_OPTIONS = [
  { value: 'name', label: 'Internal name' },
  { value: 'title', label: 'Title' },
  { value: 'commonName', label: 'Common name' },
];

export const DEFAULT_ADMIN_NAME_DISPLAY = 'name';

export const ADMIN_NAME_DISPLAY_STORAGE_PREFIX = 'adminNameDisplay:';

// Same-tab reactivity event (the browser 'storage' event only fires in other tabs).
export const ADMIN_NAME_DISPLAY_EVENT = 'admin-name-display-change';

const VALID_ADMIN_NAME_DISPLAYS = new Set(
  ADMIN_NAME_DISPLAY_OPTIONS.map((option) => option.value)
);

function cleanText(value) {
  if (value === undefined || value === null) return '';
  return String(value).trim();
}

export function normalizeAdminNameDisplay(value) {
  const normalized = cleanText(value);
  return VALID_ADMIN_NAME_DISPLAYS.has(normalized)
    ? normalized
    : DEFAULT_ADMIN_NAME_DISPLAY;
}

/**
 * Resolves the plant display name for admin views according to the admin's preference.
 * Note: after normalizeCatalogProduct(), product.name is public for override plants
 * and internal for others, so 'name' checks internalName first and only falls back
 * to product.name last.
 */
export function getAdminDisplayName(product, pref = DEFAULT_ADMIN_NAME_DISPLAY) {
  if (!product || typeof product !== 'object') return '';

  const mode = normalizeAdminNameDisplay(pref);
  const internalName = cleanText(product.internalName);
  const title = cleanText(product.title);
  const commonName = cleanText(product.commonName);
  const name = cleanText(product.name);

  if (mode === 'title') {
    return title || commonName || internalName || name || '';
  }

  if (mode === 'commonName') {
    return commonName || title || internalName || name || '';
  }

  return internalName || title || commonName || name || '';
}

/**
 * Resolves an order item's display name for admin views.
 * For 'title' / 'commonName', prefers resolveOrderItemNames() so verified
 * storefront overrides and size suffixes are preserved.
 * For 'name', prefers product.internalName before falling back to public names.
 */
export function getAdminOrderItemDisplayName(item, product = null, pref = DEFAULT_ADMIN_NAME_DISPLAY) {
  const itemName = cleanText(item?.name);
  if (!product || typeof product !== 'object') {
    return itemName;
  }

  const mode = normalizeAdminNameDisplay(pref);
  const resolved = resolveOrderItemNames(item, product);
  const resolvedTitle = cleanText(resolved?.title);
  const resolvedCommonName = cleanText(resolved?.commonName);

  if (mode === 'name') {
    return (
      cleanText(product.internalName)
      || resolvedCommonName
      || resolvedTitle
      || itemName
      || getAdminDisplayName(product, mode)
    );
  }

  if (mode === 'title') {
    return resolvedTitle || resolvedCommonName || getAdminDisplayName(product, mode);
  }

  return resolvedCommonName || resolvedTitle || getAdminDisplayName(product, mode);
}

/**
 * Admin-only plant search: matches internalName, name, title, commonName, or product ID.
 */
export function matchesAdminPlantSearch(product, query) {
  const q = cleanText(query).toLowerCase();
  if (!q) return true;
  if (!product || typeof product !== 'object') return false;

  const id = product.id !== undefined && product.id !== null ? String(product.id).toLowerCase() : '';
  return (
    cleanText(product.internalName).toLowerCase().includes(q)
    || cleanText(product.name).toLowerCase().includes(q)
    || cleanText(product.title).toLowerCase().includes(q)
    || cleanText(product.commonName).toLowerCase().includes(q)
    || id.includes(q)
  );
}

/**
 * Per-admin preference storage limitation:
 * No server-side per-admin preference store exists. Site settings in AdminSettingsPage
 * are global Firestore settings and must NOT be used for this, so this choice is stored
 * in localStorage scoped to the signed-in admin's browser/device.
 */
export function getAdminNameDisplayStorageKey(user) {
  if (!user || typeof user !== 'object') return null;
  const uid = cleanText(user.uid);
  const email = cleanText(user.email).toLowerCase();
  const identifier = uid || email;
  return identifier ? `${ADMIN_NAME_DISPLAY_STORAGE_PREFIX}${identifier}` : null;
}

function getDefaultStorage() {
  try {
    return typeof globalThis !== 'undefined' ? globalThis.localStorage ?? null : null;
  } catch {
    return null;
  }
}

export function readAdminNameDisplay(user, storage = getDefaultStorage()) {
  const key = getAdminNameDisplayStorageKey(user);
  if (!key || !storage) return DEFAULT_ADMIN_NAME_DISPLAY;

  try {
    return normalizeAdminNameDisplay(storage.getItem(key));
  } catch {
    return DEFAULT_ADMIN_NAME_DISPLAY;
  }
}

export function writeAdminNameDisplay(user, value, storage = getDefaultStorage()) {
  const normalized = normalizeAdminNameDisplay(value);
  const key = getAdminNameDisplayStorageKey(user);
  if (!key || !storage) return normalized;

  try {
    storage.setItem(key, normalized);
  } catch {
    // Ignore storage write errors (e.g. private browsing / quota exceeded)
  }

  return normalized;
}
