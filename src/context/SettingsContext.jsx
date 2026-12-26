import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

const DEFAULT_SETTINGS = {
  showPlantDescription: true,
  promoCodesEnabled: true,
};

const SETTINGS_CACHE_KEY = 'rosary_site_settings_v1';
const SETTINGS_CACHE_TTL_MS = 5 * 60 * 1000;

// Only routes that actually consume live site settings should trigger a
// Firestore one-shot read. Static content pages (/about, /faq, /contact,
// /guides/*, /privacy, /terms, /refund, /shipping, /reviews, /404) stay on
// cached/default settings and never open a Firestore WebChannel stream.
const LIVE_SETTINGS_ROUTE_RE = /^\/($|shop(\/|$)|category(\/|$)|plant(\/|$)|cart(\/|$)|admin(\/|$)|account(\/|$)|orders?(\/|$))/i;

let memorySettingsCache = null;

function readCachedSettings(now = Date.now()) {
  if (memorySettingsCache && now - memorySettingsCache.timestamp < SETTINGS_CACHE_TTL_MS) {
    return memorySettingsCache.data;
  }

  if (typeof localStorage === 'undefined') return null;

  try {
    const raw = localStorage.getItem(SETTINGS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.data && typeof parsed.timestamp === 'number' && now - parsed.timestamp < SETTINGS_CACHE_TTL_MS) {
      const merged = { ...DEFAULT_SETTINGS, ...parsed.data };
      memorySettingsCache = { timestamp: parsed.timestamp, data: merged };
      return merged;
    }
  } catch {
    // Ignore storage read/parse errors and fall back to defaults.
  }

  return null;
}

function writeCachedSettings(data, now = Date.now()) {
  const merged = { ...DEFAULT_SETTINGS, ...(data || {}) };
  memorySettingsCache = { timestamp: now, data: merged };

  if (typeof localStorage === 'undefined') return merged;

  try {
    localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify({ timestamp: now, data: merged }));
  } catch {
    // Ignore quota/private-mode storage errors.
  }

  return merged;
}

const SettingsContext = createContext({
  settings: DEFAULT_SETTINGS,
  setSettings: () => {},
});

export function SettingsProvider({ children }) {
  const location = useLocation();
  const [settings, setSettingsState] = useState(() => readCachedSettings() || DEFAULT_SETTINGS);

  const setSettings = useCallback((nextOrUpdater) => {
    setSettingsState((prev) => {
      const next = typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : nextOrUpdater;
      return writeCachedSettings(next);
    });
  }, []);

  useEffect(() => {
    const pathname = location?.pathname || '/';
    if (!LIVE_SETTINGS_ROUTE_RE.test(pathname)) {
      return undefined;
    }

    const freshCached = readCachedSettings();
    if (freshCached) {
      setSettingsState(freshCached);
      return undefined;
    }

    let cancelled = false;
    const loadSettings = async () => {
      try {
        const { getSettings } = await import('../services/settingsService');
        const nextSettings = await getSettings();
        if (!cancelled) {
          setSettingsState(writeCachedSettings(nextSettings));
        }
      } catch (error) {
        console.error('Failed to load site settings:', error);
      }
    };

    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      const idleId = window.requestIdleCallback(loadSettings, { timeout: 3000 });
      return () => {
        cancelled = true;
        window.cancelIdleCallback(idleId);
      };
    }

    const timeoutId = window.setTimeout(loadSettings, 1500);
    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [location?.pathname]);

  return (
    <SettingsContext.Provider value={{ settings, setSettings }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  return useContext(SettingsContext);
}
