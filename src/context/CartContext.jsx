import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { normalizeStoredCartItems, withStorefrontProductTitle } from '../utils/productPresentation';
import { trackAddToCart } from '../utils/analytics';
import {
  computeMergedCart,
  computeMergedWishlist,
  getEffectiveProductPrice,
} from '../utils/cartAuthHelpers';

const CartContext = createContext(null);
let cartServicePromise = null;
let wishlistServicePromise = null;

function loadCartService() {
  if (!cartServicePromise) {
    cartServicePromise = import('../services/cartService');
  }

  return cartServicePromise;
}

function loadWishlistService() {
  if (!wishlistServicePromise) {
    wishlistServicePromise = import('../services/wishlistService');
  }

  return wishlistServicePromise;
}

// LocalStorage keys
const LOCAL_CART_KEY = 'rosary_guest_cart';
const LOCAL_WISHLIST_KEY = 'rosary_guest_wishlist';
export const CART_ITEM_ADDED_EVENT = 'rph:cart-item-added';

function notifyCartItemAdded(product) {
  if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
  try {
    window.dispatchEvent(new CustomEvent(CART_ITEM_ADDED_EVENT, { detail: { productId: product?.id } }));
  } catch {
    // Ignore CustomEvent failures in restricted environments.
  }
}

// Helper functions for localStorage (read-only normalization; stored docs unchanged)
const getLocalCart = () => {
  try {
    const data = localStorage.getItem(LOCAL_CART_KEY);
    return data ? normalizeStoredCartItems(JSON.parse(data)) : [];
  } catch {
    return [];
  }
};

const setLocalCart = (cart) => {
  try {
    localStorage.setItem(LOCAL_CART_KEY, JSON.stringify(cart));
  } catch (e) {
    console.error('Error saving cart to localStorage:', e);
  }
};

const getLocalWishlist = () => {
  try {
    const data = localStorage.getItem(LOCAL_WISHLIST_KEY);
    return data ? normalizeStoredCartItems(JSON.parse(data)) : [];
  } catch {
    return [];
  }
};

const setLocalWishlist = (wishlist) => {
  try {
    localStorage.setItem(LOCAL_WISHLIST_KEY, JSON.stringify(wishlist));
  } catch (e) {
    console.error('Error saving wishlist to localStorage:', e);
  }
};

const clearLocalData = () => {
  try {
    localStorage.removeItem(LOCAL_CART_KEY);
    localStorage.removeItem(LOCAL_WISHLIST_KEY);
  } catch {
    // Ignore storage removal errors
  }
};

function toCloudProduct(item) {
  return {
    ...item,
    id: item.productId || item.id,
    name: item.name,
    price: item.price,
    imageUrl: item.imageUrl,
    category: item.category,
  };
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within CartProvider');
  }
  return context;
}

