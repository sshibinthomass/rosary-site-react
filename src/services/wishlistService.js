import { 
  collection, 
  doc, 
  getDocs, 
  setDoc, 
  deleteDoc 
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { buildWishlistItemPayload } from '../utils/cartAuthHelpers';

// Get user's wishlist
export async function getWishlist(userId) {
  try {
    const wishlistRef = collection(db, 'users', userId, 'wishlist');
    const snapshot = await getDocs(wishlistRef);
    return snapshot.docs.map(doc => ({
      productId: doc.id,
      ...doc.data()
    }));
  } catch (error) {
    console.error('Error getting wishlist:', error);
    throw error;
  }
}

// Add item to wishlist (stores effective sale price)
export async function addToWishlist(userId, product) {
  try {
    const productId = product.id || product.productId;
    const itemRef = doc(db, 'users', userId, 'wishlist', productId);
    const payload = buildWishlistItemPayload(product);
    await setDoc(itemRef, payload);
    return {
      productId,
      ...payload
    };
  } catch (error) {
    console.error('Error adding to wishlist:', error);
    throw error;
  }
}

// Remove item from wishlist
export async function removeFromWishlist(userId, productId) {
  try {
    const itemRef = doc(db, 'users', userId, 'wishlist', productId);
    await deleteDoc(itemRef);
  } catch (error) {
    console.error('Error removing from wishlist:', error);
    throw error;
  }
}

// Clear entire wishlist
export async function clearWishlist(userId) {
  try {
    const wishlistRef = collection(db, 'users', userId, 'wishlist');
    const snapshot = await getDocs(wishlistRef);
    const deletePromises = snapshot.docs.map(doc => deleteDoc(doc.ref));
    await Promise.all(deletePromises);
  } catch (error) {
    console.error('Error clearing wishlist:', error);
    throw error;
  }
}
