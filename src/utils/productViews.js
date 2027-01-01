import plantViews from '../data/plantViews.json' with { type: 'json' };
import { resolveImageUrl } from './imageCompressor.js';

const VIEW_LABELS = {
  best: 'Best',
  front: 'Front',
  top: 'Top',
};

/**
 * Returns the gallery items for a selected plant detail view (modal or page).
 * Additional local angle views (best/front/top) are appended strictly here so
 * catalog cards only ever load the primary /sale_plants/<id>.jpg image.
 *
 * @param {object} product
 * @returns {Array<{ src: string, label: string | null }>}
 */
export function getProductGalleryImages(product) {
  if (!product) return [];

  const fallbackPath = product.id
    ? `/sale_plants/${product.id}.jpg`
    : '/placeholder-plant.jpg';

  const baseImages = (
    Array.isArray(product.imageUrls) && product.imageUrls.length > 0
      ? product.imageUrls
      : [product.imageUrl || fallbackPath]
  ).map(resolveImageUrl);

  const pid = product.id != null ? String(product.id) : '';
  const entry = pid ? plantViews[pid] : null;
  const normalizedPrimaryPath = (baseImages[0]?.split('?')[0] || '').replace(
    /^https?:\/\/(?:www\.)?rosaryplanthouse\.com/,
    ''
  );
  const isLocalPrimary =
    baseImages.length === 1 &&
    normalizedPrimaryPath === `/sale_plants/${pid}.jpg`;

  if (!entry || !isLocalPrimary) {
    return baseImages.map((src, index) => ({
      src,
      label: baseImages.length > 1 ? `Photo ${index + 1}` : null,
    }));
  }

  return [
    { src: baseImages[0], label: VIEW_LABELS[entry.primary] || 'Best' },
    ...entry.extras.map((view) => ({
      src: resolveImageUrl(`/sale_plants/views/${pid}-${view}.jpg`),
      label: VIEW_LABELS[view] || view,
    })),
  ];
}
