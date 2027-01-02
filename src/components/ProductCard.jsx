import { memo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CURRENCY } from '../config/constants';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { resolveImageUrl } from '../utils/imageCompressor';
import { getStorefrontProductTitle } from '../utils/productPresentation';
import { getProductDisplayName, getProductPath } from '../utils/productSeo';
import { buildRestockAlertMessage, buildWhatsAppLink } from '../utils/nurseryMessages';
import { STORE_REVIEWS_SUMMARY } from '../utils/storeReviews';
import Icon from './Icon';
import { InCartControls, QuantityStepper } from './storefront';

const ProductCard = memo(function ProductCard({ product, index }) {
  const location = useLocation();
  const [quantity, setQuantity] = useState(1);
  const [heartAnim, setHeartAnim] = useState(false);
  const {
    addToCart,
    addToWishlist,
    removeFromCart,
    removeFromWishlist,
    isInCart,
    isInWishlist,
    updateQuantity,
    cart,
  } = useCart();
  const { error } = useToast();

  // Normalize product fields (handle both old and new schema)
  const seoName = getProductDisplayName(product);
  const name = getStorefrontProductTitle(product);
  const productPath = getProductPath(product);
  const productLinkState = { backgroundLocation: location, product };
  const priceRaw = Number(product.salesPrice ?? product.price);
  const price = Number.isFinite(priceRaw) && priceRaw > 0 ? priceRaw : null;
  const originalPriceRaw = Number(product.originalPrice);
  const originalPrice = Number.isFinite(originalPriceRaw) && originalPriceRaw > 0 ? originalPriceRaw : null;
  const inStock = product.available !== false && (product.qtyAvailable !== 'NA' || product.inStock);
  const hasDiscount = originalPrice !== null && price !== null && originalPrice > price;
  const sizeLabel = product.size || product.careGuide?.potSize || '';

  const handleAddToCart = async (e) => {
    e.stopPropagation();
    try {
      await addToCart({ ...product, id: product.id, name, price }, quantity);
    } catch {
      error('Failed to add to cart');
    }
  };

  const handleToggleWishlist = async (e) => {
    e.stopPropagation();
    setHeartAnim(true);
    setTimeout(() => setHeartAnim(false), 400);
    try {
      if (isInWishlist(product.id)) {
        await removeFromWishlist(product.id);
      } else {
        await addToWishlist({ ...product, id: product.id, name, price });
      }
    } catch {
      error('Failed to update wishlist');
    }
  };

  const inCart = isInCart(product.id);
  const inWishlist = isInWishlist(product.id);
  const cartLine = cart.find((item) => item.productId === product.id);
  const cartQuantity = cartLine?.quantity || 1;
  const cartLineTotal = cartLine ? (cartLine.price || price) * cartQuantity : 0;

  const handleCartQuantity = async (nextQuantity) => {
    try {
      await updateQuantity(product.id, nextQuantity);
    } catch {
      error('Failed to update the cart');
    }
  };

  const handleRemoveFromCart = async () => {
    try {
      await removeFromCart(product.id);
    } catch {
      error('Failed to remove from cart');
    }
  };

  const plantId = product.id;
  const category = product.category || 'Plant';
  const primaryImage = resolveImageUrl(
    Array.isArray(product.imageUrls) && product.imageUrls.length
      ? product.imageUrls[0]
      : product.imageUrl
  );
  const restockHref = buildWhatsAppLink(buildRestockAlertMessage({ id: plantId, title: name }));

  return (
    <div className="card-soft group relative flex flex-col">
      {/* Image */}
      <div className="relative w-full overflow-hidden bg-[var(--bg-sunken)]">
        <img
          src={primaryImage || '/placeholder-plant.jpg'}
          alt={`${seoName} - ${category} from Rosary Plant House`}
          className={`washed aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-105 ${inStock ? '' : 'opacity-60'}`}
          loading={index < 3 ? 'eager' : 'lazy'}
          fetchPriority={index === 0 ? 'high' : undefined}
        />

        <Link
          to={productPath}
          state={productLinkState}
          className="absolute inset-0 z-10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[var(--color-terracotta)]"
          aria-label={`View ${name}`}
        />

        {/* Sale and stock markers */}
        {hasDiscount && inStock && (
          <span className="absolute left-3.5 top-3.5 rounded-full bg-[var(--color-accent-200)] px-2.5 py-1 text-[11px] font-bold text-[var(--color-accent-700)]">
            Save {CURRENCY}{(originalPrice - price).toLocaleString('en-IN')}
          </span>
        )}
        {!inStock && (
          <span className="absolute left-3.5 top-3.5 rounded-full bg-[var(--bg-secondary)] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">
            Off the bench
          </span>
        )}
        {product.isRestocked && inStock && (
          <span className="absolute left-3.5 top-3.5 rounded-full bg-[var(--color-sage-200)] px-2.5 py-1 text-[11px] font-bold text-[var(--color-sage-800)]">
            Back on the bench
          </span>
        )}

        {/* Wishlist Button */}
        <button
          onClick={handleToggleWishlist}
          className={`
            absolute bottom-2 right-2 md:bottom-3.5 md:right-3.5 z-20 flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-full
            shadow-[var(--shadow-soft)] transition-all duration-200
            ${heartAnim ? 'animate-heart-pop' : ''}
            ${inWishlist
              ? 'bg-[var(--color-accent-200)] text-[var(--color-accent-700)]'
              : 'bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:text-[var(--color-accent-700)]'
            }
          `}
          aria-label={inWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
        >
          <Icon name="heart" filled={inWishlist} className="h-[19px] w-[19px]" />
        </button>
      </div>

      {/* Content */}
      <div className="flex flex-1 flex-col gap-2 px-3 pb-3 pt-2.5 md:gap-3.5 md:px-5 md:pb-5 md:pt-4">
        {/* Identity and price */}
        <div className="flex flex-col gap-1.5 md:flex-row md:items-start md:justify-between md:gap-3">
          <div className="min-w-0">
            <p className="text-[12px] leading-snug text-[var(--text-secondary)] md:hidden">
              {[`Plant #${plantId}`, sizeLabel, 'Bare-root no pot'].filter(Boolean).join(' · ')}
            </p>
            <Link
              to={productPath}
              state={productLinkState}
              className="line-clamp-2 font-display text-[15px] leading-tight text-[var(--text-primary)] transition-colors hover:text-[var(--color-accent-700)] dark:hover:text-[var(--color-accent-300)] md:line-clamp-none md:text-[20px]"
            >
              {name}
            </Link>
            <p className="mt-1 hidden text-[13px] text-[var(--text-secondary)] md:block">
              {[`Plant #${plantId}`, sizeLabel, 'Bare-root, no pot'].filter(Boolean).join(' · ')}
            </p>
            {STORE_REVIEWS_SUMMARY.validCount > 0 && (
              <p className="mt-1 flex items-center gap-1 text-[12px] leading-tight text-[var(--text-secondary)]" aria-label={`Store rating ${STORE_REVIEWS_SUMMARY.badgeLabel}`}>
                <Icon name="star" filled className="h-3 w-3 shrink-0 text-[var(--color-accent-600)] dark:text-[var(--color-accent-400)]" />
                <span>{STORE_REVIEWS_SUMMARY.badgeLabel}</span>
              </p>
            )}
          </div>
          <span className="flex shrink-0 items-center gap-1.5 md:gap-2">
            {hasDiscount && (
              <span className="text-[12px] text-[var(--text-secondary)] line-through md:text-[13px]">
                {CURRENCY}{originalPrice.toLocaleString('en-IN')}
              </span>
            )}
            <span className="rounded-full bg-[var(--color-terracotta)] px-2.5 py-1 font-display text-[14px] text-[#f5ead8] dark:text-[#201e1d] md:px-3.5 md:py-1.5 md:text-[17px]">
              {price !== null ? `${CURRENCY}${price.toLocaleString('en-IN')}` : 'Ask price'}
            </span>
          </span>
        </div>

        {/* Purchase controls */}
        <div className="mt-auto flex items-center gap-2 md:gap-2.5">
          {!inStock ? (
            <a
              href={restockHref}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-sage min-h-[44px] w-full gap-1.5 px-2.5 text-[13px] md:gap-2 md:px-6 md:text-[0.9375rem]"
            >
              <Icon name="bell" className="h-4 w-4 shrink-0" />
              <span className="md:hidden">Notify me</span>
              <span className="hidden md:inline">Tell me when it is back</span>
            </a>
          ) : inCart ? (
            <InCartControls
              className="min-h-[46px]"
              quantity={cartQuantity}
              total={cartLineTotal}
              onDecrease={() => handleCartQuantity(cartQuantity - 1)}
              onIncrease={() => handleCartQuantity(cartQuantity + 1)}
              onRemove={handleRemoveFromCart}
              removeLabel={`Remove ${name} from cart`}
            />
          ) : (
            <>
              <QuantityStepper
                className="hidden md:flex"
                value={quantity}
                onDecrease={() => setQuantity(Math.max(1, quantity - 1))}
                onIncrease={() => setQuantity(quantity + 1)}
              />
              <button
                onClick={handleAddToCart}
                className="btn btn-ink h-[46px] min-h-[44px] flex-1 px-2.5 text-[13px] md:px-6 md:text-[0.9375rem]"
              >
                Add to cart
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
});

export default ProductCard;
