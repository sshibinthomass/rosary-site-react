import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { CURRENCY } from '../config/constants';
import { getProductGalleryImages } from '../utils/productViews';
import { getStorefrontProductTitle } from '../utils/productPresentation';
import { getProductRelatedSeoLinks } from '../utils/contentHubs';
import { buildProductHelpMessage, buildWhatsAppLink, MULTILINGUAL_HELP_LINE } from '../utils/nurseryMessages';
import { SITE_POLICY } from '../utils/sitePolicy';
import { STORE_REVIEWS_SUMMARY } from '../utils/storeReviews';
import { useSettings } from '../context/SettingsContext';
import Icon from './Icon';
import PincodeCheckBox from './PincodeCheckBox';
import SEO from './SEO';
import PlantViewThumbnails from './PlantViewThumbnails';
import ProductCareSignals, {
  OnTheBenchRail,
  RelatedPillRow,
  SoldOutPanel,
} from './ProductCareSignals';
import ProductCareDetails from './ProductCareDetails';
import { RelatedPlantsCards } from './ProductRelatedLinks';
import ProductTrustRows from './ProductTrustRows';
import { InCartControls, QuantityStepper, RoundButton, WhatsAppButton } from './storefront';
import { useCart } from '../context/CartContext';
import { getBuyNowNavigation } from '../utils/navResilience';
import {
  buildBreadcrumbStructuredData,
  buildFaqStructuredData,
  formatProductTaxonomyLine,
  getProductCanonicalUrl,
  getProductMetaDescription,
  getProductMetaTitle,
  getProductPublicCategory,
  getProductRobots,
  getProductVariantSummary,
} from '../utils/productSeo';

