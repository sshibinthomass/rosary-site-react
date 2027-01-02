import { memo, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import SEO from '../components/SEO';
import Icon from '../components/Icon';
import { ChipRail, EmptyState, PhotoBanner, StickyBar, WhatsAppButton } from '../components/storefront';
import { CATEGORIES, CURRENCY, DELIVERY_STRIP_TEXT, FREE_PLANT_THRESHOLD } from '../config/constants';
import { useCart } from '../context/CartContext';
import { CATALOG_REFRESH_EVENT } from '../utils/catalogRefresh';
import { buildPlantAdviceMessage, buildWhatsAppLink } from '../utils/nurseryMessages';
import { getStorefrontProductTitle } from '../utils/productPresentation';
import { getShopSearchMatchScore, matchesShopSearch } from '../utils/shopSearch';
import { mergeProductWithLocalEnrichment } from '../utils/productSeo';
import {
  createLatestRequestGuard,
  mergeAllShopProducts,
  normalizeLimitedCatalogItems,
  observeLoadMoreSentinel,
  shouldShowShopSkeleton,
} from '../utils/shopLoadState';

const BATCH_SIZE = 24;
const SMART_SEARCH_EXAMPLES = Object.freeze([
  'low water',
  'low light',
  'flowering',
  'cactus',
  'under 60',
]);
const SEARCH_PLACEHOLDER = 'Search plants — e.g. Jade';
const SHOP_CATEGORY_BACKGROUNDS = Object.freeze({
  'All': '/shop/category-backgrounds/all.jpg',
  'Limited': '/shop/category-backgrounds/limited.jpg',
  'Succulent': '/shop/category-backgrounds/succulent.jpg',
  'Cactus': '/shop/category-backgrounds/cactus.jpg',
  'Echeveria': '/shop/category-backgrounds/echeveria.jpg',
  'Jade': '/shop/category-backgrounds/jade.jpg',
  'Crassula': '/shop/category-backgrounds/crassula.jpg',
  'Peperomia': '/shop/category-backgrounds/peperomia.jpg',
  'Aloe': '/shop/category-backgrounds/aloe.jpg',
  'Sedum': '/shop/category-backgrounds/sedum.jpg',
  'Haworthia': '/shop/category-backgrounds/haworthia.jpg',
  'Creeper': '/shop/category-backgrounds/creeper.jpg',
  'Sansevieria': '/shop/category-backgrounds/sansevieria.jpg',
  'Indoor': '/shop/category-backgrounds/indoor.jpg',
  'Hanging': '/shop/category-backgrounds/hanging.jpg',
  'Mother': '/shop/category-backgrounds/mother.jpg',
  'Combo': '/shop/category-backgrounds/combo.jpg',
  'Others': '/shop/category-backgrounds/others.jpg',
});

/** Sort orders offered by the dropdown next to the result count. The first is the default. */
const SORT_OPTIONS = Object.freeze([
  { id: 'oldest', label: 'Oldest first' },
  { id: 'newest', label: 'Newest first' },
  { id: 'price-asc', label: 'Price: low to high' },
  { id: 'price-desc', label: 'Price: high to low' },
  { id: 'name-asc', label: 'Name A–Z' },
]);

/**
 * Quick filter chips. Each one delegates to the shop search parser so the chip
 * and the equivalent typed query can never drift apart.
 */
const QUICK_FILTERS = Object.freeze([
  { id: 'under-60', label: `Under ${CURRENCY}60`, query: 'under 60' },
  { id: 'under-100', label: `Under ${CURRENCY}100`, query: 'under 100' },
  { id: 'low-water', label: 'Low water', query: 'low water' },
  { id: 'low-light', label: 'Low light', query: 'low light' },
  { id: 'direct-sun', label: 'Direct sun', query: 'direct sun' },
  { id: 'beginner', label: 'Beginner', query: 'beginner' },
]);

const VALID_QUICK_FILTER_IDS = new Set(QUICK_FILTERS.map((filter) => filter.id));

function parseQuickFilterIds(rawValue) {
  if (!rawValue) return [];
  const seen = new Set();
  return String(rawValue)
    .split(',')
    .map((id) => id.trim())
    .filter((id) => {
      if (!VALID_QUICK_FILTER_IDS.has(id) || seen.has(id)) return false;
      seen.add(id);
      return true;
    });
}

function serializeQuickFilterIds(ids) {
  return ids.filter((id) => VALID_QUICK_FILTER_IDS.has(id)).join(',');
}
/** Searches offered when a query returns nothing. */
const NO_RESULT_SUGGESTIONS = Object.freeze([
  'Low water',
  'Echeveria',
  `Under ${CURRENCY}60`,
  'Indoor',
  'Flowering',
]);

let productServicePromise = null;
let limitedServicePromise = null;

function loadProductService() {
  if (!productServicePromise) {
    productServicePromise = import('../services/productService');
  }

  return productServicePromise;
}

function loadLimitedService() {
  if (!limitedServicePromise) {
    limitedServicePromise = import('../services/limitedService');
  }

  return limitedServicePromise;
}

/** Out of stock plants stay hidden everywhere on the storefront. */
function isProductInStock(product) {
  return product.available !== false && (product.qtyAvailable !== 'NA' || product.inStock);
}

/** Limited plants carry ids like "L12", so sort on the numeric part only. */
function getSortableProductId(product) {
  const digits = String(product?.id ?? '').replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

function getSortablePrice(product) {
  const price = Number(product?.salesPrice || product?.price);
  return Number.isFinite(price) ? price : 0;
}

function sortProducts(products, sortId) {
  const sorted = [...products];

  if (sortId === 'price-asc') {
    return sorted.sort((a, b) => getSortablePrice(a) - getSortablePrice(b));
  }
  if (sortId === 'price-desc') {
    return sorted.sort((a, b) => getSortablePrice(b) - getSortablePrice(a));
  }
  if (sortId === 'name-asc') {
    return sorted.sort((a, b) => getStorefrontProductTitle(a).localeCompare(getStorefrontProductTitle(b)));
  }
  // Ids climb as plants reach the bench, so the highest id is the newest plant.
  if (sortId === 'newest') {
    return sorted.sort((a, b) => getSortableProductId(b) - getSortableProductId(a));
  }

  // 'oldest', the default: plant #1 upwards.
  return sorted.sort((a, b) => getSortableProductId(a) - getSortableProductId(b));
}

const ShopSearchSection = memo(function ShopSearchSection({ searchQuery, onSearchChange, setSearchQuery, onSubmitSearch }) {
  return (
    <section className="pt-5">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmitSearch?.();
        }}
        className="relative flex items-center"
      >
        <Icon name="search" className="pointer-events-none absolute left-4 h-[18px] w-[18px] text-[var(--text-secondary)]" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={SEARCH_PLACEHOLDER}
          aria-label="Search plants"
          className="input h-12 pl-11 pr-12 text-base md:text-sm"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            className="absolute right-1.5 flex h-11 w-11 items-center justify-center rounded-full bg-[var(--bg-secondary)] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
            aria-label="Clear search"
          >
            <Icon name="x" className="h-4 w-4" />
          </button>
        )}
      </form>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]" aria-label="Smart search examples">
        <span className="font-bold text-[var(--text-primary)]">Try:</span>
        {SMART_SEARCH_EXAMPLES.map((example) => (
          <button
            key={example}
            type="button"
            onClick={() => setSearchQuery(example)}
            className="chip"
          >
            {example}
          </button>
        ))}
      </div>
    </section>
  );
});

