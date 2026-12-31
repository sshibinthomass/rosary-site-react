// Google Analytics 4 (property: rosary-plant-house, stream: rosaryplanthouse.com)
export const GA_MEASUREMENT_ID = 'G-62G5XG8G8V';

let initialized = false;

function isProductionSite() {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host === 'rosaryplanthouse.com' || host === 'www.rosaryplanthouse.com';
}

export function initAnalytics() {
  if (initialized || !isProductionSite()) return false;
  initialized = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function gtag() { window.dataLayer.push(arguments); };
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
  document.head.appendChild(script);
  window.gtag('js', new Date());
  // SPA: page_view is sent manually on route change.
  window.gtag('config', GA_MEASUREMENT_ID, { send_page_view: false });
  return true;
}

export function trackEvent(name, params = {}) {
  if (!isProductionSite() || typeof window.gtag !== 'function') return;
  try { window.gtag('event', name, params); } catch { /* analytics must never break the shop */ }
}

export function trackPageView(path) {
  trackEvent('page_view', {
    page_path: path,
    page_location: `${window.location.origin}${path}`,
    page_title: document.title,
  });
}

export function toGaItem(item, quantity = item?.quantity || 1) {
  return {
    item_id: String(item?.productId ?? item?.id ?? ''),
    item_name: item?.name || item?.title || 'Plant',
    item_category: item?.category || item?.publicCategory || 'Plants',
    price: Number(item?.salesPrice ?? item?.price ?? 0),
    quantity,
  };
}

export function trackViewItem(product) {
  if (!product) return;
  const item = toGaItem(product, 1);
  trackEvent('view_item', { currency: 'INR', value: item.price, items: [item] });
}

export function trackAddToCart(product, quantity = 1) {
  const item = toGaItem(product, quantity);
  trackEvent('add_to_cart', { currency: 'INR', value: item.price * quantity, items: [item] });
}

export function trackBeginCheckout(items, value) {
  trackEvent('begin_checkout', {
    currency: 'INR',
    value,
    items: (items || []).map((item) => toGaItem(item)),
  });
}

export function trackPurchase({ transactionId, items, value, shipping }) {
  trackEvent('purchase', {
    transaction_id: transactionId || '',
    currency: 'INR',
    value,
    shipping,
    items: (items || []).map((item) => toGaItem(item)),
  });
}
