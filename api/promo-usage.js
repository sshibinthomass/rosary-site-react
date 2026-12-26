import { FieldValue } from 'firebase-admin/firestore';
import { getFirebaseAdminServices } from './firebase-admin.js';

export const config = {
  api: {
    bodyParser: { sizeLimit: '8kb' },
  },
};

function parseRequestBody(body) {
  if (body && typeof body === 'object') return body;
  if (typeof body === 'string' && body.trim()) {
    try {
      const parsed = JSON.parse(body);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  }
  return null;
}

export function createPromoUsageHandler({ firestore, incrementValue = () => FieldValue.increment(1) }) {
  return async function handlePromoUsageRequest(request) {
    if (request.method !== 'POST') {
      return {
        status: 405,
        headers: { allow: 'POST' },
        body: { error: { code: 'method-not-allowed', message: 'Use POST.' } },
      };
    }

    const body = parseRequestBody(request.body);
    if (!body) {
      return {
        status: 400,
        body: { error: { code: 'invalid-payload', message: 'Expected JSON body.' } },
      };
    }

    const code = typeof body.code === 'string' ? body.code.toUpperCase().trim() : '';
    const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : '';

    if (!code || code.length > 64 || !/^[A-Z0-9_-]+$/.test(code)) {
      return {
        status: 400,
        body: { error: { code: 'invalid-promo-code', message: 'A valid promo code is required.' } },
      };
    }

    if (!orderId || orderId.length > 128) {
      return {
        status: 400,
        body: { error: { code: 'invalid-order-id', message: 'A valid orderId is required.' } },
      };
    }

    const ordersCollection = firestore.collection('orders');
    let orderRef = ordersCollection.doc(orderId);
    let orderSnap = await orderRef.get();

    if (!orderSnap.exists) {
      const querySnap = await ordersCollection.where('orderId', '==', orderId).limit(1).get();
      if (!querySnap.empty) {
        orderSnap = querySnap.docs[0];
        orderRef = orderSnap.ref;
      }
    }

    if (!orderSnap.exists) {
      return {
        status: 404,
        body: { error: { code: 'order-not-found', message: 'Order was not found.' } },
      };
    }

    const initialOrderData = orderSnap.data() || {};
    const orderPromoCode = String(initialOrderData.promoCode || '').toUpperCase().trim();
    if (orderPromoCode !== code) {
      return {
        status: 400,
        body: { error: { code: 'promo-code-mismatch', message: 'Order does not match this promo code.' } },
      };
    }

    if (initialOrderData.promoUsageRecorded === true) {
      return {
        status: 200,
        body: { ok: true, code, alreadyRecorded: true },
      };
    }

    const promoRef = firestore.collection('promoCodes').doc(code);

    const outcome = await firestore.runTransaction(async (transaction) => {
      const [freshOrderSnap, promoSnap] = await Promise.all([
        transaction.get(orderRef),
        transaction.get(promoRef),
      ]);

      if (!freshOrderSnap.exists) {
        return { status: 404, error: { code: 'order-not-found', message: 'Order was not found.' } };
      }

      const freshOrderData = freshOrderSnap.data() || {};
      if (String(freshOrderData.promoCode || '').toUpperCase().trim() !== code) {
        return { status: 400, error: { code: 'promo-code-mismatch', message: 'Order does not match this promo code.' } };
      }

      if (freshOrderData.promoUsageRecorded === true) {
        return { status: 200, body: { ok: true, code, alreadyRecorded: true } };
      }

      if (!promoSnap.exists) {
        return { status: 404, error: { code: 'promo-not-found', message: 'Promo code was not found.' } };
      }

      transaction.update(promoRef, { usageCount: incrementValue() });
      transaction.update(orderRef, { promoUsageRecorded: true });
      return { status: 200, body: { ok: true, code } };
    });

    if (outcome.error) {
      return { status: outcome.status, body: { error: outcome.error } };
    }
    return { status: outcome.status, body: outcome.body };
  };
}

let productionHandler;

function getProductionHandler() {
  if (productionHandler) return productionHandler;
  const { firestore } = getFirebaseAdminServices();
  productionHandler = createPromoUsageHandler({ firestore });
  return productionHandler;
}

export default async function promoUsageEndpoint(request, response) {
  let result;
  try {
    result = await getProductionHandler()(request);
  } catch {
    result = {
      status: 500,
      body: {
        error: {
          code: 'server-configuration-error',
          message: 'Promo usage tracking is temporarily unavailable.',
        },
      },
    };
  }

  for (const [name, value] of Object.entries(result.headers || {})) {
    response.setHeader(name, value);
  }
  response.status(result.status).json(result.body);
}
