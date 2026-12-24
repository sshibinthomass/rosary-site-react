import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { isTrackableVisitorPath } from '../utils/visitorTrackingModel';
import { getDefaultVisitorTracker } from '../services/visitorTrackingService';

export default function VisitorTracker() {
  const location = useLocation();

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const tracker = getDefaultVisitorTracker();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void tracker.flush();
      }
    };
    const handlePageHide = () => {
      void tracker.flush();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const pathname = location.pathname || '/';
    if (!isTrackableVisitorPath(pathname)) return undefined;

    const tracker = getDefaultVisitorTracker();
    // Wait briefly so react-helmet-async updates document.title for lazy/product pages
    const recordTimer = window.setTimeout(() => {
      const recorded = tracker.trackPageView({
        path: pathname,
        search: location.search || '',
        title: document.title || '',
      });
      if (recorded) {
        void tracker.flush();
      }
    }, 450);

    return () => {
      window.clearTimeout(recordTimer);
    };
  }, [location.pathname, location.search]);

  return null;
}
