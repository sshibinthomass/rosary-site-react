import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CURRENCY } from '../config/constants';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { getProductRelatedSeoLinks } from '../utils/contentHubs';
import { resolveImageUrl } from '../utils/imageCompressor';
import { buildModalLinkNavigation } from '../utils/navResilience';
import { getStorefrontProductTitle } from '../utils/productPresentation';
import {
  getPrimaryProductImage,
  getProductPath,
  getProductPrice,
  getProductPublicCategory,
} from '../utils/productSeo';

function extractPlantGenus(product = {}) {
  const candidates = [
    product.botanicalName,
    product.scientificName,
    product.identity?.botanicalName,
    product.identity?.scientificName,
  ];
  for (const raw of candidates) {
    const cleaned = String(raw || '').trim();
    if (!cleaned) continue;
    const genus = cleaned.split(/\s+/)[0].toLowerCase().replace(/[^a-z]/g, '');
    if (genus.length >= 3) return genus;
  }
  return '';
}

function isRelatedPlantInStock(item = {}) {
  return item?.available !== false && (item?.qtyAvailable !== 'NA' || item?.inStock);
}

/**
 * Selects up to `limit` in-stock related plants sharing category or genus
 * with `product`, excluding `product` itself.
 */
function selectRelatedPlants(product, catalog = [], { limit = 6 } = {}) {
  if (!product?.id || !Array.isArray(catalog) || catalog.length === 0) return [];
  const currentId = String(product.id);
  const currentCategory = getProductPublicCategory(product);
  const currentRawCategory = String(product.category || '').trim().toLowerCase();
  const currentGenus = extractPlantGenus(product);

  const scored = [];
  for (const item of catalog) {
    if (!item?.id || String(item.id) === currentId) continue;
    if (!isRelatedPlantInStock(item)) continue;

    const itemCategory = getProductPublicCategory(item);
    const itemRawCategory = String(item.category || '').trim().toLowerCase();
    const itemGenus = extractPlantGenus(item);

    const sameCategory =
      (currentCategory && itemCategory === currentCategory) ||
      (currentRawCategory && itemRawCategory === currentRawCategory);
    const sameGenus = Boolean(currentGenus && itemGenus && itemGenus === currentGenus);

    if (!sameCategory && !sameGenus) continue;

    const score = (sameGenus ? 2 : 0) + (sameCategory ? 1 : 0);
    scored.push({ item, score });
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.item);
}

