import { useEffect } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import {
  createCatalogRefreshController,
  getRefreshReasonsForAppState,
} from '../utils/catalogRefresh';
import { CHECKOUT_OUTBOX_KEY } from '../utils/checkoutAttemptOutbox';

function getSafeLocalStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export default function AppLifecycle() {
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    let cancelled = false;
    let appStateHandle = null;
    let resumeHandle = null;

    const refreshController = createCatalogRefreshController({
      target: window,
      storage: getSafeLocalStorage(),
    });

    const refreshCatalog = (reason) => {
      refreshController.requestRefresh(reason);
    };

    const flushCheckoutDiagnostics = () => {
      try {
        // Skip loading checkoutAttemptService (and Firestore) when no outbox items exist.
        const storage = getSafeLocalStorage();
        const hasPendingOutbox = Boolean(storage?.getItem(CHECKOUT_OUTBOX_KEY));
        if (!hasPendingOutbox) return;

        void import('../services/checkoutAttemptService')
          .then(({ flushCheckoutAttemptOutbox }) => flushCheckoutAttemptOutbox(storage))
          .catch((error) => {
            console.warn('Checkout diagnostic retry warning:', error);
          });
      } catch (error) {
        console.warn('Checkout diagnostic retry warning:', error);
      }
    };

    flushCheckoutDiagnostics();
    refreshCatalog('app-open');

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        flushCheckoutDiagnostics();
        refreshCatalog('visible');
      }
    };

    const handleFocus = () => {
      flushCheckoutDiagnostics();
      refreshCatalog('focus');
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('online', flushCheckoutDiagnostics);

    if (Capacitor.isNativePlatform()) {
      CapacitorApp.addListener('appStateChange', (state) => {
        for (const reason of getRefreshReasonsForAppState(state)) {
          refreshCatalog(reason);
        }
      }).then((handle) => {
        if (cancelled) {
          handle.remove();
        } else {
          appStateHandle = handle;
        }
      });

      CapacitorApp.addListener('resume', () => {
        flushCheckoutDiagnostics();
        refreshCatalog('resume');
      }).then((handle) => {
        if (cancelled) {
          handle.remove();
        } else {
          resumeHandle = handle;
        }
      });
    }

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('online', flushCheckoutDiagnostics);
      appStateHandle?.remove();
      resumeHandle?.remove();
    };
  }, []);

  return null;
}
