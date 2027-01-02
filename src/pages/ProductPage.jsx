import { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { getProductById } from '../services/productService';
import { getLimitedById } from '../services/limitedService';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { useSettings } from '../context/SettingsContext';
import { getProductGalleryImages } from '../utils/productViews';
import { CATALOG_REFRESH_EVENT } from '../utils/catalogRefresh';
import { CURRENCY } from '../config/constants';
import SEO from '../components/SEO';
import PlantViewThumbnails from '../components/PlantViewThumbnails';
import ProductCareDetails from '../components/ProductCareDetails';
import ProductCareSignals, {
  OnTheBenchRail,
  SoldOutPanel,
} from '../components/ProductCareSignals';
import ProductRelatedLinks from '../components/ProductRelatedLinks';
import ProductTrustRows from '../components/ProductTrustRows';
import PincodeCheckBox from '../components/PincodeCheckBox';
import Icon from '../components/Icon';
import { EmptyState, InCartControls, QuantityStepper, RoundButton, StickyBar, WhatsAppButton } from '../components/storefront';
import { getStorefrontProductTitle } from '../utils/productPresentation';
import { buildProductHelpMessage, buildWhatsAppLink, MULTILINGUAL_HELP_LINE } from '../utils/nurseryMessages';
import { SITE_POLICY } from '../utils/sitePolicy';
import { STORE_REVIEWS_SUMMARY } from '../utils/storeReviews';
import { trackViewItem } from '../utils/analytics';
import { navigateBuyNow, resolveProductFetchState } from '../utils/navResilience';
import {
  buildBreadcrumbStructuredData,
  buildFaqStructuredData,
  extractProductIdFromParam,
  formatProductTaxonomyLine,
  getProductCanonicalUrl,
  getProductDisplayName,
  getProductLongDescription,
  getProductMetaDescription,
  getProductMetaTitle,
  getProductPublicCategory,
  getProductRobots,
  getProductVariantSummary,
} from '../utils/productSeo';

export default function ProductPage() {
  const { productId } = useParams();
  const navigate = useNavigate();
  const {
    addToCart,
    cart,
    isInCart,
    addToWishlist,
    removeFromCart,
    removeFromWishlist,
    isInWishlist,
    updateQuantity,
  } = useCart();
  const { error } = useToast();
  const { settings } = useSettings();

  const requestedId = productId ? extractProductIdFromParam(productId) : '';
  const [productRecord, setProductRecord] = useState(null);
  const [fetchError, setFetchError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [retryNonce, setRetryNonce] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [showStickyBar, setShowStickyBar] = useState(false);
  const touchStartX = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onScroll = () => setShowStickyBar(window.scrollY > 240);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!requestedId) return undefined;
    setLoading(true);
    setFetchError(null);
    setQuantity(1);
    setAddedFeedback(false);
    setActiveImageIndex(0);

    let cancelled = false;
    const fetchProduct = async ({ background = false } = {}) => {
      try {
        // Extract just the ID regardless of the trailing SEO slug (e.g "L12-rare-cactus" -> "L12", "55-aloe" -> "55")
        const isLimited = typeof requestedId === 'string' && /^L/i.test(requestedId);
        const data = isLimited
          ? await getLimitedById(requestedId)
          : await getProductById(requestedId);
        if (!cancelled) {
          setProductRecord({ id: requestedId, data: data ?? null });
          setFetchError(null);
        }
      } catch (err) {
        console.error('Error fetching product:', err);
        if (!cancelled && !background) {
          setProductRecord((prev) => (prev && String(prev.id) === String(requestedId) ? prev : null));
          setFetchError(err);
        }
      } finally {
        if (!cancelled && !background) setLoading(false);
      }
    };
    fetchProduct({ background: false });

    // Price/stock may change while the page is open (or the app resumes):
    // refetch on catalog refresh so the page never keeps stale values.
    const handleCatalogRefresh = () => {
      fetchProduct({ background: true });
    };
    window.addEventListener(CATALOG_REFRESH_EVENT, handleCatalogRefresh);
    return () => {
      cancelled = true;
      window.removeEventListener(CATALOG_REFRESH_EVENT, handleCatalogRefresh);
    };
  }, [requestedId, retryNonce]);

  const viewState = resolveProductFetchState({
    requestedId,
    record: productRecord,
    loading,
    error: fetchError,
  });
  const product = viewState.product;

  const handleRetry = useCallback(() => {
    setRetryNonce((n) => n + 1);
  }, []);

  const viewedProductIdRef = useRef(null);
  useEffect(() => {
    if (product && viewedProductIdRef.current !== product.id) {
      viewedProductIdRef.current = product.id;
      trackViewItem({ ...product, name: getStorefrontProductTitle(product) });
    }
  }, [product]);

  const seoName = product ? getProductDisplayName(product) : '';
  const title = product ? getStorefrontProductTitle(product) : '';
  const priceRaw = Number(product?.salesPrice ?? product?.price);
  const price = Number.isFinite(priceRaw) && priceRaw > 0 ? priceRaw : 0;
  const originalPrice = product?.originalPrice;
  const inStock = product?.available !== false && (product?.qtyAvailable !== 'NA' || product?.inStock);
  const publicCategory = product ? getProductPublicCategory(product) : 'Plants';
  const hasDiscount = originalPrice && originalPrice > price && price > 0;
  const inCart = product ? isInCart(product.id) : false;
  const cartLine = product ? cart.find((item) => item.productId === product.id) : null;
  const cartQuantity = cartLine?.quantity || 1;
  const cartLineTotal = cartLine ? (cartLine.price || price) * cartQuantity : 0;
  const inWish = product ? isInWishlist(product.id) : false;

  const galleryImages = getProductGalleryImages(product);
  const imageList = galleryImages.map((item) => item.src);
  const safeActiveIndex = activeImageIndex < galleryImages.length ? activeImageIndex : 0;

  const handleAddToCart = useCallback(() => {
    if (!inStock || !product) return;
    addToCart({ ...product, id: product.id, name: title, price }, quantity);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1500);
  }, [product, title, price, quantity, inStock, addToCart]);

  const handleBuyNow = useCallback(async () => {
    if (!inStock || !product) return;
    if (!inCart) {
      await addToCart({ ...product, id: product.id, name: title, price }, quantity);
    }
    navigateBuyNow(navigate, { fromModal: false });
  }, [product, title, price, quantity, inStock, inCart, addToCart, navigate]);

  const handleToggleWishlist = useCallback(async () => {
    if (!product) return;
    try {
      if (inWish) {
        await removeFromWishlist(product.id);
      } else {
        await addToWishlist({ ...product, id: product.id, name: title, price });
      }
    } catch {
      error('Failed to update wishlist');
    }
  }, [product, title, price, inWish, addToWishlist, removeFromWishlist, error]);

  const goBack = useCallback(() => {
    if (window.history.length > 1) navigate(-1);
    else navigate('/shop');
  }, [navigate]);

  const stepImage = useCallback((direction) => {
    setActiveImageIndex((current) => {
      const count = imageList.length;
      if (count < 2) return current;
      return (current + direction + count) % count;
    });
  }, [imageList.length]);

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

  if (viewState.status === 'loading') {
    return (
      <div className="animate-fade-in mx-auto max-w-3xl">
        <div className="-mx-4 -mt-5 md:-mt-8">
          <div className="h-[320px] w-full bg-[var(--bg-tertiary)] skeleton-shimmer sm:h-[420px]" />
          <div className="-mt-7 space-y-4 rounded-t-[28px] bg-[var(--bg-primary)] px-5 pt-6">
            <div className="h-6 w-40 rounded-full bg-[var(--bg-tertiary)] skeleton-shimmer" />
            <div className="h-9 w-3/4 rounded-2xl bg-[var(--bg-tertiary)] skeleton-shimmer" />
            <div className="h-5 w-1/2 rounded-full bg-[var(--bg-tertiary)] skeleton-shimmer" />
            <div className="h-28 rounded-[28px] bg-[var(--bg-tertiary)] skeleton-shimmer" />
            <div className="h-40 rounded-[28px] bg-[var(--bg-tertiary)] skeleton-shimmer" />
          </div>
        </div>
      </div>
    );
  }

  if (viewState.status === 'error') {
    return (
      <div className="animate-fade-in">
        <EmptyState
          icon="sprout"
          title="Couldn't load this plant"
          description="We had trouble reaching our nursery catalogue. Please check your connection and try again."
        >
          <div className="flex flex-wrap justify-center gap-2.5">
            <button type="button" onClick={handleRetry} className="btn btn-primary">
              Retry
            </button>
            <WhatsAppButton href={buildWhatsAppLink(buildProductHelpMessage({ id: requestedId }))} tone="sage">
              Ask on WhatsApp
            </WhatsAppButton>
            <Link to="/shop" className="btn btn-secondary">Browse Plants</Link>
          </div>
        </EmptyState>
      </div>
    );
  }

  if (viewState.status === 'not_found' || !product) {
    return (
      <div className="animate-fade-in">
        <EmptyState
          icon="sprout"
          title="Plant Not Found"
          description="This plant doesn't exist or has been removed."
        >
          <Link to="/shop" className="btn btn-primary">Browse Plants</Link>
        </EmptyState>
      </div>
    );
  }

  const totalPrice = (price * quantity).toLocaleString('en-IN');
  const careGuide = product.careGuide || {};
  const identityLine = formatProductTaxonomyLine(product, { includeId: true });

  // Strip markdown for plain-text description preview
  const descriptionSource = getProductLongDescription(product) || product.careGuide?.quickAnswer || '';
  const descPlain = descriptionSource
    ? descriptionSource.replace(/#{1,6}\s*/g, '').replace(/\*\*(.*?)\*\*/g, '$1').replace(/\*(.*?)\*/g, '$1').trim()
    : '';
  const canonicalUrl = getProductCanonicalUrl(product);
  const schemaData = [
    buildBreadcrumbStructuredData(product),
    buildFaqStructuredData(product),
  ].filter(Boolean);

  return (
    <>
    <div className="animate-fade-in mx-auto max-w-3xl pb-28 md:max-w-5xl md:pb-16">
      <SEO
        title={getProductMetaTitle(product)}
        description={getProductMetaDescription(product) || descPlain.slice(0, 160)}
        image={imageList[0]}
        type="product"
        canonicalUrl={canonicalUrl}
        robots={getProductRobots(product)}
        productData={{ ...product, seo: { ...(product.seo || {}), canonicalUrl }, name: seoName, price }}
        schemaData={schemaData}
      />

      <div className="-mx-4 -mt-5 md:mx-0 md:mt-0">
        {/* Mobile floating back & wishlist controls (stay pinned below sticky header while scrolling) */}
        <div className="pointer-events-none sticky top-[60px] z-30 -mb-[58px] flex items-center justify-between px-4 pt-3.5 md:hidden">
          <div className="pointer-events-auto">
            <RoundButton
              icon="chevron-left"
              label="Go back"
              tone="surface"
              size="lg"
              onClick={goBack}
              className="!bg-[var(--bg-tertiary)]/90 border border-[var(--border-color)] shadow-[var(--shadow-medium)] backdrop-blur-md"
            />
          </div>
          <div className="pointer-events-auto">
            <RoundButton
              icon="heart"
              label={inWish ? 'Remove from wishlist' : 'Add to wishlist'}
              tone="surface"
              size="lg"
              filled={inWish}
              onClick={handleToggleWishlist}
              className={`!bg-[var(--bg-tertiary)]/90 border border-[var(--border-color)] shadow-[var(--shadow-medium)] backdrop-blur-md ${inWish ? '!text-[var(--color-accent-700)] dark:!text-[var(--color-accent-400)]' : ''}`}
            />
          </div>
        </div>

        <div className="md:grid md:grid-cols-12 md:items-start md:gap-8">
          {/* Gallery */}
          <div className="md:col-span-6 md:sticky md:top-24">
            <div
              className="relative md:overflow-hidden md:rounded-[28px]"
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              <img
                src={imageList[safeActiveIndex]}
                alt={`${title} - ${publicCategory} from Rosary Plant House`}
                className={`washed aspect-square w-full object-cover ${inStock ? '' : 'opacity-60'}`}
                fetchPriority="high"
                width="800"
                height="800"
              />

              <div className="pointer-events-none absolute inset-x-4 top-3.5 z-20 hidden items-center justify-between md:flex">
                <div className="pointer-events-auto">
                  <RoundButton
                    icon="chevron-left"
                    label="Go back"
                    tone="surface"
                    size="lg"
                    onClick={goBack}
                    className="!bg-[var(--bg-tertiary)]/90 border border-[var(--border-color)] shadow-[var(--shadow-medium)] backdrop-blur-md"
                  />
                </div>
                <div className="pointer-events-auto">
                  <RoundButton
                    icon="heart"
                    label={inWish ? 'Remove from wishlist' : 'Add to wishlist'}
                    tone="surface"
                    size="lg"
                    filled={inWish}
                    onClick={handleToggleWishlist}
                    className={`!bg-[var(--bg-tertiary)]/90 border border-[var(--border-color)] shadow-[var(--shadow-medium)] backdrop-blur-md ${inWish ? '!text-[var(--color-accent-700)] dark:!text-[var(--color-accent-400)]' : ''}`}
                  />
                </div>
              </div>

              {!inStock && (
                <span className="absolute bottom-10 left-4 z-10 rounded-full bg-[var(--bg-secondary)] px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)] md:bottom-4">
                  Out of stock
                </span>
              )}

              {galleryImages.length > 1 && (
                <>
                  <PlantViewThumbnails
                    images={galleryImages}
                    activeIndex={safeActiveIndex}
                    onSelect={setActiveImageIndex}
                    title={title}
                    className="md:bottom-4"
                  />
                  <div className="absolute inset-x-0 bottom-9 z-10 flex justify-center gap-1.5 md:bottom-3.5">
                    {galleryImages.map((item, index) => (
                      <button
                        key={item.src + index}
                        type="button"
                        onClick={() => setActiveImageIndex(index)}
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
          </div>

          {/* Primary details & desktop buy box */}
          <div className="relative -mt-7 scroll-mt-[128px] rounded-t-[28px] bg-[var(--bg-primary)] px-5 pt-6 md:col-span-6 md:mt-0 md:scroll-mt-24 md:rounded-none md:bg-transparent md:px-0 md:pt-1">
            <div className="flex scroll-mt-[128px] flex-wrap items-center gap-2 md:scroll-mt-24">
              <Link
                to={`/category/${encodeURIComponent(publicCategory)}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-sage-100)] px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.08em] text-[var(--color-sage-800)]"
              >
                {publicCategory}
                {careGuide.subcategory ? ` · ${careGuide.subcategory}` : ''}
              </Link>
              <span className="inline-flex items-center rounded-full bg-[var(--bg-tertiary)] px-3 py-1.5 text-xs font-bold text-[var(--text-secondary)]">
                Plant #{product.id}
              </span>
            </div>

            <h1 className="mt-3.5 font-display text-[30px] leading-tight text-[var(--text-primary)] md:text-[34px]">
              {title}
            </h1>
            {identityLine && (
              <p className="mt-1 text-sm text-[var(--text-secondary)]">{identityLine}</p>
            )}
            <p className="mt-1 text-xs text-[var(--text-secondary)]">{getProductVariantSummary(product)}</p>
            {STORE_REVIEWS_SUMMARY.validCount > 0 && (
              <Link
                to="/reviews"
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <Icon name="star" filled className="h-3.5 w-3.5 text-[var(--color-accent-600)] dark:text-[var(--color-accent-400)]" />
                <span>{STORE_REVIEWS_SUMMARY.badgeLabel}</span>
              </Link>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <span className="font-display text-[32px] text-[var(--text-primary)]">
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
                Back in stock
              </span>
            )}

            <ProductTrustRows className="mt-4" />

            <PincodeCheckBox id={`product-pincode-${product.id}`} className="mt-3" />

            <div className="mt-3 flex flex-wrap items-center gap-3 rounded-[20px] bg-[var(--bg-secondary)] px-4 py-3">
              <WhatsAppButton
                href={buildWhatsAppLink(buildProductHelpMessage({ id: product.id, title }))}
                tone="sage"
                className="min-h-[44px] px-4 text-sm"
              >
                Ask on WhatsApp
              </WhatsAppButton>
              <span className="text-xs text-[var(--text-secondary)]">{MULTILINGUAL_HELP_LINE}</span>
            </div>

            {/* Inline purchase control (mobile primary + desktop buy box) */}
            {inStock && (
              <div className="mt-5 rounded-[24px] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-4 md:mt-6 md:p-5">
                <div className="flex flex-wrap items-center gap-2.5">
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
                        onDecrease={() => updateQuantity(product.id, cartQuantity - 1)}
                        onIncrease={() => updateQuantity(product.id, cartQuantity + 1)}
                        onRemove={() => removeFromCart(product.id)}
                        removeLabel={`Remove ${title} from cart`}
                      />
                      <button
                        type="button"
                        onClick={handleBuyNow}
                        className="btn btn-primary h-12 shrink-0 px-5"
                      >
                        Buy now
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={handleAddToCart}
                        className={`btn h-12 flex-1 ${
                          addedFeedback
                            ? 'btn-sage'
                            : 'btn-primary !bg-[#9e5324] hover:!bg-[#85441c] dark:!bg-[var(--color-terracotta)]'
                        }`}
                      >
                        {addedFeedback ? 'Added!' : `Add to cart · ${CURRENCY}${totalPrice}`}
                      </button>
                      <button
                        type="button"
                        onClick={handleBuyNow}
                        className="btn btn-secondary h-12 shrink-0 px-5 font-semibold"
                      >
                        Buy now
                      </button>
                    </>
                  )}
                </div>
                <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {SITE_POLICY.shipping.packaging} {SITE_POLICY.damageSupport.replacement}
                </p>
              </div>
            )}

            {!inStock && (
              <div className="mt-6 hidden md:block">
                <SoldOutPanel product={product} title={title} />
              </div>
            )}
          </div>
        </div>

        {/* Lower details */}
        <div className="mt-7 flex flex-col gap-7 px-5 md:mt-10 md:px-0">
          {!inStock && (
            <div className="md:hidden">
              <SoldOutPanel product={product} title={title} />
            </div>
          )}

          <ProductCareSignals product={product} showQuickAnswer={settings.showPlantDescription} />

          {!inStock && <OnTheBenchRail product={product} />}

          {/* Alternatives sit above the long read, while someone is still deciding. */}
          <ProductRelatedLinks product={product} />

          {settings.showPlantDescription && <ProductCareDetails product={product} />}
        </div>
      </div>
    </div>

      {inStock && showStickyBar && (
        <StickyBar className="!bottom-0 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">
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
                onDecrease={() => updateQuantity(product.id, cartQuantity - 1)}
                onIncrease={() => updateQuantity(product.id, cartQuantity + 1)}
                onRemove={() => removeFromCart(product.id)}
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
                className={`btn h-12 flex-1 ${
                  addedFeedback
                    ? 'btn-sage'
                    : 'btn-primary !bg-[#9e5324] hover:!bg-[#85441c] dark:!bg-[var(--color-terracotta)]'
                }`}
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
        </StickyBar>
      )}
    </>
  );
}
