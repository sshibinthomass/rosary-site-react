import reviewsData from '../data/reviews.json' with { type: 'json' };
import {
  SITE_NAME,
  SITE_POLICY,
  SITE_URL,
  WEEK_DAYS,
} from './sitePolicy.js';

export {
  SITE_NAME,
  SITE_POLICY,
  SITE_URL,
  WEEK_DAYS,
} from './sitePolicy.js';

export function buildCustomerFaqSections() {
  return [
    {
      category: 'Shipping and delivery',
      items: [
        {
          q: 'Where does Rosary Plant House ship plants?',
          a: SITE_POLICY.shipping.serviceArea,
        },
        {
          q: 'When will my plants be dispatched?',
          a: SITE_POLICY.shipping.dispatchTiming,
        },
        {
          q: 'How long does delivery take after dispatch?',
          a: SITE_POLICY.shipping.deliveryEtaFromDispatch
            .map((item) => `${item.area}: ${item.eta}`)
            .join('; '),
        },
        {
          q: 'How are plants packed for shipping?',
          a: SITE_POLICY.shipping.packaging,
        },
      ],
    },
    {
      category: 'Damage, replacement and refund',
      items: [
        {
          q: 'What if a plant is damaged in transit?',
          a: `${SITE_POLICY.damageSupport.replacement} ${SITE_POLICY.damageSupport.proof}`,
        },
        {
          q: 'Can I get a refund instead of replacement?',
          a: SITE_POLICY.damageSupport.refund,
        },
        {
          q: 'Is damage after delivery covered?',
          a: SITE_POLICY.damageSupport.exclusions,
        },
      ],
    },
    {
      category: 'Payment and support',
      items: [
        {
          q: 'What payment methods are accepted?',
          a: SITE_POLICY.payment.methods.join(', '),
        },
        {
          q: 'Is cash on delivery available?',
          a: SITE_POLICY.payment.cod,
        },
        {
          q: 'When is WhatsApp support available?',
          a: `${SITE_POLICY.support.whatsAppHours} on ${SITE_POLICY.support.phone}.`,
        },
      ],
    },
    {
      category: 'Ordering and trust',
      items: [
        {
          q: 'What is the recommended minimum order?',
          a: 'A minimum of 5 plants is recommended because delivery charges apply by location.',
        },
        {
          q: 'Where can I check customer feedback?',
          a: 'You can review Rosary Plant House feedback on Instagram, Facebook, Google reviews, and the customer reviews page.',
        },
        {
          q: 'Where can I find plant care guidance?',
          a: 'Each plant page includes care, watering, light, placement, and common problem guidance for that plant.',
        },
      ],
    },
  ];
}

const SOUTH_INDIA_STATES = Object.freeze([
  'Tamil Nadu',
  'Kerala',
  'Karnataka',
  'Telangana',
  'Andhra Pradesh',
]);

const SERVICEABLE_CITIES = Object.freeze([
  'Bengaluru',
  'Chennai',
  'Kochi',
  'Thiruvananthapuram',
  'Kozhikode',
  'Coimbatore',
  'Mysuru',
  'Mangaluru',
  'Madurai',
  'Hyderabad',
  'Mumbai',
  'Pune',
  'New Delhi',
  'Kolkata',
  'Ahmedabad',
]);

export function buildAggregateRatingSummary(reviews = reviewsData) {
  if (!Array.isArray(reviews) || reviews.length === 0) return null;

  const ratings = reviews
    .map((review) => Number(review?.rating))
    .filter((rating) => Number.isFinite(rating) && rating > 0);

  if (ratings.length === 0) return null;

  const average = ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length;

  return {
    '@type': 'AggregateRating',
    ratingValue: Number(average.toFixed(2)),
    reviewCount: ratings.length,
    bestRating: 5,
    worstRating: 1,
  };
}

export function computeCatalogPriceRange(products = []) {
  if (!Array.isArray(products) || products.length === 0) return null;
  const prices = products
    .map((product) => Number(product?.salesPrice ?? product?.price))
    .filter((price) => Number.isFinite(price) && price > 0);
  if (prices.length === 0) return null;
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return { min, max, label: min === max ? `₹${min}` : `₹${min} - ₹${max}` };
}

/**
 * Builds the Organization/OnlineStore JSON-LD schema.
 *
 * `aggregateRating` is opt-in (only set `includeAggregateRating: true` on the
 * dedicated reviews page) to avoid emitting duplicate or site-wide AggregateRating
 * markup that triggers Search Console "Review has multiple aggregate ratings".
 */
