import { useState, useEffect } from 'react';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { useSettings } from '../context/SettingsContext';
import { getProductById } from '../services/productService';
import { getLimitedById } from '../services/limitedService';
import ProductModal from './ProductModal';
import { withStorefrontProductTitle } from '../utils/productPresentation';
import { extractProductIdFromParam } from '../utils/productSeo';

export default function ProductModalWrapper() {
  const navigate = useNavigate();
  const location = useLocation();
  const { productId } = useParams();
  
  const { addToCart, isInCart, addToWishlist, removeFromWishlist, isInWishlist } = useCart();
  const { success, error } = useToast();
  const { settings } = useSettings();

  const cleanId = productId ? extractProductIdFromParam(productId) : '';
  const backgroundLocation = location.state?.backgroundLocation;
  const stateProduct = location.state?.product;
  const matchingStateProduct =
    stateProduct && cleanId && String(stateProduct.id) === String(cleanId)
      ? stateProduct
      : null;

  const [fetchedRecord, setFetchedRecord] = useState(null);
  const product =
    fetchedRecord && cleanId && String(fetchedRecord.id) === String(cleanId)
      ? fetchedRecord.data
      : matchingStateProduct;

  useEffect(() => {
    // If the admin has disabled full descriptions, don't waste data fetching the full object.
    if (!cleanId || !settings.showPlantDescription) return undefined;

    let cancelled = false;
    const fetchFullProduct = async () => {
      try {
        const isLimited = typeof cleanId === 'string' && /^L/i.test(cleanId);
        const fullData = isLimited
          ? await getLimitedById(cleanId)
          : await getProductById(cleanId);

        if (!cancelled && fullData) {
          setFetchedRecord({ id: cleanId, data: fullData });
        }
      } catch (err) {
        console.error('Failed to fetch full product details in modal', err);
      }
    };
    fetchFullProduct();

    return () => {
      cancelled = true;
    };
  }, [cleanId, settings.showPlantDescription]);

  const handleClose = () => {
    // If there's no previous history (e.g. opened in a new tab magically), go to home.
    // Otherwise just go back to close the modal over the background.
    navigate(-1);
  };

  const handleAddToCart = async (productData, quantity = 1) => {
    if (!product) return;
    try {
      if (isInCart(product.id)) return;
      await addToCart(productData, quantity);
      success(`Added ${quantity} ${productData.name} to cart`);
    } catch {
      error('Failed to add to cart');
    }
  };

  const handleToggleWishlist = async () => {
    if (!product) return;
    try {
      if (isInWishlist(product.id)) {
        await removeFromWishlist(product.id);
      } else {
        await addToWishlist({ 
          ...withStorefrontProductTitle(product),
          id: product.id, 
          price: product.salesPrice || product.price 
        });
      }
    } catch {
      error('Failed to update wishlist');
    }
  };

  // Safe fallback if product is missing, though React Router's backgroundLocation 
  // pattern generally ensures it's only rendered when state exists.
  if (!product) return null;

  return (
    <ProductModal
      product={product}
      isOpen={true}
      onClose={handleClose}
      onAddToCart={handleAddToCart}
      inCart={isInCart(product.id)}
      inWishlist={isInWishlist(product.id)}
      onToggleWishlist={handleToggleWishlist}
      backgroundLocation={backgroundLocation}
    />
  );
}