export function CartProvider({ children }) {
  const { user, authPending } = useAuth();
  const { success } = useToast();
  const [cart, setCart] = useState(() => getLocalCart());
  const [wishlist, setWishlist] = useState(() => getLocalWishlist());
  const [cartLoading, setCartLoading] = useState(false);
  const [showMergeDialog, setShowMergeDialog] = useState(false);
  const [pendingCloudData, setPendingCloudData] = useState({ cart: [], wishlist: [] });
  const [mergeBusy, setMergeBusy] = useState(false);
  const [mergeError, setMergeError] = useState('');

  const userUid = user?.uid || null;
  const previousUidRef = useRef(null);
  const activeUidRef = useRef(userUid);
  const sessionEpochRef = useRef(0);
  const mergeActionRef = useRef(false);
  const mergeHadErrorRef = useRef(false);
  const queuedActionsRef = useRef([]);

  activeUidRef.current = userUid;

  const isSessionCurrent = useCallback((uid, epoch) => (
    activeUidRef.current === uid && sessionEpochRef.current === epoch
  ), []);

  const resetMergeState = useCallback(() => {
    setShowMergeDialog(false);
    setPendingCloudData({ cart: [], wishlist: [] });
    setMergeError('');
    setMergeBusy(false);
    mergeActionRef.current = false;
    mergeHadErrorRef.current = false;
  }, []);

  const syncLocalToCloud = useCallback(async (uid, epoch, localCart, localWishlist) => {
    if (!uid || !isSessionCurrent(uid, epoch)) return false;

    const [cartService, wishlistService] = await Promise.all([
      loadCartService(),
      loadWishlistService()
    ]);

    for (const item of localCart) {
      if (!isSessionCurrent(uid, epoch)) return false;
      await cartService.setCartItem(uid, toCloudProduct(item), item.quantity || 1);
    }

    for (const item of localWishlist) {
      if (!isSessionCurrent(uid, epoch)) return false;
      await wishlistService.addToWishlist(uid, toCloudProduct(item));
    }

    if (!isSessionCurrent(uid, epoch)) return false;

    const [newCart, newWishlist] = await Promise.all([
      cartService.getCart(uid),
      wishlistService.getWishlist(uid)
    ]);

    if (!isSessionCurrent(uid, epoch)) return false;

    setCart(normalizeStoredCartItems(newCart));
    setWishlist(normalizeStoredCartItems(newWishlist));
    return true;
  }, [isSessionCurrent]);

  const handleUserLogin = useCallback(async (uid, epoch) => {
    if (!uid) return;
    setCartLoading(true);
    try {
      const [cartService, wishlistService] = await Promise.all([
        loadCartService(),
        loadWishlistService()
      ]);

      if (!isSessionCurrent(uid, epoch)) return;

      const [rawCloudCart, rawCloudWishlist] = await Promise.all([
        cartService.getCart(uid),
        wishlistService.getWishlist(uid)
      ]);

      if (!isSessionCurrent(uid, epoch)) return;

      const cloudCart = normalizeStoredCartItems(rawCloudCart);
      const cloudWishlist = normalizeStoredCartItems(rawCloudWishlist);

      const localCart = getLocalCart();
      const localWishlist = getLocalWishlist();

      const hasLocalData = localCart.length > 0 || localWishlist.length > 0;
      const hasCloudData = cloudCart.length > 0 || cloudWishlist.length > 0;

      if (hasLocalData && hasCloudData) {
        setPendingCloudData({ cart: cloudCart, wishlist: cloudWishlist });
        setMergeError('');
        setShowMergeDialog(true);
      } else if (hasLocalData && !hasCloudData) {
        const synced = await syncLocalToCloud(uid, epoch, localCart, localWishlist);
        if (synced && isSessionCurrent(uid, epoch)) {
          clearLocalData();
        }
      } else {
        setCart(cloudCart);
        setWishlist(cloudWishlist);
        clearLocalData();
      }
    } catch (error) {
      if (!isSessionCurrent(uid, epoch)) return;
      console.error('Error handling login:', error);
      // Fall back to local data on error
      setCart(getLocalCart());
      setWishlist(getLocalWishlist());
    } finally {
      if (isSessionCurrent(uid, epoch)) {
        setCartLoading(false);
      }
    }
  }, [isSessionCurrent, syncLocalToCloud]);

  // Handle login, logout, and A -> B account switch keyed on user?.uid
  useEffect(() => {
    const prevUid = previousUidRef.current;
    const nextUid = userUid;

    if (prevUid === nextUid) {
      return;
    }

    sessionEpochRef.current += 1;
    const currentEpoch = sessionEpochRef.current;
    previousUidRef.current = nextUid;
    resetMergeState();

    if (prevUid !== null && nextUid !== null) {
      // Account switch A -> B: clear A's in-memory state first before loading B
      setCart([]);
      setWishlist([]);
      handleUserLogin(nextUid, currentEpoch);
    } else if (prevUid === null && nextUid !== null) {
      // Guest -> login
      handleUserLogin(nextUid, currentEpoch);
    } else {
      // Logout -> restore guest localStorage state
      setCart(getLocalCart());
      setWishlist(getLocalWishlist());
      setCartLoading(false);
    }
  }, [userUid, handleUserLogin, resetMergeState]);

  // Merge dialog handlers
  const handleKeepLocal = async () => {
    const uid = activeUidRef.current;
    if (!uid || mergeActionRef.current) return;

    const epoch = sessionEpochRef.current;
    mergeActionRef.current = true;
    setMergeBusy(true);
    setMergeError('');

    try {
      const localCart = getLocalCart();
      const localWishlist = getLocalWishlist();
      const localCartIds = new Set(localCart.map(item => item.productId));
      const localWishlistIds = new Set(localWishlist.map(item => item.productId));

      const [cartService, wishlistService] = await Promise.all([
        loadCartService(),
        loadWishlistService()
      ]);

      if (!isSessionCurrent(uid, epoch)) return;

      // Safe ordering: upsert ALL local items first (exact overwrite, no increment)
      // so a mid-way failure never leaves the cloud wiped empty without local data synced.
      for (const item of localCart) {
        if (!isSessionCurrent(uid, epoch)) return;
        await cartService.setCartItem(uid, toCloudProduct(item), item.quantity || 1);
      }

      for (const item of localWishlist) {
        if (!isSessionCurrent(uid, epoch)) return;
        await wishlistService.addToWishlist(uid, toCloudProduct(item));
      }

      if (!isSessionCurrent(uid, epoch)) return;

      // Only after local items are safely written, remove cloud-only items
      // from BOTH cart and wishlist.
      const [currentCloudCart, currentCloudWishlist] = await Promise.all([
        cartService.getCart(uid),
        wishlistService.getWishlist(uid)
      ]);

      if (!isSessionCurrent(uid, epoch)) return;

      for (const cloudItem of currentCloudCart) {
        if (!isSessionCurrent(uid, epoch)) return;
        if (!localCartIds.has(cloudItem.productId)) {
          await cartService.removeFromCart(uid, cloudItem.productId);
        }
      }

      for (const cloudItem of currentCloudWishlist) {
        if (!isSessionCurrent(uid, epoch)) return;
        if (!localWishlistIds.has(cloudItem.productId)) {
          await wishlistService.removeFromWishlist(uid, cloudItem.productId);
        }
      }

      const [newCart, newWishlist] = await Promise.all([
        cartService.getCart(uid),
        wishlistService.getWishlist(uid)
      ]);

      if (!isSessionCurrent(uid, epoch)) return;

      setCart(normalizeStoredCartItems(newCart));
      setWishlist(normalizeStoredCartItems(newWishlist));
      clearLocalData();
      resetMergeState();
      success('Using your browser cart!');
    } catch (error) {
      if (!isSessionCurrent(uid, epoch)) return;
      console.error('Error keeping local cart:', error);
      mergeHadErrorRef.current = true;
      setMergeError('Could not update your account list right now. Nothing on this phone was lost — please try again.');
    } finally {
      if (isSessionCurrent(uid, epoch)) {
        mergeActionRef.current = false;
        setMergeBusy(false);
      }
    }
  };

  const handleKeepCloud = async () => {
    const uid = activeUidRef.current;
    if (!uid || mergeActionRef.current) return;

    const epoch = sessionEpochRef.current;
    mergeActionRef.current = true;
    setMergeBusy(true);
    setMergeError('');

    try {
      let nextCart = pendingCloudData.cart;
      let nextWishlist = pendingCloudData.wishlist;

      // If an earlier merge action failed mid-way, re-fetch fresh cloud data
      // instead of applying a potentially stale snapshot.
      if (mergeHadErrorRef.current) {
        const [cartService, wishlistService] = await Promise.all([
          loadCartService(),
          loadWishlistService()
        ]);
        const [rawCart, rawWishlist] = await Promise.all([
          cartService.getCart(uid),
          wishlistService.getWishlist(uid)
        ]);
        if (!isSessionCurrent(uid, epoch)) return;
        nextCart = normalizeStoredCartItems(rawCart);
        nextWishlist = normalizeStoredCartItems(rawWishlist);
      }

      if (!isSessionCurrent(uid, epoch)) return;

      setCart(nextCart);
      setWishlist(nextWishlist);
      clearLocalData();
      resetMergeState();
      success('Using your account cart!');
    } catch (error) {
      if (!isSessionCurrent(uid, epoch)) return;
      console.error('Error keeping cloud cart:', error);
      setMergeError('Could not load your account list right now. Please try again.');
    } finally {
      if (isSessionCurrent(uid, epoch)) {
        mergeActionRef.current = false;
        setMergeBusy(false);
      }
    }
  };

  const handleMergeBoth = async () => {
    const uid = activeUidRef.current;
    if (!uid || mergeActionRef.current) return;

    const epoch = sessionEpochRef.current;
    mergeActionRef.current = true;
    setMergeBusy(true);
    setMergeError('');

    try {
      const localCart = getLocalCart();
      const localWishlist = getLocalWishlist();
      const cloudCart = pendingCloudData.cart;
      const cloudWishlist = pendingCloudData.wishlist;

      const mergedCart = computeMergedCart(cloudCart, localCart);
      const mergedWishlist = computeMergedWishlist(cloudWishlist, localWishlist);
      const cloudCartById = new Map(cloudCart.map(item => [item.productId, item]));
      const cloudWishlistIds = new Set(cloudWishlist.map(item => item.productId));

      const [cartService, wishlistService] = await Promise.all([
        loadCartService(),
        loadWishlistService()
      ]);

      if (!isSessionCurrent(uid, epoch)) return;

      // Write new local cart items AND duplicate items whose summed quantity increased
      for (const item of mergedCart) {
        if (!isSessionCurrent(uid, epoch)) return;
        const existing = cloudCartById.get(item.productId);
        if (!existing || (existing.quantity || 1) !== item.quantity) {
          await cartService.setCartItem(uid, toCloudProduct(item), item.quantity);
        }
      }

      // Write local-only wishlist items
      for (const item of mergedWishlist) {
        if (!isSessionCurrent(uid, epoch)) return;
        if (!cloudWishlistIds.has(item.productId)) {
          await wishlistService.addToWishlist(uid, toCloudProduct(item));
        }
      }

      if (!isSessionCurrent(uid, epoch)) return;

      const [newCart, newWishlist] = await Promise.all([
        cartService.getCart(uid),
        wishlistService.getWishlist(uid)
      ]);

      if (!isSessionCurrent(uid, epoch)) return;

      setCart(normalizeStoredCartItems(newCart));
      setWishlist(normalizeStoredCartItems(newWishlist));
      clearLocalData();
      resetMergeState();
      success('Carts merged!');
    } catch (error) {
      if (!isSessionCurrent(uid, epoch)) return;
      console.error('Error merging carts:', error);
      mergeHadErrorRef.current = true;
      setMergeError('Could not merge your lists right now. Nothing on this phone was lost — please try again.');
    } finally {
      if (isSessionCurrent(uid, epoch)) {
        mergeActionRef.current = false;
        setMergeBusy(false);
      }
    }
  };

  const executeAddToCart = useCallback(async (uid, epoch, product, quantity = 1) => {
    const normalizedProduct = withStorefrontProductTitle(product);
    const effectivePrice = getEffectiveProductPrice(normalizedProduct);
    const productData = {
      ...normalizedProduct,
      productId: product.id,
      price: effectivePrice,
      imageUrl: product.imageUrl,
      quantity
    };

    if (uid) {
      try {
        const { addToCart: addToCartService } = await loadCartService();
        const savedItem = await addToCartService(uid, normalizedProduct, quantity);
        if (!isSessionCurrent(uid, epoch)) return;
        const reconciledPrice = savedItem?.price ?? effectivePrice;
        setCart(prev => {
          const existing = prev.find(item => item.productId === product.id);
          if (existing) {
            return prev.map(item =>
              item.productId === product.id
                ? { ...item, price: reconciledPrice, quantity: (item.quantity || 1) + quantity }
                : item
            );
          }
          return [...prev, { ...productData, price: reconciledPrice }];
        });
        trackAddToCart({ ...productData, price: reconciledPrice }, quantity);
        success(`${productData.name} added to cart!`);
        notifyCartItemAdded(productData);
      } catch (error) {
        console.error('Error adding to cart:', error);
        throw error;
      }
    } else {
      setCart(prev => {
        const existing = prev.find(item => item.productId === product.id);
        let newCart;
        if (existing) {
          newCart = prev.map(item =>
            item.productId === product.id
              ? { ...item, price: effectivePrice, quantity: (item.quantity || 1) + quantity }
              : item
          );
        } else {
          newCart = [...prev, productData];
        }
        setLocalCart(newCart);
        return newCart;
      });
      trackAddToCart(productData, quantity);
      success(`${productData.name} added to cart!`);
      notifyCartItemAdded(productData);
    }
  }, [isSessionCurrent, success]);

  const executeAddToWishlist = useCallback(async (uid, epoch, product) => {
    const normalizedProduct = withStorefrontProductTitle(product);
    const effectivePrice = getEffectiveProductPrice(normalizedProduct);
    const productData = {
      ...normalizedProduct,
      productId: product.id,
      price: effectivePrice,
      imageUrl: product.imageUrl,
      addedAt: new Date().toISOString()
    };

    if (uid) {
      try {
        const { addToWishlist: addToWishlistService } = await loadWishlistService();
        const savedItem = await addToWishlistService(uid, normalizedProduct);
        if (!isSessionCurrent(uid, epoch)) return;
        const reconciledPrice = savedItem?.price ?? effectivePrice;
        setWishlist(prev => {
          if (prev.find(item => item.productId === product.id)) {
            return prev;
          }
          return [...prev, { ...productData, price: reconciledPrice }];
        });
        success(`${productData.name} added to wishlist!`);
      } catch (error) {
        console.error('Error adding to wishlist:', error);
        throw error;
      }
    } else {
      setWishlist(prev => {
        if (prev.find(item => item.productId === product.id)) {
          return prev;
        }
        const newWishlist = [...prev, productData];
        setLocalWishlist(newWishlist);
        return newWishlist;
      });
      success(`${productData.name} added to wishlist!`);
    }
  }, [isSessionCurrent, success]);

  // Flush any add-to-cart/wishlist actions queued while auth was resolving
  useEffect(() => {
    if (authPending) return;
    if (queuedActionsRef.current.length === 0) return;

    const pending = queuedActionsRef.current.splice(0, queuedActionsRef.current.length);
    const uid = activeUidRef.current;
    const epoch = sessionEpochRef.current;

    pending.forEach((action) => {
      if (action.type === 'cart') {
        executeAddToCart(uid, epoch, action.product, action.quantity)
          .then(action.resolve, action.reject);
      } else if (action.type === 'wishlist') {
        executeAddToWishlist(uid, epoch, action.product)
          .then(action.resolve, action.reject);
      }
    });
  }, [authPending, executeAddToCart, executeAddToWishlist]);

  const addToCart = useCallback((product, quantity = 1) => {
    if (authPending) {
      return new Promise((resolve, reject) => {
        queuedActionsRef.current.push({ type: 'cart', product, quantity, resolve, reject });
      });
    }
    return executeAddToCart(activeUidRef.current, sessionEpochRef.current, product, quantity);
  }, [authPending, executeAddToCart]);

  const removeFromCart = useCallback(async (productId) => {
    const uid = activeUidRef.current;
    const epoch = sessionEpochRef.current;
    if (uid) {
      try {
        const { removeFromCart: removeFromCartService } = await loadCartService();
        await removeFromCartService(uid, productId);
        if (!isSessionCurrent(uid, epoch)) return;
        setCart(prev => prev.filter(item => item.productId !== productId));
      } catch (error) {
        console.error('Error removing from cart:', error);
        throw error;
      }
    } else {
      setCart(prev => {
        const newCart = prev.filter(item => item.productId !== productId);
        setLocalCart(newCart);
        return newCart;
      });
    }
  }, [isSessionCurrent]);

  const updateQuantity = useCallback(async (productId, quantity) => {
    if (quantity < 1) {
      return removeFromCart(productId);
    }

    const uid = activeUidRef.current;
    const epoch = sessionEpochRef.current;
    if (uid) {
      try {
        const { updateCartQuantity: updateCartQuantityService } = await loadCartService();
        await updateCartQuantityService(uid, productId, quantity);
        if (!isSessionCurrent(uid, epoch)) return;
        setCart(prev => prev.map(item =>
          item.productId === productId ? { ...item, quantity } : item
        ));
      } catch (error) {
        console.error('Error updating quantity:', error);
        throw error;
      }
    } else {
      setCart(prev => {
        const newCart = prev.map(item =>
          item.productId === productId ? { ...item, quantity } : item
        );
        setLocalCart(newCart);
        return newCart;
      });
    }
  }, [isSessionCurrent, removeFromCart]);

  const clearCart = useCallback(async () => {
    const uid = activeUidRef.current;
    const epoch = sessionEpochRef.current;
    if (uid) {
      try {
        const { clearCart: clearCartService } = await loadCartService();
        await clearCartService(uid);
        if (!isSessionCurrent(uid, epoch)) return;
        setCart([]);
      } catch (error) {
        console.error('Error clearing cart:', error);
        throw error;
      }
    } else {
      setCart([]);
      setLocalCart([]);
    }
  }, [isSessionCurrent]);

  const addToWishlist = useCallback((product) => {
    if (authPending) {
      return new Promise((resolve, reject) => {
        queuedActionsRef.current.push({ type: 'wishlist', product, resolve, reject });
      });
    }
    return executeAddToWishlist(activeUidRef.current, sessionEpochRef.current, product);
  }, [authPending, executeAddToWishlist]);

  const removeFromWishlist = useCallback(async (productId) => {
    const uid = activeUidRef.current;
    const epoch = sessionEpochRef.current;
    if (uid) {
      try {
        const { removeFromWishlist: removeFromWishlistService } = await loadWishlistService();
        await removeFromWishlistService(uid, productId);
        if (!isSessionCurrent(uid, epoch)) return;
        setWishlist(prev => prev.filter(item => item.productId !== productId));
      } catch (error) {
        console.error('Error removing from wishlist:', error);
        throw error;
      }
    } else {
      setWishlist(prev => {
        const newWishlist = prev.filter(item => item.productId !== productId);
        setLocalWishlist(newWishlist);
        return newWishlist;
      });
    }
  }, [isSessionCurrent]);

  const clearWishlist = useCallback(async () => {
    const uid = activeUidRef.current;
    const epoch = sessionEpochRef.current;
    if (uid) {
      try {
        const { clearWishlist: clearWishlistService } = await loadWishlistService();
        await clearWishlistService(uid);
        if (!isSessionCurrent(uid, epoch)) return;
        setWishlist([]);
      } catch (error) {
        console.error('Error clearing wishlist:', error);
        throw error;
      }
    } else {
      setWishlist([]);
      setLocalWishlist([]);
    }
  }, [isSessionCurrent]);

  const isInCart = useCallback((productId) => {
    return cart.some(item => item.productId === productId);
  }, [cart]);

  const isInWishlist = useCallback((productId) => {
    return wishlist.some(item => item.productId === productId);
  }, [wishlist]);

  const loadUserData = async () => {
    const uid = activeUidRef.current;
    if (!uid) return;
    const epoch = sessionEpochRef.current;
    setCartLoading(true);
    try {
      const [cartService, wishlistService] = await Promise.all([
        loadCartService(),
        loadWishlistService()
      ]);
      const [cartData, wishlistData] = await Promise.all([
        cartService.getCart(uid),
        wishlistService.getWishlist(uid)
      ]);
      if (!isSessionCurrent(uid, epoch)) return;
      setCart(normalizeStoredCartItems(cartData));
      setWishlist(normalizeStoredCartItems(wishlistData));
    } catch (error) {
      if (!isSessionCurrent(uid, epoch)) return;
      console.error('Error loading user data:', error);
    } finally {
      if (isSessionCurrent(uid, epoch)) {
        setCartLoading(false);
      }
    }
  };

  const cartTotal = cart.reduce((sum, item) => sum + ((item.price || 0) * (item.quantity || 1)), 0);
  const cartCount = cart.reduce((sum, item) => sum + (item.quantity || 1), 0);
  const loading = cartLoading || Boolean(authPending);

  const value = {
    cart,
    wishlist,
    loading,
    addToCart,
    removeFromCart,
    updateQuantity,
    clearCart,
    addToWishlist,
    removeFromWishlist,
    clearWishlist,
    isInCart,
    isInWishlist,
    cartTotal,
    cartCount,
    refreshData: loadUserData,
    // Merge dialog
    showMergeDialog,
    pendingCloudData,
    mergeBusy,
    mergeError,
    handleKeepLocal,
    handleKeepCloud,
    handleMergeBoth,
    getLocalCart,
    getLocalWishlist
  };

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  );
}

export default CartContext;
