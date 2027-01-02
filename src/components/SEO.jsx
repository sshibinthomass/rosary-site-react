import { useLayoutEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import {
  buildProductStructuredData,
  DEFAULT_SEO_IMAGE_PATH,
  PRODUCT_SEO_SITE,
  getAbsoluteImageUrl,
} from '../utils/productSeo';

function removeStaticHeadNodes(selector) {
  document.head.querySelectorAll(selector).forEach((node) => {
    if (node.getAttribute('data-seo-client') === 'true' || node.getAttribute('data-rh') === 'true') {
      return;
    }
    node.remove();
  });
}

export default function SEO({
  title,
  description,
  image,
  type = 'website',
  url,
  canonicalUrl,
  noindex = false,
  robots,
  productData,
  schemaData,
}) {
  const siteTitle = 'Rosary Plant House';
  const fullTitle = title
    ? (/rosary plant house/i.test(title) ? title : `${title} | ${siteTitle}`)
    : siteTitle;
  const defaultDesc = 'Buy bare-root succulents, cacti & indoor plants from ₹25, grown at our Coonoor nursery in The Nilgiris with safe live plant delivery across India.';
  const finalDesc = description || defaultDesc;
  const defaultImage = DEFAULT_SEO_IMAGE_PATH;
  const finalImage = getAbsoluteImageUrl(image || defaultImage, PRODUCT_SEO_SITE.url);
  const finalUrl = canonicalUrl || url;
  const robotsContent = robots || (noindex
    ? 'noindex, nofollow'
    : 'index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1');
  const productSchema = productData ? buildProductStructuredData(productData) : null;
  const hasClientSchema = Boolean(productSchema || schemaData);

  // React 19 hoists <title>, <meta>, <link>, and <script> tags alongside
  // pre-rendered static head tags from index.html. Remove ONLY static
  // pre-rendered tags (never React-managed data-seo-client/data-rh nodes,
  // which React needs intact to unmount cleanly on route transitions).
  useLayoutEffect(() => {
    if (typeof document === 'undefined' || !document.head) return;

    removeStaticHeadNodes('title');
    removeStaticHeadNodes('meta[name="description"]');
    removeStaticHeadNodes('meta[name="robots"]');
    removeStaticHeadNodes('link[rel="canonical"]');
    removeStaticHeadNodes('meta[property^="og:"]');
    removeStaticHeadNodes('meta[name^="twitter:"]');

    if (hasClientSchema) {
      document
        .querySelectorAll('script[type="application/ld+json"]:not([data-seo-client="true"]):not([data-rh="true"])')
        .forEach((node) => node.remove());
    }
  }, [fullTitle, finalDesc, finalImage, finalUrl, robotsContent, hasClientSchema]);

  return (
    <Helmet>
      {/* Standard Meta */}
      <title data-seo-client="true">{fullTitle}</title>
      <meta data-seo-client="true" name="description" content={finalDesc} />
      <meta data-seo-client="true" name="robots" content={robotsContent} />
      {finalUrl && <link data-seo-client="true" rel="canonical" href={finalUrl} />}

      {/* Open Graph */}
      <meta data-seo-client="true" property="og:title" content={fullTitle} />
      <meta data-seo-client="true" property="og:description" content={finalDesc} />
      <meta data-seo-client="true" property="og:image" content={finalImage} />
      <meta data-seo-client="true" property="og:type" content={type} />
      {finalUrl && <meta data-seo-client="true" property="og:url" content={finalUrl} />}

      {/* Twitter */}
      <meta data-seo-client="true" name="twitter:card" content="summary_large_image" />
      <meta data-seo-client="true" name="twitter:title" content={fullTitle} />
      <meta data-seo-client="true" name="twitter:description" content={finalDesc} />
      <meta data-seo-client="true" name="twitter:image" content={finalImage} />

      {/* Structured Data (JSON-LD) for Products */}
      {productSchema && (
        <script type="application/ld+json" data-seo-client="true">
          {JSON.stringify(productSchema)}
        </script>
      )}

      {/* Custom Structured Data (JSON-LD) */}
      {schemaData && (
        <script type="application/ld+json" data-seo-client="true">
          {JSON.stringify(schemaData)}
        </script>
      )}
    </Helmet>
  );
}
