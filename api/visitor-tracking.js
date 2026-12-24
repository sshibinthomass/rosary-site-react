import { getFirebaseAdminServices } from './firebase-admin.js';
import { createVisitorTrackingHandler } from './visitor-tracking-core.js';
import { createFirebaseVisitorTrackingRepository } from './visitor-tracking-firebase.js';

export const config = {
  api: {
    bodyParser: { sizeLimit: '24kb' },
  },
};

let productionHandler;

function getProductionHandler() {
  if (productionHandler) return productionHandler;
  const { firestore, verifyIdToken } = getFirebaseAdminServices();
  productionHandler = createVisitorTrackingHandler({
    repository: createFirebaseVisitorTrackingRepository(firestore),
    verifyIdToken,
  });
  return productionHandler;
}

export default async function visitorTrackingEndpoint(request, response) {
  let result;
  try {
    result = await getProductionHandler()(request);
  } catch {
    result = {
      status: 500,
      body: {
        error: {
          code: 'server-configuration-error',
          message: 'Visitor tracking is temporarily unavailable.',
        },
      },
    };
  }

  for (const [name, value] of Object.entries(result.headers || {})) {
    response.setHeader(name, value);
  }
  response.status(result.status).json(result.body);
}
