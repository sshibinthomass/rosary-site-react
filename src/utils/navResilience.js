/**
 * Pure navigation, chunk-recovery, and route-state resilience helpers.
 *
 * Kept free of React / DOM hard dependencies so behavior can be unit-tested
 * directly under `node --test`.
 */

export const CHUNK_RELOAD_GUARD_KEY = 'rph_chunk_reload_guard';
export const BOUNDARY_FAILURE_KEY = 'rph_boundary_failure_count';
const DEFAULT_RELOAD_COOLDOWN_MS = 30_000;
const DEFAULT_FAILURE_WINDOW_MS = 60_000;

const CHUNK_ERROR_PATTERNS = [
  /Failed to fetch dynamically imported module/i,
  /Importing a module script failed/i,
  /error loading dynamically imported module/i,
  /Loading chunk [\w-]+ failed/i,
  /Loading CSS chunk [\w-]+ failed/i,
  /Unable to preload CSS/i,
];

/**
 * Returns true when an error looks like a stale/missing lazy JS or CSS chunk.
 */
export function isChunkLoadError(error) {
  if (!error) return false;
  if (error.name === 'ChunkLoadError') return true;
  const message = typeof error === 'string'
    ? error
    : typeof error.message === 'string'
      ? error.message
      : '';
  return CHUNK_ERROR_PATTERNS.some((pattern) => pattern.test(message));
}

function safeReadJson(storage, key) {
  if (!storage || typeof storage.getItem !== 'function') return null;
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function safeWriteJson(storage, key, value) {
  if (!storage || typeof storage.setItem !== 'function') return false;
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function safeRemove(storage, key) {
  if (!storage || typeof storage.removeItem !== 'function') return;
  try {
    storage.removeItem(key);
  } catch {
    // Ignore storage removal errors in private/restricted browsers.
  }
}

/**
 * Guards against infinite reload loops when a chunk load keeps failing.
 * Allows at most ONE automatic reload for the same URL within `cooldownMs`.
 */
export function shouldAutoReloadOnChunkError({
  storage,
  url,
  now = Date.now(),
  cooldownMs = DEFAULT_RELOAD_COOLDOWN_MS,
} = {}) {
  const normalizedUrl = typeof url === 'string' ? url : '';
  if (!storage || !normalizedUrl) return false;

  const previous = safeReadJson(storage, CHUNK_RELOAD_GUARD_KEY);
  const withinCooldown =
    previous &&
    previous.url === normalizedUrl &&
    typeof previous.timestamp === 'number' &&
    now - previous.timestamp < cooldownMs;

  if (withinCooldown) {
    return false;
  }

  return safeWriteJson(storage, CHUNK_RELOAD_GUARD_KEY, {
    url: normalizedUrl,
    timestamp: now,
    count: 1,
  });
}

/**
 * Records an ErrorBoundary hit for the current URL and returns the total
 * failure count within `windowMs`. Used to escalate recovery to SW + cache clear.
 */
export function recordBoundaryFailure({
  storage,
  url,
  now = Date.now(),
  windowMs = DEFAULT_FAILURE_WINDOW_MS,
} = {}) {
  const normalizedUrl = typeof url === 'string' ? url : '';
  if (!storage) return 1;

  const previous = safeReadJson(storage, BOUNDARY_FAILURE_KEY);
  const sameRecentFailure =
    previous &&
    previous.url === normalizedUrl &&
    typeof previous.timestamp === 'number' &&
    now - previous.timestamp < windowMs;

  const count = sameRecentFailure ? Number(previous.count || 0) + 1 : 1;
  safeWriteJson(storage, BOUNDARY_FAILURE_KEY, {
    url: normalizedUrl,
    timestamp: now,
    count,
  });
  return count;
}

export function getBoundaryFailureCount({
  storage,
  url,
  now = Date.now(),
  windowMs = DEFAULT_FAILURE_WINDOW_MS,
} = {}) {
  if (!storage) return 0;
  const previous = safeReadJson(storage, BOUNDARY_FAILURE_KEY);
  if (!previous) return 0;
  if (typeof url === 'string' && previous.url !== url) return 0;
  if (typeof previous.timestamp !== 'number' || now - previous.timestamp >= windowMs) {
    return 0;
  }
  return Number(previous.count || 0);
}

export function clearResilienceGuards(storage) {
  safeRemove(storage, CHUNK_RELOAD_GUARD_KEY);
  safeRemove(storage, BOUNDARY_FAILURE_KEY);
}

/**
 * Retries a dynamic import up to `retries` times with linear backoff.
 * If the final error is a chunk-load error and `shouldAutoReload` permits it,
 * triggers `onReload()` and returns a never-settling promise so React doesn't
 * flash an error boundary during the navigation reload.
 */
export async function retryDynamicImport(
  importer,
  {
    retries = 2,
    delayMs = 300,
    sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    getStorage = () => (typeof window !== 'undefined' ? window.sessionStorage : null),
    getUrl = () => (typeof window !== 'undefined' ? window.location.href : ''),
    onReload = () => {
      if (typeof window !== 'undefined') window.location.reload();
    },
    now = () => Date.now(),
  } = {}
) {
  let lastError;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await importer();
    } catch (error) {
      lastError = error;
      if (!isChunkLoadError(error) || attempt >= retries) {
        break;
      }
      if (delayMs > 0) {
        await sleep(delayMs * (attempt + 1));
      }
    }
  }

  if (isChunkLoadError(lastError)) {
    const canReload = shouldAutoReloadOnChunkError({
      storage: getStorage(),
      url: getUrl(),
      now: now(),
    });
    if (canReload) {
      try {
        onReload();
        return new Promise(() => {});
      } catch {
        // Fall through and surface the error to ErrorBoundary.
      }
    }
  }

  throw lastError;
}

