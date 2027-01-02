import assert from 'node:assert/strict';
import test from 'node:test';

import {
  SITE_POLICY,
  buildAggregateRatingSummary,
  buildCustomerFaqSections,
  buildOrganizationSchema,
  buildWebsiteSchema,
} from '../src/utils/siteSeo.js';

const EXPECTED_SERVICE_AREA = 'All over South India (Kerala, Tamil Nadu, Karnataka, Telangana, Andhra Pradesh) and major cities across India';
const EXPECTED_STATES = [
  'Tamil Nadu',
  'Kerala',
  'Karnataka',
  'Telangana',
  'Andhra Pradesh',
];
const EXPECTED_CITIES = [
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
];

test('site policy records approved shipping, replacement, refund, and support facts', () => {
  assert.equal(SITE_POLICY.url, 'https://rosaryplanthouse.com/policies');
  assert.equal(SITE_POLICY.shipping.dispatchDays, 'Monday and Wednesday');
  assert.equal(SITE_POLICY.shipping.serviceArea, EXPECTED_SERVICE_AREA);
  assert.deepEqual(SITE_POLICY.shipping.deliveryEtaFromDispatch, [
    { area: 'Bangalore', eta: '1-2 days from dispatch' },
    { area: 'Tamil Nadu', eta: '1-2 days from dispatch' },
    { area: 'Kerala & Karnataka', eta: '2-3 days from dispatch' },
    { area: 'South India', eta: '2-3 days from dispatch' },
    { area: 'Major Indian cities', eta: '4-5 days from dispatch' },
  ]);
  assert.equal(SITE_POLICY.damageSupport.proof, 'Video is preferred; photos are also accepted.');
  assert.match(SITE_POLICY.damageSupport.replacement, /next order/i);
  assert.match(SITE_POLICY.damageSupport.refund, /refund/i);
  assert.equal(SITE_POLICY.support.whatsAppHours, 'Every day, 9 AM to 9 PM');
});

test('buildAggregateRatingSummary summarizes finite positive ratings and returns null when empty', () => {
  const defaultSummary = buildAggregateRatingSummary();
  assert.ok(defaultSummary);
  assert.equal(defaultSummary['@type'], 'AggregateRating');
  assert.equal(typeof defaultSummary.ratingValue, 'number');
  assert.ok(Number.isFinite(defaultSummary.ratingValue));
  assert.ok(defaultSummary.ratingValue > 0 && defaultSummary.ratingValue <= 5);
  assert.ok(defaultSummary.reviewCount >= 30);

  const customSummary = buildAggregateRatingSummary([{ rating: 5 }, { rating: '4' }, { rating: null }]);
  assert.deepEqual(customSummary, {
    '@type': 'AggregateRating',
    ratingValue: 4.5,
    reviewCount: 2,
    bestRating: 5,
    worstRating: 1,
  });

  assert.equal(buildAggregateRatingSummary([]), null);
  assert.equal(buildAggregateRatingSummary([{ rating: 0 }, { rating: -3 }, { rating: 'bad' }]), null);
});

