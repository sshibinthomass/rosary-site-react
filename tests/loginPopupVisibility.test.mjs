import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const loginPopupSource = fs.readFileSync(
  path.join(__dirname, '..', 'src', 'components', 'LoginPopup.jsx'),
  'utf8'
);

test('dismissing the sign-in sheet persists in sessionStorage with in-memory fallback across routes', () => {
  assert.match(loginPopupSource, /const SESSION_SEEN_KEY = 'rph_login_popup_session_seen';/);
  assert.match(loginPopupSource, /let sessionSeenInMemory = false;/);
  assert.match(loginPopupSource, /if \(sessionSeenInMemory\) return true;/);
  assert.match(loginPopupSource, /window\.sessionStorage\.getItem\(SESSION_SEEN_KEY\)/);
  assert.match(loginPopupSource, /window\.sessionStorage\.setItem\(SESSION_SEEN_KEY, '1'\)/);
  assert.match(loginPopupSource, /seenRef\.current/);
  assert.match(loginPopupSource, /if \(seenRef\.current \|\| wasSeenThisSession\(\)\) return;/);
});

test('sign-in sheet is triggered only after adding a plant to cart (no timer or scroll gate)', () => {
  assert.match(loginPopupSource, /CART_ITEM_ADDED_EVENT/);
  assert.match(loginPopupSource, /window\.addEventListener\(CART_ITEM_ADDED_EVENT, handleCartAdded\)/);
  assert.doesNotMatch(loginPopupSource, /ENGAGEMENT_DELAY_MS/);
  assert.doesNotMatch(loginPopupSource, /setTimeout\(/);
  assert.doesNotMatch(loginPopupSource, /window\.scrollY/);
});

test('the sheet stays out of the way once dismissed, signed in, or on order pages', () => {
  assert.match(loginPopupSource, /const handleClose = useCallback\(\(\) => \{[\s\S]*?setDismissed\(true\);/);
  assert.match(
    loginPopupSource,
    /const visible = triggered && !dismissed && !loading && !user && !pathname\.startsWith\('\/order\/'\);/
  );
  assert.match(loginPopupSource, /if \(!visible\) return null;/);
  assert.match(loginPopupSource, /Continue as guest/);
});

test('the desktop sheet is a centred two-column card with dialog accessibility and focus trap', () => {
  assert.match(loginPopupSource, /md:items-center/);
  assert.match(loginPopupSource, /md:grid md:max-w-3xl md:grid-cols-\[1\.05fr_1fr\] md:rounded-\[28px\]/);
  assert.match(loginPopupSource, /role="dialog"/);
  assert.match(loginPopupSource, /aria-modal="true"/);
  assert.match(loginPopupSource, /flex justify-center md:hidden/);
  assert.match(loginPopupSource, /aria-label="Close"/);
  assert.match(loginPopupSource, /event\.key === 'Escape'/);
  assert.match(loginPopupSource, /event\.key === 'Tab'/);
});