/**
 * Explicitly unregisters all service workers and deletes Cache Storage entries.
 * Only invoked by user/recovery action after repeated failures — never during
 * normal browsing or background SW updates.
 */
export async function unregisterServiceWorkersAndClearCaches({
  nav = typeof navigator !== 'undefined' ? navigator : null,
  cachesApi = typeof caches !== 'undefined' ? caches : null,
} = {}) {
  const tasks = [];

  if (nav?.serviceWorker && typeof nav.serviceWorker.getRegistrations === 'function') {
    tasks.push(
      nav.serviceWorker
        .getRegistrations()
        .then((registrations) =>
          Promise.allSettled(
            registrations.map((registration) => registration.unregister())
          )
        )
        .catch(() => [])
    );
  }

  if (cachesApi && typeof cachesApi.keys === 'function' && typeof cachesApi.delete === 'function') {
    tasks.push(
      cachesApi
        .keys()
        .then((keys) => Promise.allSettled(keys.map((key) => cachesApi.delete(key))))
        .catch(() => [])
    );
  }

  await Promise.allSettled(tasks);
}

/**
 * Computes navigation target and options for the "Buy now" button.
 *
 * When invoked from inside ProductModal, `replace: true` replaces the modal
 * route entry with `/cart` without calling `navigate(-1)`, avoiding the race
 * where `navigate(-1)` overrides `/cart` and sends the user back to `/shop`.
 */
export function getBuyNowNavigation({ fromModal = false } = {}) {
  return {
    to: '/cart',
    options: {
      state: { checkoutStep: 'details' },
      replace: Boolean(fromModal),
    },
  };
}

/**
 * Returns the ordered history transitions for "Buy now" so the Cart step
 * always sits directly beneath the Delivery Details step:
 * 1. Push/replace into `/cart` with `checkoutStep: 'cart'` (replacing the
 *    modal entry when invoked from ProductModal over `backgroundLocation`).
 * 2. Push `/cart` with `checkoutStep: 'details'` on top.
 *
 * Pressing browser Back, in-page Go back, or the checkout-header Cart button
 * then pops to the Cart step with the item intact, and Forward returns to
 * Delivery Details.
 */