export default function ProductModal({
  product,
  isOpen,
  onClose,
  onAddToCart,
  inCart,
  inWishlist,
  onToggleWishlist,
  backgroundLocation,
}) {
  const modalRef = useRef(null);
  const detailsRef = useRef(null);
  const touchStartX = useRef(null);
  const navigate = useNavigate();
  const [quantity, setQuantity] = useState(1);
  const { settings } = useSettings();
  const { cart, removeFromCart, updateQuantity } = useCart();
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  const seoName = product?.title || product?.commonName;
  const title = getStorefrontProductTitle(product);
  const priceRaw = Number(product?.salesPrice ?? product?.price);
  const price = Number.isFinite(priceRaw) && priceRaw > 0 ? priceRaw : 0;
  const originalPrice = product?.originalPrice;
  const inStock = product?.available !== false && (product?.qtyAvailable !== 'NA' || product?.inStock);
  const hasDiscount = originalPrice && originalPrice > price && price > 0;
  const plantId = product?.id;

  // Reset quantity when product changes
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- reset modal-local controls when a different product opens. */
    setQuantity(1);
    setAddedFeedback(false);
    setActiveImageIndex(0);
    /* eslint-enable react-hooks/set-state-in-effect */
    // Ensure we always start viewing from the top of the modal content
    if (modalRef.current) {
      modalRef.current.scrollTop = 0;
    }
    if (detailsRef.current) {
      detailsRef.current.scrollTop = 0;
    }
  }, [product?.id]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [onClose]);

  if (!isOpen || !product) return null;

  const galleryImages = getProductGalleryImages(product);
  const imageList = galleryImages.map((item) => item.src);
  const safeActiveIndex = activeImageIndex < galleryImages.length ? activeImageIndex : 0;

  const hasMultipleImages = imageList.length > 1;

  const stepImage = (direction) => {
    if (!hasMultipleImages) return;
    setActiveImageIndex((prev) => (prev + direction + imageList.length) % imageList.length);
  };

  const handleTouchStart = (event) => {
    touchStartX.current = event.changedTouches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (event) => {
    const start = touchStartX.current;
    touchStartX.current = null;
    if (start == null) return;
    const delta = (event.changedTouches[0]?.clientX ?? start) - start;
    if (Math.abs(delta) < 40) return;
    stepImage(delta < 0 ? 1 : -1);
  };

  const handleAddToCart = () => {
    if (!inStock) return;
    onAddToCart({ ...product, id: product.id, name: title, price }, quantity);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1500);
  };

  const handleBuyNow = async () => {
    if (!inStock) return;
    if (!inCart) {
      await onAddToCart({ ...product, id: product.id, name: title, price }, quantity);
    }
    const { to, options } = getBuyNowNavigation({ fromModal: Boolean(backgroundLocation) });
    navigate(to, options);
  };

  const totalPrice = (price * quantity).toLocaleString('en-IN');
  const cartLine = cart.find((item) => item.productId === plantId);
  const cartQuantity = cartLine?.quantity || 1;
  const cartLineTotal = cartLine ? (cartLine.price || price) * cartQuantity : 0;
  const canonicalUrl = getProductCanonicalUrl(product);
  const schemaData = [
    buildBreadcrumbStructuredData(product),
    buildFaqStructuredData(product),
  ].filter(Boolean);

  const careGuide = product.careGuide || {};
  const category = product.category || getProductPublicCategory(product);
  const identityLine = formatProductTaxonomyLine(product, { includeId: true });
  const relatedLinks = getProductRelatedSeoLinks(product);

  // Use createPortal to render modal at document.body level
  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex md:items-center md:justify-center md:p-4"
      onClick={onClose}
    >
      <SEO
        title={getProductMetaTitle(product)}
        description={getProductMetaDescription(product)}
        image={imageList[0]}
        type="product"
        canonicalUrl={canonicalUrl}
        robots={getProductRobots(product)}
        productData={{...product, seo: { ...(product.seo || {}), canonicalUrl }, name: seoName, price}}
        schemaData={schemaData}
      />
      {/* Backdrop */}
      <div className="absolute inset-0 hidden bg-black/60 backdrop-blur-sm animate-fade-in md:block" />

      {/* Modal Container */}
      <div
        ref={modalRef}
        className="relative flex h-full w-full max-w-none flex-col overflow-hidden bg-[var(--bg-primary)] animate-slide-up shadow-[var(--shadow-lifted)] md:h-[88vh] md:max-h-[860px] md:max-w-2xl md:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned modal top bar outside scroll container so buttons never overlap price/content */}
        <div className="z-30 flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border-color)] bg-[var(--bg-primary)]/95 px-4 py-2.5 pt-[calc(0.625rem+env(safe-area-inset-top,0px))] backdrop-blur-md md:pt-2.5">
          <RoundButton
            icon="chevron-left"
            label="Close"
            tone="surface"
            size="lg"
            onClick={onClose}
            className="shrink-0 !bg-[var(--bg-tertiary)] border border-[var(--border-color)]"
          />
          <p className="min-w-0 flex-1 truncate text-center font-display text-sm text-[var(--text-primary)]">
            {title}
          </p>
          <RoundButton
            icon="heart"
            label={inWishlist ? 'Remove from wishlist' : 'Add to wishlist'}
            tone="surface"
            size="lg"
            filled={inWishlist}
            onClick={() => onToggleWishlist && onToggleWishlist(product)}
            className={`shrink-0 !bg-[var(--bg-tertiary)] border border-[var(--border-color)] ${inWishlist ? '!text-[var(--color-accent-700)] dark:!text-[var(--color-accent-400)]' : ''}`}
          />
        </div>

        <div ref={detailsRef} className="flex-1 overflow-y-auto">
          {/* Gallery */}
          <div className="relative" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
            <img
              src={imageList[safeActiveIndex]}
              alt={`${title} - ${category || 'Plant'} from Rosary Plant House`}
              className={`washed aspect-square w-full object-cover ${inStock ? '' : 'opacity-60'}`}
            />

            {!inStock && (
              <span className="absolute bottom-10 left-4 rounded-full bg-[var(--bg-secondary)] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]">
                Off the bench
              </span>
            )}

            {hasMultipleImages && (
              <>
                <PlantViewThumbnails
                  images={galleryImages}
                  activeIndex={safeActiveIndex}
                  onSelect={setActiveImageIndex}
                  title={title}
                />
                <div className="absolute inset-x-0 bottom-9 z-10 flex justify-center gap-1.5 sm:bottom-10">
                  {galleryImages.map((item, index) => (
                    <button
                      key={item.src + index}
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setActiveImageIndex(index); }}
                      aria-label={item.label ? `Show ${item.label} view` : `Show photo ${index + 1}`}
                      aria-current={index === safeActiveIndex}
                      className={`h-[5px] rounded-full transition-all ${
                        index === safeActiveIndex ? 'w-[22px] bg-[#f9f4ed]' : 'w-[5px] bg-[#f9f4ed]/55'
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Body sheet */}
          <div className="relative -mt-7 rounded-t-[28px] bg-[var(--bg-primary)] px-5 pb-6 pt-6">

            <div className="flex flex-wrap items-center gap-2">
              {category && (
                <Link
                  to={`/category/${encodeURIComponent(category)}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-sage-100)] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--color-sage-800)]"
                >
                  {category}
                  {careGuide.subcategory ? ` · ${careGuide.subcategory}` : ''}
                </Link>
              )}
              {plantId && (
                <span className="inline-flex items-center rounded-full bg-[var(--bg-tertiary)] px-3 py-1.5 text-[11px] font-bold text-[var(--text-secondary)]">
                  Plant #{plantId}
                </span>
              )}
            </div>

            <h2 className="mt-3.5 font-display text-[27px] leading-tight text-[var(--text-primary)]">
              {title}
            </h2>
            {identityLine && (
              <p className="mt-1 text-sm text-[var(--text-secondary)]">{identityLine}</p>
            )}
            <p className="mt-1 text-xs text-[var(--text-secondary)]">{getProductVariantSummary(product)}</p>
            {STORE_REVIEWS_SUMMARY.validCount > 0 && (
              <Link
                to="/reviews"
                onClick={onClose}
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <Icon name="star" filled className="h-3.5 w-3.5 text-[var(--color-accent-600)] dark:text-[var(--color-accent-400)]" />
                <span>{STORE_REVIEWS_SUMMARY.badgeLabel}</span>
              </Link>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <span className="font-display text-[30px] text-[var(--text-primary)]">
                {CURRENCY}{price?.toLocaleString('en-IN')}
              </span>
              {hasDiscount && (
                <>
                  <span className="text-[15px] text-[var(--text-secondary)] line-through">
                    {CURRENCY}{originalPrice.toLocaleString('en-IN')}
                  </span>
                  <span className="rounded-full bg-[var(--color-accent-200)] px-3 py-1.5 text-xs font-bold text-[var(--color-accent-700)]">
                    Save {CURRENCY}{(originalPrice - price).toLocaleString('en-IN')}
                  </span>
                </>
              )}
              <span className="text-xs text-[var(--text-secondary)]">(incl. taxes)</span>
            </div>

            {product.isRestocked && inStock && (
              <span className="mt-3 inline-block rounded-full bg-[var(--color-sage-200)] px-3 py-1.5 text-xs font-bold text-[var(--color-sage-800)]">
                Back on the bench
              </span>
            )}

            <ProductTrustRows className="mt-4" />

            <PincodeCheckBox id={`modal-pincode-${plantId}`} className="mt-3" />

            <div className="mt-3 flex flex-wrap items-center gap-3 rounded-[20px] bg-[var(--bg-secondary)] px-4 py-3">
              <WhatsAppButton
                href={buildWhatsAppLink(buildProductHelpMessage({ id: plantId, title }))}
                tone="sage"
                className="min-h-[44px] px-4 text-sm"
              >
                Ask on WhatsApp
              </WhatsAppButton>
              <span className="text-xs text-[var(--text-secondary)]">{MULTILINGUAL_HELP_LINE}</span>
            </div>

            <div className="mt-7 flex flex-col gap-7">
              {!inStock && <SoldOutPanel product={product} title={title} />}

              <ProductCareSignals product={product} showQuickAnswer={settings.showPlantDescription} />

              {!inStock && <OnTheBenchRail product={product} backgroundLocation={backgroundLocation} />}

              <RelatedPlantsCards product={product} backgroundLocation={backgroundLocation} />
              <RelatedPillRow title="Care guides" links={relatedLinks.careGuides} />

              {settings.showPlantDescription && <ProductCareDetails product={product} />}
            </div>
          </div>
        </div>

        {/* Buy bar */}
        {inStock && (
          <div className="glass z-20 shrink-0 border-t border-[var(--border-color)] px-4 py-3 safe-bottom">
            <div className="flex items-center gap-2">
              {!inCart && (
                <QuantityStepper
                  value={quantity}
                  onDecrease={() => setQuantity((q) => Math.max(1, q - 1))}
                  onIncrease={() => setQuantity((q) => Math.min(99, q + 1))}
                />
              )}
              {inCart ? (
                <>
                  <InCartControls
                    className="h-12 flex-1"
                    quantity={cartQuantity}
                    total={cartLineTotal}
                    onDecrease={() => updateQuantity(plantId, cartQuantity - 1)}
                    onIncrease={() => updateQuantity(plantId, cartQuantity + 1)}
                    onRemove={() => removeFromCart(plantId)}
                    removeLabel={`Remove ${title} from cart`}
                  />
                  <button
                    type="button"
                    onClick={handleBuyNow}
                    className="btn btn-primary h-12 shrink-0 px-4 text-sm"
                  >
                    Buy now
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleAddToCart}
                    className={`btn h-12 flex-1 px-3 text-sm ${addedFeedback ? 'btn-sage' : 'btn-primary'}`}
                  >
                    {addedFeedback ? 'Added!' : `Add · ${CURRENCY}${totalPrice}`}
                  </button>
                  <button
                    type="button"
                    onClick={handleBuyNow}
                    className="btn btn-secondary h-12 shrink-0 px-4 text-sm font-semibold"
                  >
                    Buy now
                  </button>
                </>
              )}
            </div>
            <p className="mt-1.5 text-center text-[12px] text-[var(--text-secondary)]">
              {SITE_POLICY.shipping.packaging} Damage? Report delivery day or next day for replacement/refund.
            </p>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
