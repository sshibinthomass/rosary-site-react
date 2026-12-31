import assert from 'node:assert/strict';
import test from 'node:test';

import { buildWhatsAppCheckoutMessage } from '../src/utils/whatsappCheckoutMessage.js';

const cartItems = [
  { productId: '12', name: 'Jade Plant', price: 120, quantity: 2 },
];

test('WhatsApp checkout message includes a view order link when a public URL exists', () => {
  const message = buildWhatsAppCheckoutMessage(
    cartItems,
    240,
    { name: 'Customer' },
    'https://rosaryplanthouse.com/order/abc',
    'RPH-20260705-ABC123',
    null,
    'INR '
  );

  assert.match(message, /\*View Order:\* https:\/\/rosaryplanthouse\.com\/order\/abc/);
  assert.match(message, /Order ID: RPH-20260705-ABC123/);
});

test('WhatsApp checkout message can be generated without an order URL fallback', () => {
  const message = buildWhatsAppCheckoutMessage(
    cartItems,
    240,
    { name: 'Customer' },
    '',
    'RPH-20260705-ABC123',
    null,
    'INR '
  );

  assert.doesNotMatch(message, /\*View Order:\*/);
  assert.match(message, /Order ID: RPH-20260705-ABC123/);
});

test('WhatsApp checkout message displays verified override names for 78 and 297 while preserving plant 1, prices, and quantities', () => {
  const message = buildWhatsAppCheckoutMessage(
    [
      { productId: '78', name: 'Aloe vera black – (2"-3")', price: 89, quantity: 2 },
      { productId: '297', name: 'Gollum Jade', price: 119, quantity: 1 },
      { productId: '1', name: 'Sempervivum tectorum – (1.5"-2")', price: 79, quantity: 3 },
    ],
    534,
    { name: 'Customer' },
    'https://rosaryplanthouse.com/order/abc',
    'RPH-20260705-ABC123',
    null,
    'INR '
  );

  assert.match(message, /78\. White-spotted Gasteria Type – \(2"-3"\)- INR 89 \* 2 = INR 178/);
  assert.match(message, /297\. Dancing Bones Cactus- INR 119 \* 1 = INR 119/);
  assert.match(message, /1\. Sempervivum tectorum – \(1\.5"-2"\)- INR 79 \* 3 = INR 237/);
  assert.doesNotMatch(message, /Aloe vera black/i);
  assert.doesNotMatch(message, /Gollum Jade/i);
  assert.match(message, /Total Plants= 6/);
  assert.match(message, /Total Price=INR 534/);
  assert.match(message, /78-2,297-1,1-3/);
});
