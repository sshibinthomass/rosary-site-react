import { ADMIN_EMAILS } from '../src/config/constants.js';
import {
  IST_OFFSET_MINUTES,
  MAX_VISITOR_SESSION_EVENTS,
  appendVisitorEventsToSession,
  applyEventsToDailyTraffic,
  classifyTrafficSource,
  classifyVisitorDevice,
  isBotUserAgent,
  isTrackableVisitorPath,
  resolveVisitorLocation,
  toDateKey,
} from '../src/utils/visitorTrackingModel.js';

export const VISITOR_PRIMARY_USER_TOKEN_HEADER = 'x-visitor-user-token';
export const VISITOR_API_BODY_MAX_BYTES = 24_576;

const SESSION_ID_PATTERN = /^[A-Za-z0-9_-]{12,128}$/;
const VISITOR_CODE_PATTERN = /^VIS-[A-Z0-9]{4,12}$/;
const MAX_BATCH_EVENTS = 25;

class VisitorTrackingHttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.name = 'VisitorTrackingHttpError';
    this.status = status;
    this.code = code;
  }
}

function fail(status, code, message) {
  throw new VisitorTrackingHttpError(status, code, message);
}

function isPlainObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function headerValue(headers, name) {
  if (headers?.get instanceof Function) return headers.get(name) || '';
  const target = name.toLowerCase();
  const key = Object.keys(headers || {}).find((candidate) => candidate.toLowerCase() === target);
  const value = key ? headers[key] : '';
  return Array.isArray(value) ? value[0] : String(value || '');
}

function parseJsonBody(request) {
  const contentLength = Number(headerValue(request.headers, 'content-length'));
  if (Number.isFinite(contentLength) && contentLength > VISITOR_API_BODY_MAX_BYTES) {
    fail(413, 'payload-too-large', 'Visitor tracking payload is too large.');
  }
  let body = request.body;
  let encoded;
  try {
    if (Buffer.isBuffer(body)) body = body.toString('utf8');
    if (typeof body === 'string') {
      encoded = body;
      body = JSON.parse(body);
    } else {
      encoded = JSON.stringify(body);
    }
  } catch {
    fail(400, 'invalid-json', 'Request body must be valid JSON.');
  }
  if (Buffer.byteLength(encoded || '', 'utf8') > VISITOR_API_BODY_MAX_BYTES) {
    fail(413, 'payload-too-large', 'Visitor tracking payload is too large.');
  }
  if (!isPlainObject(body)) fail(400, 'invalid-request', 'Request body must be an object.');
  return body;
}

function boundedString(value, label, maximum, { allowEmpty = true, pattern } = {}) {
  if (typeof value !== 'string' || (!allowEmpty && value.length === 0) || value.length > maximum) {
    fail(400, 'invalid-request', `${label} is invalid.`);
  }
  if (pattern && !pattern.test(value)) {
    fail(400, 'invalid-request', `${label} is invalid.`);
  }
  return value;
}

function isoTimestamp(value, label) {
  if (typeof value !== 'string') fail(400, 'invalid-request', `${label} is invalid.`);
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) fail(400, 'invalid-request', `${label} is invalid.`);
  return date.toISOString();
}

function validateEvents(rawEvents) {
  if (!Array.isArray(rawEvents) || rawEvents.length === 0 || rawEvents.length > MAX_BATCH_EVENTS) {
    fail(400, 'invalid-request', 'events must be a non-empty array.');
  }
  return rawEvents.map((item, index) => {
    if (!isPlainObject(item)) fail(400, 'invalid-request', `events[${index}] must be an object.`);
    return {
      eventId: boundedString(item.eventId, `events[${index}].eventId`, 128, { allowEmpty: false }),
      path: boundedString(item.path, `events[${index}].path`, 300, { allowEmpty: false }),
      title: typeof item.title === 'string' ? item.title.slice(0, 200) : '',
      label: typeof item.label === 'string' ? item.label.slice(0, 140) : '',
      occurredAt: isoTimestamp(item.occurredAt, `events[${index}].occurredAt`),
    };
  });
}

function validatePayload(body) {
  return {
    sessionId: boundedString(body.sessionId, 'sessionId', 128, {
      allowEmpty: false,
      pattern: SESSION_ID_PATTERN,
    }),
    visitorCode: boundedString(body.visitorCode, 'visitorCode', 16, {
      allowEmpty: false,
      pattern: VISITOR_CODE_PATTERN,
    }),
    startedAt: isoTimestamp(body.startedAt, 'startedAt'),
    referrer: typeof body.referrer === 'string' ? body.referrer.slice(0, 300) : '',
    utmSource: typeof body.utmSource === 'string' ? body.utmSource.slice(0, 80) : '',
    timezone: typeof body.timezone === 'string' ? body.timezone.slice(0, 64) : '',
    screenWidth: Number.isFinite(body.screenWidth) ? Math.max(0, Math.min(10_000, Math.round(body.screenWidth))) : 0,
    events: validateEvents(body.events),
  };
}

async function verifyWriter(request, verifyIdToken) {
  if (!(verifyIdToken instanceof Function)) {
    fail(500, 'identity-verifier-unavailable', 'Identity verification is unavailable.');
  }
  const authorization = headerValue(request.headers, 'authorization').trim();
  const match = /^Bearer\s+([^\s]+)$/i.exec(authorization);
  if (!match || match[1].length > 8_192) {
    fail(401, 'writer-token-required', 'An anonymous writer token is required.');
  }
  let decoded;
  try {
    decoded = await verifyIdToken(match[1]);
  } catch {
    fail(401, 'invalid-writer-token', 'Anonymous writer token is invalid.');
  }
  if (typeof decoded?.uid !== 'string' || !decoded.uid || decoded.uid.length > 128) {
    fail(401, 'invalid-writer-token', 'Anonymous writer token is invalid.');
  }
  if (decoded.firebase?.sign_in_provider !== 'anonymous') {
    fail(403, 'anonymous-writer-required', 'Visitor tracking requires an anonymous writer identity.');
  }
  return decoded.uid;
}

