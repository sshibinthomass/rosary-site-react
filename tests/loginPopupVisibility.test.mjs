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

test('dismissing the sign-in sheet persists in localStorage for 30 days', () => {
  assert.match(loginPopupSource, /const DISMISS_STORAGE_KEY = 'rph_login_popup_dismissed_at';/);
  assert.match(loginPopupSource, /const DISMISS_TTL_MS = 30 \* 24 \* 60 \* 60 \* 1000;/);
  assert.match(loginPopupSource, /window\.localStorage\.getItem\(DISMISS_STORAGE_KEY\)/);
  assert.match(loginPopupSource, /window\.localStorage\.setItem\(DISMISS_STORAGE_KEY, String\(Date\.now\(\)\)\)/);
});

test('sign-in sheet is gated behind 45s+ delay and real engagement (scroll or navigation)', () => {
  assert.match(loginPopupSource, /const ENGAGEMENT_DELAY_MS = 45000;/);
  assert.match(loginPopupSource, /setTimeout\(\(\) => setWaited\(true\), ENGAGEMENT_DELAY_MS\)/);
  assert.match(loginPopupSource, /pathname !== initialPathnameRef\.current/);
  assert.match(loginPopupSource, /window\.scrollY > 120/);
  assert.doesNotMatch(loginPopupSource, /setTimeout\(\(\) => setWaited\(true\), 4000\)/);
});

test('the sheet stays out of the way once dismissed, signed in, or on order pages', () => {
  assert.match(loginPopupSource, /const handleClose = useCallback\(\(\) => \{[\s\S]*?setDismissed\(true\);/);
  assert.match(
    loginPopupSource,
    /const visible = waited && engaged && !dismissed && !loading && !user && !pathname\.startsWith\('\/order\/'\);/
  );
  assert.match(loginPopupSource, /if \(!visible\) return null;/);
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