export function getBuyNowHistorySteps({ fromModal = false } = {}) {
  return [
    {
      to: '/cart',
      options: {
        state: { checkoutStep: 'cart' },
        replace: Boolean(fromModal),
      },
    },
    getBuyNowNavigation({ fromModal: false }),
  ];
}

/**
 * Executes the Buy Now navigation sequence using a React Router `navigate` fn.
 */
export function navigateBuyNow(navigate, { fromModal = false } = {}) {
  const steps = getBuyNowHistorySteps({ fromModal });
  for (const step of steps) {
    navigate(step.to, step.options);
  }
  return steps;
}

/**
 * Checks whether a route path points to a plant detail route (`/plant/...`).
 */
export function isPlantDetailPath(path) {
  if (typeof path !== 'string') return false;
  const pathname = path.split(/[?#]/, 1)[0];
  return pathname.startsWith('/plant/') && pathname.length > '/plant/'.length;
}

/**
 * Computes Link navigation props (`state`, `replace`) inside ProductModal.
 * - Plant-to-plant links while a modal is open over `backgroundLocation` swap
 *   the modal in place (replace: true) and preserve `backgroundLocation` so
 *   closing/Back returns straight to the Shop/Home with scroll intact.
 * - Category/guide links navigate normally with no backgroundLocation and no
 *   competing onClose/navigate(-1) call.
 */
export function buildModalLinkNavigation({
  targetPath,
  backgroundLocation,
  product,
} = {}) {
  if (backgroundLocation && isPlantDetailPath(targetPath)) {
    return {
      state: {
        backgroundLocation,
        ...(product ? { product } : {}),
      },
      replace: true,
    };
  }
  return {
    state: undefined,
    replace: false,
  };
}

/**
 * Keys product page state by `requestedId` so a previously viewed plant can
 * never render or be added to the cart under a different plant's URL.
 */
export function resolveProductFetchState({
  requestedId,
  record,
  loading,
  error,
} = {}) {
  const matchesRequested =
    record != null &&
    requestedId != null &&
    String(record.id) === String(requestedId);

  if (loading && !matchesRequested) {
    return { status: 'loading', product: null, error: null };
  }

  if (matchesRequested && record.data != null) {
    return { status: 'ready', product: record.data, error: null };
  }

  if (error) {
    return { status: 'error', product: null, error };
  }

  if (loading) {
    return { status: 'loading', product: null, error: null };
  }

  if (matchesRequested && record.data == null) {
    return { status: 'not_found', product: null, error: null };
  }

  return { status: 'loading', product: null, error: null };
}

/**
 * Chooses how InstaReviewsPage should exit (close, finish, or back button)
 * without pushing a duplicate `/reviews` entry that traps Back in a loop.
 */
export function getInstaReviewsExitAction({
  locationState,
  historyIdx,
  historyLength,
  referrer,
  origin,
  defaultPath = '/reviews',
} = {}) {
  const candidateFrom =
    typeof locationState?.from === 'string' && locationState.from.startsWith('/')
      ? locationState.from
      : defaultPath;

  const arrivedFromAppState = Boolean(locationState?.from);
  const hasRouterHistory = typeof historyIdx === 'number' && historyIdx > 0;
  const hasSameOriginReferrer =
    Boolean(referrer && origin && referrer.startsWith(origin)) &&
    typeof historyLength === 'number' &&
    historyLength > 1;

  if (arrivedFromAppState || hasRouterHistory || hasSameOriginReferrer) {
    return { type: 'back' };
  }

  return { type: 'replace', to: candidateFrom };
}

/**
 * Firestore rules only allow reading a product doc when it exists and is
 * available (`resource.data.available == true`), so a missing or hidden
 * plant rejects with permission-denied instead of returning a non-existent
 * snapshot. That is a true "not found" for a public visitor, not a
 * connection error worth a Retry button.
 */
export function isProductReadPermissionDenied(error) {
  const code = typeof error?.code === 'string' ? error.code.trim() : '';
  return code === 'permission-denied' || code === 'firestore/permission-denied';
}