export function buildOrganizationSchema({ includeAggregateRating = false, reviews = reviewsData, products = [] } = {}) {
  const aggregateRating = includeAggregateRating ? buildAggregateRatingSummary(reviews) : null;
  const computedPriceRange = computeCatalogPriceRange(products);

  return {
    '@context': 'https://schema.org',
    '@type': 'OnlineStore',
    additionalType: 'https://schema.org/GardenStore',
    '@id': `${SITE_URL}/#organization`,
    name: SITE_NAME,
    description: 'Rosary Plant House is a farm-direct online plant store and nursery in Coonoor and Ooty (The Nilgiris), growing succulents, cacti, and indoor plants with safe delivery across Kerala, Tamil Nadu, Karnataka, Telangana, Andhra Pradesh, and major cities across India.',
    url: SITE_URL,
    logo: {
      '@type': 'ImageObject',
      url: `${SITE_URL}/apple-touch-icon.png`,
    },
    image: `${SITE_URL}/og-image.jpg`,
    ...(computedPriceRange ? { priceRange: computedPriceRange.label } : {}),
    currenciesAccepted: 'INR',
    paymentAccepted: SITE_POLICY.payment.methods.join(', '),
    openingHoursSpecification: {
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: WEEK_DAYS,
      opens: '09:00',
      closes: '18:00',
    },
    hasMap: 'https://maps.app.goo.gl/h5ziUGAuvC4FZZqn8',
    telephone: '+91 7904050237',
    email: SITE_POLICY.support.email,
    address: {
      '@type': 'PostalAddress',
      streetAddress: SITE_POLICY.support.streetAddress,
      addressLocality: 'Coonoor',
      addressRegion: 'Tamil Nadu',
      postalCode: SITE_POLICY.support.postalCode,
      addressCountry: 'IN',
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: 11.353,
      longitude: 76.7959,
    },
    areaServed: [
      { '@type': 'Country', name: 'India' },
      { '@type': 'AdministrativeArea', name: 'The Nilgiris, Tamil Nadu' },
      ...SOUTH_INDIA_STATES.map((name) => ({ '@type': 'State', name })),
      ...SERVICEABLE_CITIES.map((name) => ({ '@type': 'City', name })),
    ],
    ...(aggregateRating ? { aggregateRating } : {}),
    sameAs: [
      'https://instagram.com/rosary_plant_house',
      'https://facebook.com/rosaryplanthouse',
      'https://youtube.com/channel/UCUYHYgkyhoVXy5_h8a5ly6w',
    ],
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      telephone: '+91 7904050237',
      availableLanguage: 'English',
      hoursAvailable: {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: WEEK_DAYS,
        opens: '09:00',
        closes: '21:00',
      },
    },
    hasShippingService: {
      '@type': 'ShippingService',
      '@id': `${SITE_POLICY.url}#standard-shipping`,
      name: 'Standard live plant shipping',
      description: [
        `Dispatch days: ${SITE_POLICY.shipping.dispatchDays}.`,
        SITE_POLICY.shipping.dispatchTiming,
        `Service area: ${SITE_POLICY.shipping.serviceArea}.`,
        SITE_POLICY.shipping.courier,
      ].join(' '),
      shippingDestination: [
        {
          '@type': 'DefinedRegion',
          addressCountry: 'IN',
          addressRegion: ['IN-TN', 'IN-KL', 'IN-KA', 'IN-TS', 'IN-AP'],
        },
        {
          '@type': 'DefinedRegion',
          addressCountry: 'IN',
          name: 'Major cities across India',
        },
      ],
    },
    hasMerchantReturnPolicy: {
      '@type': 'MerchantReturnPolicy',
      '@id': `${SITE_POLICY.url}#transit-damage-policy`,
      name: 'Transit damage replacement and refund policy',
      applicableCountry: 'IN',
      returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
      merchantReturnDays: 2,
      description: [
        SITE_POLICY.damageSupport.replacement,
        SITE_POLICY.damageSupport.proof,
        SITE_POLICY.damageSupport.refund,
        SITE_POLICY.damageSupport.exclusions,
      ].join(' '),
    },
  };
}

export function buildWebsiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    name: SITE_NAME,
    url: SITE_URL,
    publisher: {
      '@id': `${SITE_URL}/#organization`,
    },
  };
}

export function buildPolicyFaqSchema() {
  const questions = buildCustomerFaqSections()
    .flatMap((section) => section.items)
    .map((item) => ({
      name: item.q,
      text: item.a,
    }));

  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: questions.map((question) => ({
      '@type': 'Question',
      name: question.name,
      acceptedAnswer: {
        '@type': 'Answer',
        text: question.text,
      },
    })),
  };
}
