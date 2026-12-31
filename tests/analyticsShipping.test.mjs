import test from 'node:test';
import assert from 'node:assert/strict';
import { GA_MEASUREMENT_ID, toGaItem } from '../src/utils/analytics.js';
import { calculateShippingCharge, SITE_POLICY } from '../src/utils/sitePolicy.js';
import { buildWhatsAppCheckoutMessage } from '../src/utils/whatsappCheckoutMessage.js';

test('GA4 measurement ID is the rosary-plant-house property', () => {
  assert.equal(GA_MEASUREMENT_ID, 'G-62G5XG8G8V');
});

test('GA item mapping', () => {
  assert.deepEqual(
    toGaItem({ id: 84, name: 'Silver Squill', price: 69, category: 'Succulent' }, 2),
    { item_id: '84', item_name: 'Silver Squill', item_category: 'Succulent', price: 69, quantity: 2 },
  );
});

test('shipping is 10% of order total, rounded', () => {
  assert.equal(calculateShippingCharge(1000), 100);
  assert.equal(calculateShippingCharge(69), 7);
  assert.equal(calculateShippingCharge(0), 0);
  assert.match(SITE_POLICY.shipping.deliveryCharge, /10% of the order total/);
});

test('WhatsApp checkout message shows delivery 10% and grand total', () => {
  const msg = buildWhatsAppCheckoutMessage(
    [{ productId: 84, name: 'Silver Squill', price: 100, quantity: 2 }],
    200,
    { name: 'Test' },
    '',
    'RPH-TEST',
    null,
    '₹',
  );
  assert.match(msg, /Delivery \(10%\)=₹20/);
  assert.match(msg, /Grand Total=₹220/);
});
