function toIsoString(value) {
  if (typeof value === 'string') return value;
  if (value instanceof Date) return value.toISOString();
  if (value?.toDate instanceof Function) return value.toDate().toISOString();
  return value;
}

export function serializeVisitorSession(document) {
  return {
    ...document,
    startedAt: new Date(document.startedAt),
    updatedAt: new Date(document.updatedAt),
    expiresAt: new Date(document.expiresAt),
    events: (document.events || []).map((event) => ({
      ...event,
      occurredAt: new Date(event.occurredAt),
    })),
  };
}

export function deserializeVisitorSession(document) {
  return {
    ...document,
    startedAt: toIsoString(document.startedAt),
    updatedAt: toIsoString(document.updatedAt),
    expiresAt: toIsoString(document.expiresAt),
    events: (document.events || []).map((event) => ({
      ...event,
      occurredAt: toIsoString(event.occurredAt),
    })),
  };
}

export function serializeDailyTraffic(document) {
  return {
    ...document,
    ...(document.updatedAt ? { updatedAt: new Date(document.updatedAt) } : {}),
  };
}

export function deserializeDailyTraffic(document) {
  return {
    ...document,
    ...(document.updatedAt ? { updatedAt: toIsoString(document.updatedAt) } : {}),
  };
}

export function createFirebaseVisitorTrackingRepository(firestore) {
  if (!(firestore?.runTransaction instanceof Function)) {
    throw new TypeError('A Firebase Admin Firestore instance is required.');
  }

  return {
    recordBatch({ sessionId, dateKey, mutate }) {
      const sessionRef = firestore.collection('visitorSessions').doc(sessionId);
      const dailyRef = firestore.collection('visitorDailyTraffic').doc(dateKey);

      return firestore.runTransaction(async (transaction) => {
        const [sessionSnapshot, dailySnapshot] = await Promise.all([
          transaction.get(sessionRef),
          transaction.get(dailyRef),
        ]);

        const existingSession = sessionSnapshot.exists
          ? deserializeVisitorSession(sessionSnapshot.data())
          : null;
        const existingDaily = dailySnapshot.exists
          ? deserializeDailyTraffic(dailySnapshot.data())
          : null;

        const decision = await mutate({ existingSession, existingDaily });
        if (decision.session) {
          transaction.set(sessionRef, serializeVisitorSession(decision.session));
        }
        if (decision.daily) {
          transaction.set(dailyRef, serializeDailyTraffic(decision.daily));
        }
        return decision.response;
      });
    },
  };
}
