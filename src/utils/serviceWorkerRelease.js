const RELEASE_STORAGE_KEY = 'rosary-service-worker-release';
const LAST_CHECK_STORAGE_KEY = 'rosary-service-worker-last-checked';
const DEFAULT_THROTTLE_MS = 10 * 60 * 1000;

export async function digestServiceWorkerSource(source) {
  const bytes = new TextEncoder().encode(source);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function checkForServiceWorkerRelease({
  serviceWorker,
  storage,
  sessionStorage = typeof globalThis.sessionStorage !== 'undefined' ? globalThis.sessionStorage : null,
  throttleMs = DEFAULT_THROTTLE_MS,
  fetcher = globalThis.fetch,
  digestSource = digestServiceWorkerSource,
  now = Date.now,
}) {
  const currentTime = now();
  if (serviceWorker.controller && sessionStorage && throttleMs > 0) {
    const lastCheckedRaw = sessionStorage.getItem(LAST_CHECK_STORAGE_KEY);
    const lastChecked = Number(lastCheckedRaw);
    if (lastCheckedRaw !== null && Number.isFinite(lastChecked) && currentTime - lastChecked < throttleMs) {
      return { updated: false, throttled: true };
    }
  }

  const response = await fetcher(`/sw.js?check=${currentTime}`, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`Service worker check failed with status ${response.status}`);
  }

  if (sessionStorage) {
    sessionStorage.setItem(LAST_CHECK_STORAGE_KEY, String(currentTime));
  }

  const fingerprint = await digestSource(await response.text());
  const storedFingerprint = storage.getItem(RELEASE_STORAGE_KEY);

  if (storedFingerprint === fingerprint && serviceWorker.controller) {
    return { updated: false };
  }

  const releaseUrl = `/sw.js?release=${encodeURIComponent(fingerprint)}`;
  const registration = await serviceWorker.register(releaseUrl);
  storage.setItem(RELEASE_STORAGE_KEY, fingerprint);

  return { updated: true, registration };
}
