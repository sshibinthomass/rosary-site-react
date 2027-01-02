import { useEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

export default function ScrollToTop() {
  const { pathname, hash, state } = useLocation();
  const action = useNavigationType();

  useEffect(() => {
    // If the user is navigating back (e.g. closing a modal), let the browser natively restore scroll
    if (action === 'POP') {
      return undefined;
    }

    // If explicit preventScroll is passed or we're opening a modal via backgroundLocation
    if (state && (state.preventScroll || state.backgroundLocation)) {
      return undefined;
    }

    if (hash) {
      const targetId = decodeURIComponent(hash.slice(1));
      let attempts = 0;
      let timerId = null;

      const tryScroll = () => {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: 'auto', block: 'start' });
          return;
        }
        attempts += 1;
        if (attempts < 20) {
          timerId = window.setTimeout(tryScroll, 50);
        }
      };

      tryScroll();
      return () => {
        if (timerId !== null) window.clearTimeout(timerId);
      };
    }

    window.scrollTo(0, 0);
    return undefined;
  }, [pathname, hash, state, action]);

  return null;
}
