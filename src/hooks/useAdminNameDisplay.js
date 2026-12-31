import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  ADMIN_NAME_DISPLAY_EVENT,
  getAdminNameDisplayStorageKey,
  normalizeAdminNameDisplay,
  readAdminNameDisplay,
  writeAdminNameDisplay,
} from '../utils/adminNameDisplay';

export function useAdminNameDisplay() {
  const { user } = useAuth();
  const uid = user?.uid || '';
  const email = user?.email || '';
  const storageKey = getAdminNameDisplayStorageKey({ uid, email });

  const [nameDisplay, setNameDisplayState] = useState(() =>
    readAdminNameDisplay({ uid, email })
  );

  // Re-read when signed-in admin identity changes
  useEffect(() => {
    setNameDisplayState(readAdminNameDisplay({ uid, email }));
  }, [uid, email]);

  // Sync across tabs ('storage') and within the same tab (custom event)
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const handleStorage = (event) => {
      if (!storageKey) return;
      if (event.key === storageKey || event.key === null) {
        setNameDisplayState(normalizeAdminNameDisplay(event.newValue));
      }
    };

    const handleCustomEvent = (event) => {
      if (event?.detail?.key && storageKey && event.detail.key !== storageKey) {
        return;
      }
      setNameDisplayState(readAdminNameDisplay({ uid, email }));
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener(ADMIN_NAME_DISPLAY_EVENT, handleCustomEvent);

    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener(ADMIN_NAME_DISPLAY_EVENT, handleCustomEvent);
    };
  }, [storageKey, uid, email]);

  const setNameDisplay = useCallback(
    (nextValue) => {
      const normalized = writeAdminNameDisplay({ uid, email }, nextValue);
      setNameDisplayState(normalized);

      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent(ADMIN_NAME_DISPLAY_EVENT, {
            detail: { key: storageKey, value: normalized },
          })
        );
      }
    },
    [storageKey, uid, email]
  );

  return { nameDisplay, setNameDisplay };
}

export default useAdminNameDisplay;
