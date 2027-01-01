import { createContext, useContext, useEffect, useState, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import { ADMIN_EMAILS } from '../config/constants';
import { getGoogleSignInStrategy } from '../utils/nativeAppSupport';
import { getNativeGoogleCredentialTokens, getNativeGoogleSignInErrorMessage } from '../utils/nativeGoogleAuth';
import { getWebGoogleSignInMethod, shouldFallbackToRedirect } from '../utils/webGoogleAuth';
import {
  hasPersistedFirebaseAuthHint,
  isPopupCancelledByUser,
  setAuthSessionHint,
  shouldFallbackToRedirectWithoutCancel,
} from '../utils/cartAuthHelpers';

const AuthContext = createContext(null);
let firebaseAuthApiPromise = null;

async function loadFirebaseAuthApi() {
  if (!firebaseAuthApiPromise) {
    firebaseAuthApiPromise = Promise.all([
      import('firebase/auth'),
      import('../config/firebaseAuth'),
    ]).then(([authApi, firebaseConfig]) => ({
      auth: firebaseConfig.auth,
      googleProvider: firebaseConfig.googleProvider,
      GoogleAuthProvider: authApi.GoogleAuthProvider,
      getRedirectResult: authApi.getRedirectResult,
      onAuthStateChanged: authApi.onAuthStateChanged,
      signInWithCredential: authApi.signInWithCredential,
      signInWithPopup: authApi.signInWithPopup,
      signInWithRedirect: authApi.signInWithRedirect,
      signOut: authApi.signOut,
    }));
  }

  return firebaseAuthApiPromise;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authPending, setAuthPending] = useState(() => {
    if (typeof window === 'undefined') return false;
    const pathname = window.location.pathname;
    const immediateRoute =
      /^\/(account|admin|orders|order|care)(\/|\.html|$)/.test(pathname)
      || /^\/(cart|wishlist)(\/|\.html|$)/.test(pathname);
    return immediateRoute || hasPersistedFirebaseAuthHint(window);
  });
  const [isAdmin, setIsAdmin] = useState(false);
  const loggingInRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe = null;

    const initializeAuth = async () => {
      if (!cancelled) setAuthPending(true);
      try {
        const { auth, getRedirectResult, onAuthStateChanged } = await loadFirebaseAuthApi();
        if (cancelled) return;

        getRedirectResult(auth)
          .then((result) => {
            console.log('Redirect result:', result);
            if (result?.user) {
              console.log('Redirect user found:', result.user.email);
              sessionStorage.setItem('isFreshLogin', 'true');
              setAuthSessionHint(true);
              setUser(result.user);
              setIsAdmin(ADMIN_EMAILS.includes(result.user.email));
            }
          })
          .catch((error) => {
            console.error('Redirect result error:', error);
          });

        unsubscribe = onAuthStateChanged(auth, (currentUser) => {
          console.log('Auth state changed:', currentUser ? `User: ${currentUser.email}` : 'No user');
          setAuthSessionHint(Boolean(currentUser));
          if (currentUser && loggingInRef.current) {
            sessionStorage.setItem('isFreshLogin', 'true');
            loggingInRef.current = false;
          }
          setUser(currentUser);
          setIsAdmin(ADMIN_EMAILS.includes(currentUser?.email));
          setLoading(false);
          setAuthPending(false);
        });
      } catch (error) {
        console.error('Failed to initialize auth:', error);
        if (!cancelled) {
          setLoading(false);
          setAuthPending(false);
        }
      }
    };

    const scheduleAuth = () => {
      if (typeof window === 'undefined') {
        initializeAuth();
        return () => {};
      }

      let authStarted = false;
      let timeoutId = null;
      const pathname = window.location.pathname;
      const shouldLoadImmediately =
        /^\/(account|admin|orders|order|care)(\/|\.html|$)/.test(pathname)
        || /^\/(cart|wishlist)(\/|\.html|$)/.test(pathname)
        || hasPersistedFirebaseAuthHint(window);
      const startAuth = () => {
        if (authStarted) return;
        authStarted = true;
        if (timeoutId) window.clearTimeout(timeoutId);
        initializeAuth();
      };

      if (shouldLoadImmediately) {
        startAuth();
        return () => {};
      }

      // Non-blocking IndexedDB check for browsers where Firebase persisted auth only in IDB
      if (typeof window.indexedDB?.databases === 'function') {
        window.indexedDB.databases()
          .then((dbs) => {
            if (cancelled || authStarted) return;
            if (Array.isArray(dbs) && dbs.some((dbInfo) => dbInfo?.name === 'firebaseLocalStorageDb')) {
              startAuth();
            }
          })
          .catch(() => {});
      }

      window.addEventListener('pointerdown', startAuth, { once: true, passive: true });
      window.addEventListener('keydown', startAuth, { once: true });
      window.addEventListener('wheel', startAuth, { once: true, passive: true });
      window.addEventListener('touchstart', startAuth, { once: true, passive: true });
      timeoutId = window.setTimeout(startAuth, 10000);

      return () => {
        if (timeoutId) window.clearTimeout(timeoutId);
        window.removeEventListener('pointerdown', startAuth);
        window.removeEventListener('keydown', startAuth);
        window.removeEventListener('wheel', startAuth);
        window.removeEventListener('touchstart', startAuth);
      };
    };

    const cancelScheduledAuth = scheduleAuth();

    return () => {
      cancelled = true;
      cancelScheduledAuth();
      if (unsubscribe) unsubscribe();
    };
  }, []);

  const signInWithGoogle = async () => {
    let authApi;
    const strategy = getGoogleSignInStrategy(Capacitor);
    let attemptedRedirect = false;

    try {
      authApi = await loadFirebaseAuthApi();
      const {
        auth,
        googleProvider,
        GoogleAuthProvider,
        signInWithCredential,
        signInWithPopup,
        signInWithRedirect,
      } = authApi;

      loggingInRef.current = true;
      if (strategy === 'native') {
        const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
        const nativeResult = await FirebaseAuthentication.signInWithGoogle({
          skipNativeAuth: true,
          scopes: ['email', 'profile'],
        });
        const { idToken, accessToken } = getNativeGoogleCredentialTokens(nativeResult);
        const credential = GoogleAuthProvider.credential(idToken, accessToken);
        const result = await signInWithCredential(auth, credential);
        sessionStorage.setItem('isFreshLogin', 'true');
        loggingInRef.current = false;
        setUser(result.user);
        setIsAdmin(ADMIN_EMAILS.includes(result.user?.email));
        return result;
      }

      if (getWebGoogleSignInMethod() === 'redirect') {
        attemptedRedirect = true;
        console.log('Popup sign-in unavailable; using redirect...');
        sessionStorage.setItem('isFreshLogin', 'true');
        await signInWithRedirect(auth, googleProvider);
        return;
      }

      // Try popup first (works better on desktop & bypasses tracking prevention)
      const result = await signInWithPopup(auth, googleProvider);
      // Popup success - manually set user state if listener lags
      console.log('Popup success:', result.user.email);
      setUser(result.user);
    } catch (error) {
      console.error('Google sign-in error:', error);

      // Never redirect when the user simply closed or cancelled the popup.
      if (isPopupCancelledByUser(error)) {
        loggingInRef.current = false;
        throw error;
      }

      // Only fall back to redirect when popup is genuinely blocked or unavailable
      if (
        strategy !== 'native'
        && !attemptedRedirect
        && shouldFallbackToRedirectWithoutCancel(error, shouldFallbackToRedirect)
      ) {
        try {
          const { auth, googleProvider, signInWithRedirect } = authApi || await loadFirebaseAuthApi();
          console.log('Falling back to redirect...');
          sessionStorage.setItem('isFreshLogin', 'true');
          await signInWithRedirect(auth, googleProvider);
        } catch (redirectError) {
          console.error('Redirect also failed:', redirectError);
          loggingInRef.current = false;
          throw redirectError;
        }
      } else {
        loggingInRef.current = false;
        alert(`Sign-in failed: ${getNativeGoogleSignInErrorMessage(error)}`);
        throw error;
      }
    }
  };

  const logout = async () => {
    try {
      const { auth, signOut } = await loadFirebaseAuthApi();
      await signOut(auth);
      if (getGoogleSignInStrategy(Capacitor) === 'native') {
        const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication');
        await FirebaseAuthentication.signOut().catch((error) => {
          console.warn('Native sign-out warning:', error);
        });
      }
      setAuthSessionHint(false);
      setUser(null);
      setIsAdmin(false);
      setAuthPending(false);
    } catch (error) {
      console.error('Logout error:', error);
      throw error;
    }
  };

  const value = {
    user,
    loading,
    authPending,
    isAdmin,
    signInWithGoogle,
    logout
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export default AuthContext;