async function resolveOptionalPrimaryUser(request, verifyIdToken) {
  const token = headerValue(request.headers, VISITOR_PRIMARY_USER_TOKEN_HEADER).trim();
  if (!token || token.length > 8_192) return null;
  try {
    const decoded = await verifyIdToken(token);
    if (!decoded?.uid || decoded.firebase?.sign_in_provider === 'anonymous') return null;
    const email = typeof decoded.email === 'string' ? decoded.email.slice(0, 160) : '';
    const name = typeof decoded.name === 'string' ? decoded.name.slice(0, 120) : '';
    return {
      userId: String(decoded.uid).slice(0, 128),
      userEmail: email,
      userName: name,
      isAdmin: ADMIN_EMAILS.includes(email),
    };
  } catch {
    return null;
  }
}

function errorResponse(error) {
  const known = error instanceof VisitorTrackingHttpError;
  const status = known ? error.status : 500;
  return {
    status,
    body: {
      error: {
        code: known ? error.code : 'internal-error',
        message: known ? error.message : 'Visitor tracking is temporarily unavailable.',
      },
    },
  };
}

export function createVisitorTrackingHandler({ repository, verifyIdToken }) {
  if (!(repository?.recordBatch instanceof Function)) {
    throw new TypeError('A visitor-tracking repository with recordBatch() is required.');
  }

  return async function handleVisitorTracking(request) {
    try {
      const method = String(request?.method || '').toUpperCase();
      if (method !== 'POST') {
        return {
          ...errorResponse(new VisitorTrackingHttpError(
            405,
            'method-not-allowed',
            'Only POST is supported.',
          )),
          headers: { allow: 'POST' },
        };
      }

      const contentType = headerValue(request.headers, 'content-type').toLowerCase();
      if (!/^application\/json(?:\s*;|$)/.test(contentType)) {
        fail(415, 'unsupported-media-type', 'Content-Type must be application/json.');
      }

      const userAgent = headerValue(request.headers, 'user-agent');
      if (isBotUserAgent(userAgent)) {
        return { status: 202, body: { recordedEvents: 0, skipped: 'bot' } };
      }

      const body = parseJsonBody(request);
      const input = validatePayload(body);
      const trackableEvents = input.events.filter((ev) => isTrackableVisitorPath(ev.path));
      if (!trackableEvents.length) {
        return { status: 202, body: { recordedEvents: 0, skipped: 'no-trackable-events' } };
      }

      const writerUid = await verifyWriter(request, verifyIdToken);
      const primaryUser = await resolveOptionalPrimaryUser(request, verifyIdToken);
      const location = resolveVisitorLocation({
        headers: request.headers,
        timezone: input.timezone,
      });
      const device = classifyVisitorDevice(userAgent, input.screenWidth);
      const origin = headerValue(request.headers, 'origin');
      const source = classifyTrafficSource({
        referrer: input.referrer,
        utmSource: input.utmSource,
        currentOrigin: origin,
      });

      const dateKey = toDateKey(trackableEvents[0].occurredAt || input.startedAt, IST_OFFSET_MINUTES);

      return await repository.recordBatch({
        sessionId: input.sessionId,
        dateKey,
        mutate: async ({ existingSession, existingDaily }) => {
          if (existingSession && existingSession.writerUid !== writerUid) {
            fail(403, 'writer-mismatch', 'Visitor session writer does not match.');
          }
          if (existingSession && (existingSession.events?.length || 0) >= MAX_VISITOR_SESSION_EVENTS && existingSession.pageCount >= 500) {
            return {
              response: {
                status: 200,
                body: { sessionId: input.sessionId, recordedEvents: 0, capped: true },
              },
            };
          }

          const isAdminVisit = Boolean(existingSession?.isAdminVisit || primaryUser?.isAdmin);
          const { session, addedEvents, isNewSession } = appendVisitorEventsToSession(existingSession, {
            sessionId: input.sessionId,
            visitorCode: input.visitorCode,
            writerUid,
            startedAt: input.startedAt,
            location,
            source,
            referrer: input.referrer,
            device,
            isAdminVisit,
            dailySynced: !isAdminVisit,
            ...(primaryUser?.userId ? { userId: primaryUser.userId } : {}),
            ...(primaryUser?.userEmail ? { userEmail: primaryUser.userEmail } : {}),
            ...(primaryUser?.userName ? { userName: primaryUser.userName } : {}),
            events: trackableEvents,
          });

          if (!addedEvents.length) {
            return {
              response: {
                status: 200,
                body: {
                  sessionId: input.sessionId,
                  recordedEvents: 0,
                  location: session.location,
                  idempotent: true,
                },
              },
            };
          }

          let daily = null;
          if (!isAdminVisit) {
            daily = applyEventsToDailyTraffic(existingDaily, {
              dateKey,
              isNewSession,
              location: session.location,
              source: session.source,
              deviceType: session.device?.deviceType || 'Desktop',
              events: addedEvents,
              timezoneOffsetMinutes: IST_OFFSET_MINUTES,
            });
          } else {
            session.dailySynced = false;
          }

          return {
            session,
            ...(daily ? { daily } : {}),
            response: {
              status: 200,
              body: {
                sessionId: input.sessionId,
                recordedEvents: addedEvents.length,
                location: session.location,
                idempotent: false,
              },
            },
          };
        },
      });
    } catch (error) {
      return errorResponse(error);
    }
  };
}