test('organization schema includes regional South India states, metro cities, shipping, and return policy details, with opt-in AggregateRating', () => {
  const schema = buildOrganizationSchema();

  assert.equal(schema['@context'], 'https://schema.org');
  assert.equal(schema['@type'], 'OnlineStore');
  assert.equal(schema.additionalType, 'https://schema.org/GardenStore');
  assert.equal(schema['@id'], 'https://rosaryplanthouse.com/#organization');
  assert.equal(schema.name, 'Rosary Plant House');
  assert.match(schema.description, /farm-direct online plant store/i);
  assert.match(schema.description, /Coonoor/i);
  assert.match(schema.description, /Ooty/i);
  assert.match(schema.description, /Nilgiris/i);
  assert.match(schema.description, /Kerala, Tamil Nadu, Karnataka/i);
  assert.match(schema.description, /succulents, cacti, and indoor plants/i);
  assert.equal(schema.url, 'https://rosaryplanthouse.com');
  assert.deepEqual(schema.logo, {
    '@type': 'ImageObject',
    url: 'https://rosaryplanthouse.com/apple-touch-icon.png',
  });
  assert.equal(schema.image, 'https://rosaryplanthouse.com/og-image.jpg');
  assert.equal(schema.priceRange, undefined);
  assert.equal(schema.currenciesAccepted, 'INR');
  assert.match(schema.paymentAccepted, /GPay/);
  assert.equal(schema.openingHoursSpecification['@type'], 'OpeningHoursSpecification');
  assert.equal(schema.openingHoursSpecification.opens, '09:00');
  assert.equal(schema.openingHoursSpecification.closes, '18:00');
  assert.equal(schema.hasMap, 'https://maps.app.goo.gl/h5ziUGAuvC4FZZqn8');
  assert.equal(schema.telephone, '+91 7904050237');
  assert.deepEqual(schema.address, {
    '@type': 'PostalAddress',
    streetAddress: '117, Samayapuram Alwarpet',
    addressLocality: 'Coonoor',
    addressRegion: 'Tamil Nadu',
    postalCode: '643101',
    addressCountry: 'IN',
  });
  assert.deepEqual(schema.geo, {
    '@type': 'GeoCoordinates',
    latitude: 11.353,
    longitude: 76.7959,
  });

  assert.ok(schema.areaServed.some((entry) => entry['@type'] === 'Country' && entry.name === 'India'));
  assert.ok(
    schema.areaServed.some(
      (entry) => entry['@type'] === 'AdministrativeArea' && entry.name === 'The Nilgiris, Tamil Nadu'
    )
  );
  for (const state of EXPECTED_STATES) {
    assert.ok(
      schema.areaServed.some((entry) => entry['@type'] === 'State' && entry.name === state),
      `Missing State in areaServed: ${state}`
    );
  }
  for (const city of EXPECTED_CITIES) {
    assert.ok(
      schema.areaServed.some((entry) => entry['@type'] === 'City' && entry.name === city),
      `Missing City in areaServed: ${city}`
    );
  }

  assert.equal(schema.aggregateRating, undefined);
  assert.equal('aggregateRating' in schema, false);

  const withReviewsButNotOptedIn = buildOrganizationSchema({ reviews: [{ rating: 5 }] });
  assert.equal(withReviewsButNotOptedIn.aggregateRating, undefined);
  assert.equal('aggregateRating' in withReviewsButNotOptedIn, false);

  const withAggregateRating = buildOrganizationSchema({ includeAggregateRating: true });
  assert.ok(withAggregateRating.aggregateRating);
  assert.equal(withAggregateRating.aggregateRating['@type'], 'AggregateRating');
  assert.equal(typeof withAggregateRating.aggregateRating.ratingValue, 'number');
  assert.ok(Number.isFinite(withAggregateRating.aggregateRating.ratingValue));
  assert.ok(withAggregateRating.aggregateRating.reviewCount >= 30);

  const withoutReviews = buildOrganizationSchema({ includeAggregateRating: true, reviews: [] });
  assert.equal(withoutReviews.aggregateRating, undefined);
  assert.equal('aggregateRating' in withoutReviews, false);

  assert.equal(schema.hasShippingService['@type'], 'ShippingService');
  assert.equal(schema.hasShippingService['@id'], 'https://rosaryplanthouse.com/policies#standard-shipping');
  assert.match(schema.hasShippingService.description, /Monday and Wednesday/);
  assert.match(schema.hasShippingService.description, /Kerala, Tamil Nadu, Karnataka, Telangana, Andhra Pradesh/);
  assert.match(schema.hasShippingService.description, /major cities across India/);
  assert.deepEqual(schema.hasShippingService.shippingDestination, [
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
  ]);
  assert.equal(schema.hasMerchantReturnPolicy['@type'], 'MerchantReturnPolicy');
  assert.equal(schema.hasMerchantReturnPolicy['@id'], 'https://rosaryplanthouse.com/policies#transit-damage-policy');
  assert.equal(schema.hasMerchantReturnPolicy.merchantReturnDays, 2);
  assert.match(schema.hasMerchantReturnPolicy.description, /next order/);
  assert.match(schema.hasMerchantReturnPolicy.description, /video/i);
  assert.match(schema.hasMerchantReturnPolicy.description, /photo/i);
  assert.match(schema.hasMerchantReturnPolicy.description, /refund/i);
  assert.equal(schema.contactPoint.availableLanguage, 'English');
});

test('website schema points to the organization publisher', () => {
  const schema = buildWebsiteSchema();

  assert.equal(schema['@context'], 'https://schema.org');
  assert.equal(schema['@type'], 'WebSite');
  assert.equal(schema.name, 'Rosary Plant House');
  assert.equal(schema.url, 'https://rosaryplanthouse.com');
  assert.equal(schema.publisher['@id'], 'https://rosaryplanthouse.com/#organization');
});

test('customer FAQ sections reuse the approved policy source of truth', () => {
  const sections = buildCustomerFaqSections();
  const text = JSON.stringify(sections);

  assert.ok(text.includes(SITE_POLICY.shipping.serviceArea));
  assert.ok(text.includes('Kerala & Karnataka: 2-3 days from dispatch'));
  assert.ok(text.includes(SITE_POLICY.payment.cod));
  assert.match(text, /Video is preferred; photos are also accepted/);
  assert.match(text, /refund can be processed if the customer needs it/);
  assert.doesNotMatch(text, /COD yet|all major part of the Country|customer's next order/);
});