function LinkGroup({ title, links }) {
  if (!Array.isArray(links) || links.length === 0) return null;

  return (
    <div>
      <h3 className="mb-2.5 font-display text-[21px] text-[var(--text-primary)]">{title}</h3>
      <div className="flex flex-wrap gap-2">
        {links.map((link) => (
          <Link
            key={link.path}
            to={link.path}
            className="inline-flex min-h-[44px] items-center rounded-full border border-[var(--border-color)] px-3.5 py-2 text-[13px] font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--color-terracotta)] hover:text-[var(--color-accent-700)] dark:hover:text-[var(--color-accent-300)]"
          >
            {link.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

function RelatedPlantCard({ product, backgroundLocation }) {
  const { addToCart, isInCart } = useCart();
  const { error } = useToast();
  const title = getStorefrontProductTitle(product);
  const price = getProductPrice(product);
  const inCart = isInCart(product.id);
  const inStock = isRelatedPlantInStock(product);
  const image = resolveImageUrl(getPrimaryProductImage(product)) || '/placeholder-plant.jpg';
  const targetPath = getProductPath(product);
  const { state, replace } = buildModalLinkNavigation({
    targetPath,
    backgroundLocation,
    product,
  });

  const handleAdd = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    try {
      await addToCart({ ...product, id: product.id, name: title, price: price || 0 }, 1);
    } catch {
      error('Failed to add to cart');
    }
  };

  return (
    <div className="flex w-[164px] shrink-0 flex-col overflow-hidden rounded-[20px] border border-[var(--border-color)] bg-[var(--bg-secondary)]">
      <Link to={targetPath} state={state} replace={replace} className="block">
        <img
          src={image}
          alt={title}
          loading="lazy"
          width="164"
          height="124"
          className="washed aspect-[4/3] w-full object-cover"
          onError={(event) => {
            event.currentTarget.src = '/placeholder-plant.jpg';
          }}
        />
      </Link>
      <div className="flex flex-1 flex-col gap-1.5 p-2.5">
        <p className="text-[12px] text-[var(--text-secondary)]">Plant #{product.id}</p>
        <Link
          to={targetPath}
          state={state}
          replace={replace}
          className="line-clamp-2 font-display text-sm leading-tight text-[var(--text-primary)] hover:text-[var(--color-accent-700)] dark:hover:text-[var(--color-accent-300)]"
        >
          {title}
        </Link>
        {price !== null && (
          <p className="text-[13px] font-bold text-[var(--text-primary)]">
            {CURRENCY}{price.toLocaleString('en-IN')}
          </p>
        )}
        {inStock && (
          <button
            type="button"
            onClick={handleAdd}
            className={`mt-auto inline-flex min-h-[44px] w-full items-center justify-center rounded-full px-3 text-xs font-semibold transition-opacity hover:opacity-90 ${
              inCart
                ? 'bg-[var(--color-sage-200)] text-[var(--color-sage-900)]'
                : 'bg-[var(--color-terracotta)] text-[#fff9f0] dark:text-[#201e1d]'
            }`}
          >
            {inCart ? 'In cart' : 'Add to cart'}
          </button>
        )}
      </div>
    </div>
  );
}

export function RelatedPlantsCards({ product, backgroundLocation, limit = 6 }) {
  const [catalog, setCatalog] = useState([]);

  useEffect(() => {
    let active = true;
    import('../services/productService')
      .then(({ getProducts }) => getProducts(null))
      .then((items) => {
        if (active) setCatalog(Array.isArray(items) ? items : []);
      })
      .catch(() => {
        if (active) setCatalog([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const relatedPlantCards = useMemo(
    () => selectRelatedPlants(product, catalog, { limit }),
    [catalog, product, limit]
  );

  if (relatedPlantCards.length === 0) return null;

  return (
    <div>
      <h3 className="mb-2.5 font-display text-[21px] text-[var(--text-primary)]">Related plants</h3>
      <div className="no-scrollbar -mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
        {relatedPlantCards.map((item) => (
          <RelatedPlantCard key={item.id} product={item} backgroundLocation={backgroundLocation} />
        ))}
      </div>
    </div>
  );
}

export default function ProductRelatedLinks({
  product,
  backgroundLocation,
  showCareGuides = true,
  showProblemGuides = true,
  showRelatedProducts = true,
}) {
  const links = getProductRelatedSeoLinks(product);
  const [catalog, setCatalog] = useState([]);

  useEffect(() => {
    let active = true;
    import('../services/productService')
      .then(({ getProducts }) => getProducts(null))
      .then((items) => {
        if (active) setCatalog(Array.isArray(items) ? items : []);
      })
      .catch(() => {
        if (active) setCatalog([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const relatedPlantCards = useMemo(
    () => selectRelatedPlants(product, catalog, { limit: 6 }),
    [catalog, product]
  );

  const hasLinks =
    relatedPlantCards.length > 0 ||
    (showRelatedProducts && links.products.length > 0) ||
    links.plants.length > 0 ||
    (showCareGuides && links.careGuides.length > 0) ||
    (showProblemGuides && links.problemGuides.length > 0);

  if (!hasLinks) return null;

  return (
    <section className="mt-7 grid gap-6" aria-label="Related plant pages and guides">
      {relatedPlantCards.length > 0 ? (
        <div>
          <h3 className="mb-2.5 font-display text-[21px] text-[var(--text-primary)]">Related plants</h3>
          <div className="no-scrollbar -mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
            {relatedPlantCards.map((item) => (
              <RelatedPlantCard key={item.id} product={item} backgroundLocation={backgroundLocation} />
            ))}
          </div>
        </div>
      ) : (
        <LinkGroup title="Related plants" links={links.plants} />
      )}
      {showCareGuides && <LinkGroup title="Related care guides" links={links.careGuides} />}
      {showProblemGuides && <LinkGroup title="Related problem guides" links={links.problemGuides} />}
      {showRelatedProducts && <LinkGroup title="Related products" links={links.products} />}
    </section>
  );
}