export default function ShopPage() {
  const { categoryName } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { cart, cartCount, cartTotal } = useCart();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const urlSearchQuery = searchParams.get('q') || '';
  const urlFiltersParam = searchParams.get('filters') || '';
  const [searchQuery, setSearchQueryValue] = useState(urlSearchQuery);
  const activeFilterIds = useMemo(() => parseQuickFilterIds(urlFiltersParam), [urlFiltersParam]);
  const [sortId, setSortId] = useState(SORT_OPTIONS[0].id);
  const resultsRef = useRef(null);

  const [visibleCount, setVisibleCount] = useState(BATCH_SIZE);
  const [sentinelNode, setSentinelNode] = useState(null);
  const searchEnrichmentPromiseRef = useRef(null);
  const [searchEnrichmentById, setSearchEnrichmentById] = useState(null);
  const requestGuard = useMemo(() => createLatestRequestGuard(), []);
  const loadedCategoryRef = useRef(null);
  const productsCountRef = useRef(0);

  useEffect(() => {
    productsCountRef.current = products.length;
  }, [products.length]);

  // Determine selected category from URL or default to 'All'
  const selectedCategory = categoryName || 'All';
  const isCategoryPage = selectedCategory !== 'All';
  const shopCanonicalUrl = isCategoryPage
    ? `https://rosaryplanthouse.com/category/${encodeURIComponent(selectedCategory)}`
    : 'https://rosaryplanthouse.com/shop';
  const shopSeoTitle = isCategoryPage ? `${selectedCategory} Plants` : 'Shop Plants';
  const shopDescription = isCategoryPage
    ? `Browse current ${selectedCategory} plants available from Rosary Plant House.`
    : 'Search current succulents, cacti, indoor plants and limited drops from Rosary Plant House.';
  const shopHeroBackground = SHOP_CATEGORY_BACKGROUNDS[selectedCategory] || SHOP_CATEGORY_BACKGROUNDS['Others'];
  // Painted behind the band so the photograph is there before the lazy image decodes.
  const shopHeroStyle = {
    backgroundImage: `url(${shopHeroBackground})`,
    backgroundPosition: 'center',
    backgroundSize: 'cover',
  };

  // The typed search lives in ?q= so the home page spot rows can link straight to a result list.
  const setSearchQuery = useCallback((value) => {
    const nextQuery = typeof value === 'string' ? value : '';
    setSearchQueryValue(nextQuery);
    setSearchParams((previousParams) => {
      const nextParams = new URLSearchParams(previousParams);
      if (nextQuery.trim()) {
        nextParams.set('q', nextQuery);
      } else {
        nextParams.delete('q');
      }
      return nextParams;
    }, { replace: true, state: { preventScroll: true } });
  }, [setSearchParams]);

  const setActiveFilterIds = useCallback((nextIds) => {
    const serialized = serializeQuickFilterIds(nextIds);
    setSearchParams((previousParams) => {
      const nextParams = new URLSearchParams(previousParams);
      if (serialized) {
        nextParams.set('filters', serialized);
      } else {
        nextParams.delete('filters');
      }
      return nextParams;
    }, { replace: false, state: { preventScroll: true } });
  }, [setSearchParams]);

  const handleQuickFilterToggle = useCallback((id) => {
    if (id === 'all') {
      setActiveFilterIds([]);
      return;
    }
    const exists = activeFilterIds.includes(id);
    const nextIds = exists
      ? activeFilterIds.filter((item) => item !== id)
      : [...activeFilterIds, id];
    setActiveFilterIds(nextIds);
  }, [activeFilterIds, setActiveFilterIds]);

  const handleRemoveFilter = useCallback((id) => {
    setActiveFilterIds(activeFilterIds.filter((item) => item !== id));
  }, [activeFilterIds, setActiveFilterIds]);

  const handleClearAllFilters = useCallback(() => {
    setActiveFilterIds([]);
  }, [setActiveFilterIds]);

  const scrollToResults = useCallback(() => {
    if (typeof window === 'undefined') return;
    window.requestAnimationFrame(() => {
      resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }, []);

  useEffect(() => {
    setSearchQueryValue((currentQuery) => (currentQuery === urlSearchQuery ? currentQuery : urlSearchQuery));
  }, [urlSearchQuery]);

  const loadProducts = useCallback(async ({ silent = false, forceRevalidate = false } = {}) => {
    const requestId = requestGuard.next();
    const hasDisplayedForCategory =
      loadedCategoryRef.current === selectedCategory && productsCountRef.current > 0;

    if (shouldShowShopSkeleton({ hasDisplayedProducts: hasDisplayedForCategory, silent })) {
      setLoading(true);
    }
    if (!silent) {
      setLoadError(false);
    }

    try {
      if (selectedCategory === 'Limited') {
        const { getLimitedPlants } = await loadLimitedService();
        const limited = await getLimitedPlants({ forceRevalidate });
        if (!requestGuard.isCurrent(requestId)) return;
        loadedCategoryRef.current = selectedCategory;
        setProducts(normalizeLimitedCatalogItems(limited));
        setLoadError(false);
        return;
      }

      // The whole catalogue, in one cached read. A paged first fetch would come
      // back in Firestore's lexicographic id order ("99" before "313"), so it
      // can neither be sorted nor counted honestly, and the full list is needed
      // for search, filters and the result count anyway.
      if (selectedCategory !== 'All') {
        const { getProducts } = await loadProductService();
        const categoryProducts = await getProducts(selectedCategory, { forceRevalidate });
        if (!requestGuard.isCurrent(requestId)) return;
        loadedCategoryRef.current = selectedCategory;
        setProducts(categoryProducts || []);
        setLoadError(false);
        return;
      }

      let normalItems = null;
      let limitedItems = null;
      let normalSettled = false;
      let limitedSettled = false;
      let normalFailed = false;
      let limitedFailed = false;

      // Start both fetches concurrently and attach the limited handler first so
      // when both hit cache they resolve into a single state update, while a
      // slow or failing limited fetch never blocks or empties normal plants.
      const limitedTask = loadLimitedService()
        .then(({ getLimitedPlants }) => getLimitedPlants({ forceRevalidate }))
        .then((limited) => {
          limitedItems = normalizeLimitedCatalogItems(limited);
          limitedSettled = true;
          if (!requestGuard.isCurrent(requestId)) return;
          if (normalSettled && Array.isArray(normalItems)) {
            loadedCategoryRef.current = selectedCategory;
            setProducts(
              mergeAllShopProducts({
                normalProducts: normalItems,
                limitedProducts: limitedItems,
              })
            );
            setLoadError(false);
          }
        })
        .catch((error) => {
          limitedSettled = true;
          limitedFailed = true;
          console.warn('Error loading limited plants:', error);
        });

      const normalTask = loadProductService()
        .then(({ getProducts }) => getProducts(null, { forceRevalidate }))
        .then((normal) => {
          normalItems = normal || [];
          normalSettled = true;
          if (!requestGuard.isCurrent(requestId)) return;
          loadedCategoryRef.current = selectedCategory;
          setProducts((previousProducts) =>
            mergeAllShopProducts({
              normalProducts: normalItems,
              limitedProducts: limitedSettled ? limitedItems : null,
              previousProducts,
              preservePreviousLimited: hasDisplayedForCategory,
            })
          );
          setLoadError(false);
          setLoading(false);
        })
        .catch((error) => {
          normalSettled = true;
          normalFailed = true;
          console.error('Error loading products:', error);
        });

      await Promise.allSettled([limitedTask, normalTask]);

      if (!requestGuard.isCurrent(requestId)) return;
      if (!Array.isArray(normalItems) && Array.isArray(limitedItems) && !hasDisplayedForCategory) {
        loadedCategoryRef.current = selectedCategory;
        setProducts(limitedItems);
        setLoadError(false);
      } else if (normalFailed && limitedFailed && !hasDisplayedForCategory) {
        setLoadError(true);
      }
    } catch (error) {
      console.error('Error loading products:', error);
      if (requestGuard.isCurrent(requestId) && !hasDisplayedForCategory) {
        setLoadError(true);
      }
    } finally {
      if (requestGuard.isCurrent(requestId)) {
        setLoading(false);
      }
    }
  }, [requestGuard, selectedCategory]);

  const loadSearchEnrichment = useCallback(() => {
    if (searchEnrichmentById) return Promise.resolve(searchEnrichmentById);
    if (searchEnrichmentPromiseRef.current) return searchEnrichmentPromiseRef.current;
    if (typeof fetch !== 'function') return Promise.resolve(null);

    searchEnrichmentPromiseRef.current = fetch('/product-seo-index.json', { cache: 'force-cache' })
      .then((response) => (response.ok ? response.json() : []))
      .then((localProducts) => {
        const localProductsById = new Map(
          (Array.isArray(localProducts) ? localProducts : [])
            .filter((product) => product?.id)
            .map((product) => [String(product.id), product])
        );
        setSearchEnrichmentById(localProductsById);
        return localProductsById;
      })
      .catch((error) => {
        console.warn('Could not load local product search enrichment:', error);
        searchEnrichmentPromiseRef.current = null;
        return null;
      });

    return searchEnrichmentPromiseRef.current;
  }, [searchEnrichmentById]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const handleCatalogRefresh = (event) => {
      const reason = event?.detail?.reason;
      const forceRevalidate = reason === 'resume' || reason === 'app-active';
      loadProducts({ silent: true, forceRevalidate });
    };

    window.addEventListener(CATALOG_REFRESH_EVENT, handleCatalogRefresh);
    return () => window.removeEventListener(CATALOG_REFRESH_EVENT, handleCatalogRefresh);
  }, [loadProducts]);

  // Load products when category changes
  useEffect(() => {
    let frameId = null;
    let timeoutId = null;
    let fallbackId = null;
    let started = false;
    let cancelled = false;

    const startLoadingProducts = () => {
      if (cancelled || started) return;
      started = true;
      loadProducts({ silent: false });
    };

    if (typeof window !== 'undefined' && 'requestAnimationFrame' in window) {
      // Yield one frame so the shell paints first...
      frameId = window.requestAnimationFrame(() => {
        timeoutId = window.setTimeout(startLoadingProducts, 0);
      });
      // ...but a hidden or backgrounded tab never gets that frame, and the
      // catalogue would sit on skeletons until the tab came forward.
      fallbackId = window.setTimeout(startLoadingProducts, 200);
    } else {
      timeoutId = setTimeout(startLoadingProducts, 0);
    }

    setVisibleCount(BATCH_SIZE);
    return () => {
      cancelled = true;
      requestGuard.invalidate();
      if (frameId !== null) window.cancelAnimationFrame(frameId);
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      if (fallbackId !== null) window.clearTimeout(fallbackId);
    };
  }, [loadProducts, requestGuard]);

  const activeQuickFilters = useMemo(
    () => QUICK_FILTERS.filter((filter) => activeFilterIds.includes(filter.id)),
    [activeFilterIds]
  );

  useEffect(() => {
    if (searchEnrichmentById) return;
    if (searchQuery.trim().length < 2 && activeQuickFilters.length === 0) return;
    loadSearchEnrichment();
  }, [activeQuickFilters.length, loadSearchEnrichment, searchEnrichmentById, searchQuery]);

  const enrichProduct = useCallback((product) => {
    const localProduct = searchEnrichmentById?.get(String(product.id));
    return localProduct ? mergeProductWithLocalEnrichment(product, localProduct) : product;
  }, [searchEnrichmentById]);

  // Stock is the one filter that always applies.
  const stockedProducts = useMemo(() => products.filter(isProductInStock), [products]);

  const filteredSearchEntries = useMemo(() => {
    const query = searchQuery.trim();
    if (!query && activeQuickFilters.length === 0) {
      return stockedProducts.map((product) => ({ product, score: 0 }));
    }

    const q = query.toLowerCase();
    return stockedProducts.reduce((matches, product) => {
      const searchableProduct = enrichProduct(product);

      for (const filter of activeQuickFilters) {
        if (!matchesShopSearch(searchableProduct, filter.query)) {
          return matches;
        }
      }

      if (!query) {
        matches.push({ product, score: 0 });
        return matches;
      }

      const name = [
        searchableProduct.title,
        searchableProduct.commonName,
        searchableProduct.schema?.name,
      ].filter(Boolean).join(' ').toLowerCase();
      const category = (
        searchableProduct.category ||
        searchableProduct.careGuide?.siteCategory ||
        ''
      ).toLowerCase();

      if (name.includes(q) || category.includes(q)) {
        matches.push({ product, score: 0 });
        return matches;
      }

      const score = getShopSearchMatchScore(searchableProduct, query);
      if (score !== null) {
        matches.push({ product, score });
      }
      return matches;
    }, []);
  }, [activeQuickFilters, enrichProduct, searchQuery, stockedProducts]);

  const sortedProducts = useMemo(() => {
    const query = searchQuery.trim();
    const sortedBase = sortProducts(
      filteredSearchEntries.map((entry) => entry.product),
      sortId
    );
    if (!query) return sortedBase;

    const scoreById = new Map(
      filteredSearchEntries.map((entry) => [String(entry.product.id), entry.score])
    );
    return sortedBase
      .map((product, index) => ({
        product,
        index,
        score: scoreById.get(String(product.id)) ?? 0,
      }))
      .sort((a, b) => (a.score - b.score) || (a.index - b.index))
      .map((entry) => entry.product);
  }, [filteredSearchEntries, searchQuery, sortId]);

  const quickFilterOptions = useMemo(() => [
    { id: 'all', label: isCategoryPage ? `All ${selectedCategory}` : 'All plants' },
    ...QUICK_FILTERS.map((filter) => ({ id: filter.id, label: filter.label })),
  ], [isCategoryPage, selectedCategory]);
  const selectedChipValues = activeFilterIds.length > 0 ? activeFilterIds : ['all'];

  // Categories stay reachable from the page itself, not only from the drawer.
  const categoryOptions = useMemo(
    () => ['All', 'Limited', ...CATEGORIES].map((category) => ({ id: category, label: category })),
    []
  );

  const handleCategoryClick = useCallback((category) => {
    if (category === 'All') {
      navigate('/shop', { state: { preventScroll: true } });
    } else {
      navigate(`/category/${encodeURIComponent(category)}`, { state: { preventScroll: true } });
    }
  }, [navigate]);

  // The band copy counts what is actually on the bench right now.
  const benchCount = stockedProducts.length;
  const benchLowestPrice = useMemo(() => stockedProducts.reduce((lowest, product) => {
    const price = getSortablePrice(product);
    if (price <= 0) return lowest;
    return lowest === null || price < lowest ? price : lowest;
  }, null), [stockedProducts]);
  const bandDescription = benchCount > 0 && benchLowestPrice !== null
    ? `${benchCount} plants on the bench today. All from ${CURRENCY}${benchLowestPrice.toLocaleString('en-IN')}.`
    : shopDescription;

  // Reset visible count when the visible set changes.
  useEffect(() => {
    setVisibleCount(BATCH_SIZE);
  }, [searchQuery, urlFiltersParam]);

  // Products to actually render (batched)
  const visibleProducts = useMemo(() => sortedProducts.slice(0, visibleCount), [sortedProducts, visibleCount]);
  const hasMore = visibleCount < sortedProducts.length;

  const handleLoadMore = useCallback(() => {
    setVisibleCount((prev) => Math.min(prev + BATCH_SIZE, sortedProducts.length));
  }, [sortedProducts.length]);

  // IntersectionObserver for infinite scroll using callback-ref sentinel state
  // so remounted sentinel nodes are always observed cleanly.
  useEffect(() => {
    return observeLoadMoreSentinel({
      node: sentinelNode,
      hasMore,
      onLoadMore: handleLoadMore,
    });
  }, [sentinelNode, hasMore, handleLoadMore, visibleCount]);

  const homeSchema = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "name": "Rosary Plant House",
    "image": "https://rosaryplanthouse.com/hero-bg.jpg",
    "description": "Buy rare succulents, cacti, and indoor plants online from Rosary Plant House, Coonoor, Nilgiris.",
    "address": {
      "@type": "PostalAddress",
      "streetAddress": "Samayapuram, Alwarpet",
      "addressLocality": "Coonoor, The Nilgiris",
      "addressRegion": "Tamil Nadu",
      "addressCountry": "IN"
    },
    "telephone": "+917904050237",
    "priceRange": "₹"
  };

  const hasCart = cart.length > 0;

  return (
    <div className={`mx-auto w-full max-w-6xl px-4 sm:px-6 ${hasCart ? 'pb-44' : 'pb-24'}`}>
      <SEO
        title={shopSeoTitle}
        description="Shop succulents, cacti, indoor plants and balcony plants from Rosary Plant House, Coonoor. Search and choose plants with safe packing and support."
        canonicalUrl={shopCanonicalUrl}
        schemaData={homeSchema}
      />

      {/* Category band */}
      <section className="pt-3">
        <div className="overflow-hidden rounded-[28px] bg-[var(--bg-tertiary)]" style={shopHeroStyle}>
          <PhotoBanner
            src={shopHeroBackground}
            alt={isCategoryPage ? `${selectedCategory} plants on the Rosary Plant House bench` : 'Plants on the Rosary Plant House bench'}
            height="h-[190px]"
          >
            <h1
              className="font-display text-[27px] leading-tight text-[#f9f4ed] sm:text-[30px]"
              aria-label={isCategoryPage ? `Shop ${selectedCategory} plants` : 'Shop live plants'}
            >
              {isCategoryPage ? selectedCategory : 'Shop live plants'}
            </h1>
            <p className="mt-2 text-[13px] leading-relaxed text-[var(--color-sage-200)]">
              {bandDescription}
            </p>
          </PhotoBanner>
        </div>

        {isCategoryPage && (
          <p className="mt-3 text-[13px] text-[var(--text-secondary)]">
            Browsing{' '}
            <strong className="font-extrabold text-[var(--color-forest)]">{selectedCategory}</strong>{' '}
            plants &mdash; every one lifted from our own bench.
          </p>
        )}

        <div className="relative mt-3">
          <ChipRail
            className="pr-8 md:mx-0 md:flex-wrap md:overflow-visible md:px-0 md:pr-0"
            ariaLabel="Browse categories"
            options={categoryOptions}
            value={selectedCategory}
            onChange={handleCategoryClick}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[var(--bg-primary)] to-transparent md:hidden"
          />
        </div>
      </section>

      {/* Search */}
      <ShopSearchSection
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        setSearchQuery={(example) => {
          setSearchQuery(example);
          scrollToResults();
        }}
        onSubmitSearch={scrollToResults}
      />

      {/* Result line, sort and quick filters */}
      <section className="pt-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[13px] text-[var(--text-secondary)]">
            {loading
              ? 'Loading plants…'
              : loadError
                ? 'Could not load catalogue'
                : `${sortedProducts.length} plants in stock`}
          </span>
          <div className="relative shrink-0">
            <Icon
              name="sliders"
              className="pointer-events-none absolute left-3.5 top-1/2 h-[15px] w-[15px] -translate-y-1/2 text-[var(--text-primary)]"
            />
            <select
              value={sortId}
              onChange={(event) => setSortId(event.target.value)}
              aria-label="Sort plants"
              className="min-h-11 w-full appearance-none rounded-full border border-[var(--border-color)] bg-[var(--bg-secondary)] py-2 pl-[38px] pr-9 text-base font-semibold text-[var(--text-primary)] outline-none transition-colors hover:border-[var(--color-terracotta)] focus:border-[var(--color-terracotta)] md:text-[13px]"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
            <Icon
              name="chevron-down"
              className="pointer-events-none absolute right-3.5 top-1/2 h-[15px] w-[15px] -translate-y-1/2 text-[var(--text-secondary)]"
            />
          </div>
        </div>

        <div className="relative mt-2.5">
          <ChipRail
            className="pr-8 md:mx-0 md:flex-wrap md:overflow-visible md:px-0 md:pr-0"
            ariaLabel="Quick plant filters"
            options={quickFilterOptions}
            values={selectedChipValues}
            onChange={handleQuickFilterToggle}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[var(--bg-primary)] to-transparent md:hidden"
          />
        </div>

        {activeQuickFilters.length > 0 && (
          <div
            className="mt-2.5 flex flex-wrap items-center gap-2"
            aria-label="Applied filters"
          >
            {activeQuickFilters.map((filter) => (
              <button
                key={filter.id}
                type="button"
                onClick={() => handleRemoveFilter(filter.id)}
                className="chip chip-active gap-1.5"
                aria-label={`Remove ${filter.label} filter`}
              >
                <span>{filter.label}</span>
                <Icon name="x" className="h-3.5 w-3.5" />
              </button>
            ))}
            <button
              type="button"
              onClick={handleClearAllFilters}
              className="chip border-dashed text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Clear all
            </button>
          </div>
        )}
      </section>

      {/* Slim delivery strip (shown once per page) */}
      <div
        className="mt-4 flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-sage-300)] bg-[var(--color-sage-100)] px-3.5 py-2.5 text-center text-[13px] font-medium leading-snug text-[var(--color-sage-900)] dark:border-[var(--color-sage-700)] dark:bg-[var(--color-sage-900)] dark:text-[var(--color-sage-100)]"
        role="note"
      >
        <Icon name="package" className="h-4 w-4 shrink-0 text-[var(--color-sage-700)] dark:text-[var(--color-sage-300)]" />
        <span>{DELIVERY_STRIP_TEXT}</span>
      </div>

      {/* Listing */}
      <section ref={resultsRef} className="scroll-mt-24 pt-4">
        {loading ? (
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-2 md:gap-5 lg:grid-cols-3">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="card-soft flex flex-col">
                <div className="skeleton-shimmer aspect-[4/3] w-full" />
                <div className="flex flex-col gap-3.5 px-5 pb-5 pt-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 space-y-2">
                      <div className="skeleton-shimmer h-4 w-3/4 rounded-full" />
                      <div className="skeleton-shimmer h-3 w-1/3 rounded-full" />
                    </div>
                    <div className="skeleton-shimmer h-8 w-16 shrink-0 rounded-full" />
                  </div>
                  <div className="flex gap-2">
                    <div className="skeleton-shimmer h-10 flex-1 rounded-2xl" />
                    <div className="skeleton-shimmer h-10 flex-1 rounded-2xl" />
                    <div className="skeleton-shimmer h-10 flex-1 rounded-2xl" />
                  </div>
                  <div className="skeleton-shimmer h-[46px] w-full rounded-full" />
                </div>
              </div>
            ))}
          </div>
        ) : loadError ? (
          <EmptyState
            icon="alert"
            title="Could not load plants right now"
            description="We had trouble reaching our nursery catalogue. Check your connection and try again."
          >
            <div className="flex flex-wrap justify-center gap-2.5">
              <button
                type="button"
                onClick={() => loadProducts({ silent: false, forceRevalidate: true })}
                className="btn btn-primary"
              >
                Retry
              </button>
              <WhatsAppButton href={buildWhatsAppLink(buildPlantAdviceMessage())} tone="sage">
                Ask on WhatsApp
              </WhatsAppButton>
            </div>
          </EmptyState>
        ) : sortedProducts.length === 0 ? (
          searchQuery.trim() ? (
            /* No results dead end */
            <div className="flex flex-col items-center px-2 pt-6 text-center">
              <span className="mb-5 flex h-[92px] w-[92px] items-center justify-center rounded-full bg-[var(--bg-tertiary)] text-[var(--text-secondary)]">
                <Icon name="search" className="h-10 w-10" strokeWidth={2} />
              </span>
              <h2 className="mb-2.5 font-display text-2xl text-[var(--text-primary)]">
                No plant called &ldquo;{searchQuery.trim()}&rdquo;
              </h2>
              <p className="mb-7 max-w-[320px] text-[15px] leading-relaxed text-[var(--text-secondary)]">
                We grow succulents and cacti, so tropical foliage is outside our bench. Try a name, a care need or a budget.
              </p>

              <div className="w-full max-w-md text-left">
                <p className="eyebrow mb-3">Try instead</p>
                <div className="flex flex-wrap gap-2">
                  {NO_RESULT_SUGGESTIONS.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => {
                        setSearchQuery(suggestion);
                        scrollToResults();
                      }}
                      className="chip"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>

              <div className="panel-deep mt-7 w-full max-w-md px-5 py-5 text-left">
                <p className="mb-2 font-display text-[18px] text-[var(--panel-deep-text)]">
                  Looking for something specific?
                </p>
                <p className="mb-4 text-[13px] leading-relaxed text-[var(--panel-deep-muted)]">
                  Ask us. If we do not grow it we will say so, and sometimes we have it on the bench before it reaches the site.
                </p>
                <WhatsAppButton href={buildWhatsAppLink(buildPlantAdviceMessage({ query: searchQuery.trim() }))}>
                  Ask the nursery
                </WhatsAppButton>
              </div>
            </div>
          ) : activeQuickFilters.length > 0 ? (
            <EmptyState
              icon="sliders"
              title="Nothing matches all selected filters"
              description="Try removing one of your filters or clear them all to see the whole list."
            >
              <button type="button" onClick={handleClearAllFilters} className="btn btn-accent !bg-[#9e5324] hover:!bg-[#85441c] dark:!bg-[var(--color-terracotta)]">
                Clear all
              </button>
            </EmptyState>
          ) : (
            <EmptyState
              icon="sprout"
              title="This bench is empty"
              description="Everything here is off the bench right now. Browse the whole nursery, or check back in a few days."
            >
              <Link to="/shop" className="btn btn-accent !bg-[#9e5324] hover:!bg-[#85441c] dark:!bg-[var(--color-terracotta)]">Browse all plants</Link>
            </EmptyState>
          )
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2.5 md:grid-cols-2 md:gap-5 lg:grid-cols-3">
              {visibleProducts.map((product, index) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  index={index}
                />
              ))}
            </div>

            {/* Infinite scroll sentinel & tappable fallback */}
            {hasMore && (
              <div ref={setSentinelNode} className="flex flex-col items-center gap-2 py-8">
                <button
                  type="button"
                  onClick={handleLoadMore}
                  className="btn btn-secondary min-h-11 px-6 text-sm"
                >
                  Load more plants
                </button>
                <span className="text-xs text-[var(--text-secondary)]">
                  Showing {visibleProducts.length} of {sortedProducts.length} plants
                </span>
              </div>
            )}
          </>
        )}
      </section>

      {/* Closing cards */}
      {sortedProducts.length > 0 && (
        <section className="mt-6 space-y-4">
          <div className="panel-deep px-5 py-6">
            <h2 className="mb-2 font-display text-[20px] text-[var(--panel-deep-text)]">
              Free plant over {CURRENCY}{FREE_PLANT_THRESHOLD}
            </h2>
            <p className="text-sm leading-relaxed text-[var(--panel-deep-muted)]">
              Order above {CURRENCY}{FREE_PLANT_THRESHOLD} and we add a complimentary plant. Post a story from a previous order and tag us for another.
            </p>
            <p className="mt-3 text-[13px] text-[var(--panel-deep-muted)]">
              No pot included unless mentioned
            </p>
          </div>

          <div className="rounded-[28px] bg-[var(--color-sage-100)] px-5 py-6">
            <h2 className="mb-1.5 font-display text-[19px] text-[var(--color-sage-900)]">Not sure which one?</h2>
            <p className="mb-4 text-[13px] leading-relaxed text-[var(--color-sage-800)]">
              Tell us your balcony direction and how often you water. We will pick three that will actually live.
            </p>
            <WhatsAppButton href={buildWhatsAppLink(buildPlantAdviceMessage())} tone="sage">
              Ask on WhatsApp
            </WhatsAppButton>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a href="https://wa.me/917904050237" target="_blank" rel="noopener noreferrer" className="chip">
              <Icon name="whatsapp" filled className="h-4 w-4" />
              Ask before ordering
            </a>
            <a href="https://instagram.com/rosary_plant_house" target="_blank" rel="noopener noreferrer" className="chip">
              <Icon name="instagram" className="h-4 w-4" />
              Follow on Instagram
            </a>
            <Link to="/reviews" className="chip">
              <Icon name="star" className="h-4 w-4" />
              Reviews
            </Link>
          </div>
        </section>
      )}

      {/* Sticky cart bar */}
      {hasCart && (
        <StickyBar>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-[var(--text-secondary)]">
              {cartCount} {cartCount === 1 ? 'plant' : 'plants'} in cart
            </p>
            <p className="font-display text-xl text-[var(--text-primary)]">
              {CURRENCY}{cartTotal.toLocaleString('en-IN')}
            </p>
          </div>
          <Link to="/cart" className="btn btn-accent shrink-0 px-6 !bg-[#9e5324] hover:!bg-[#85441c] dark:!bg-[var(--color-terracotta)]">Review cart</Link>
        </StickyBar>
      )}
    </div>
  );
}
