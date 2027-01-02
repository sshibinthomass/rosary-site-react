import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const cartPageSource = fs.readFileSync(path.join(__dirname, '..', 'src', 'pages', 'CartPage.jsx'), 'utf8');

test('cart checkout flow uses order-request wording instead of payment-style checkout wording', () => {
  // The redesign renamed the visible controls; the rule is unchanged — nothing
  // on this page may imply that money changes hands on the site.
  assert.match(cartPageSource, /Continue · \{CURRENCY\}\{plantsTotal/);
  assert.match(cartPageSource, /Nothing is charged yet/);
  assert.match(cartPageSource, /Send order on WhatsApp · \$\{CURRENCY\}\$\{plantsTotal\.toLocaleString\('en-IN'\)\} \+ delivery/);
  assert.match(cartPageSource, /DELIVERY_RANGE_LABEL/);
  assert.match(cartPageSource, /confirmed on WhatsApp/);

  assert.doesNotMatch(cartPageSource, />\s*Proceed to Checkout\s*</);
  assert.doesNotMatch(cartPageSource, /Order via WhatsApp/);
  assert.doesNotMatch(cartPageSource, />\s*Calculated at checkout\s*</);
});

test('cart checkout explains the next WhatsApp order steps', () => {
  assert.match(cartPageSource, /eyebrow="What happens next"/);
  assert.match(cartPageSource, /Four steps, all on WhatsApp/);

  for (const step of [
    'Your cart reaches us',
    'We tell you the delivery charge',
    'You pay the total',
    'Packed and dispatched',
  ]) {
    assert.match(cartPageSource, new RegExp(`title="${step}"`));
  }
});

test('cart saves delivery details with an inline checkbox instead of a modal', () => {
  assert.match(cartPageSource, /Save these details for next order/);
  assert.match(cartPageSource, /saveDetailsForNextOrder/);
  assert.match(cartPageSource, /setSaveDetailsForNextOrder\(e\.target\.checked\)/);
  assert.match(cartPageSource, /if \(user && saveDetailsForNextOrder\)/);

  assert.doesNotMatch(cartPageSource, /showSaveConfirm/);
  assert.doesNotMatch(cartPageSource, /handleConfirmSave/);
  assert.doesNotMatch(cartPageSource, /handleSkipSave/);
  assert.doesNotMatch(cartPageSource, /Save for next time\?/);
  assert.doesNotMatch(cartPageSource, /No, just order/);
  assert.doesNotMatch(cartPageSource, /Yes, Save & Order/);
});

test('cart shows a persistent confirmation panel after opening WhatsApp', () => {
  assert.match(cartPageSource, /checkoutConfirmation/);
  assert.match(cartPageSource, /setCheckoutConfirmation\(\{/);
  assert.match(
    cartPageSource,
    /Your order request was opened in WhatsApp\. Please tap Send there to confirm\. No payment has been collected on this site\./
  );
  assert.match(cartPageSource, />\s*Keep shopping\s*</);
  assert.match(cartPageSource, />\s*Resend on WhatsApp\s*</);
  assert.match(cartPageSource, />\s*View order\s*</);
  assert.match(cartPageSource, /openExternalUrl\(checkoutConfirmation\.whatsappUrl\)/);

  const confirmationPanelIndex = cartPageSource.indexOf('checkoutConfirmationPanel');
  const emptyCartIndex = cartPageSource.indexOf('Your cart is empty');
  assert.ok(confirmationPanelIndex !== -1, 'CartPage should define a reusable confirmation panel');
  assert.ok(
    confirmationPanelIndex < emptyCartIndex,
    'confirmation panel should be prepared before the empty-cart return so saved orders do not show only an empty cart'
  );
});

test('cart keeps checkout open with a retryable error when order verification fails', () => {
  assert.match(
    cartPageSource,
    /Order was not confirmed\. Your cart is safe—please try again\./
  );
  assert.match(
    cartPageSource,
    /catch \(err\) \{[\s\S]*?setShowCheckout\(true\);[\s\S]*?Order was not confirmed/
  );
});

test('cart keeps a failed checkout support code visible for complaint lookup', () => {
  assert.match(cartPageSource, /const \[checkoutIssue, setCheckoutIssue\] = useState\(null\)/);
  assert.match(
    cartPageSource,
    /catch \(err\) \{[\s\S]*?setCheckoutIssue\(\{[\s\S]*?supportCode:\s*err\?\.supportCode\s*\|\|\s*''[\s\S]*?message:\s*'Order was not confirmed\.[^']+please try again\.'/
  );
  assert.match(cartPageSource, /\{checkoutIssue\.message\}/);
  assert.match(cartPageSource, /checkoutIssue\.supportCode\s*&&/);
  assert.match(cartPageSource, /Support code:\s*\{checkoutIssue\.supportCode\}/);
});

test('cart clears a previous checkout issue when starting a new attempt', () => {
  assert.match(
    cartPageSource,
    /const handleCheckoutClick = async \(\) => \{[\s\S]*?setCheckoutIssue\(null\);[\s\S]*?initiateWhatsAppCheckout/
  );
});

test('cart reserves the initial browser window before any awaited checkout action', () => {
  assert.match(
    cartPageSource,
    /import \{ openExternalUrl, reserveExternalUrlWindow \} from ['"]\.\.\/utils\/externalNavigation['"]/,
  );
  const handlerStart = cartPageSource.indexOf('const handleCheckoutClick = async () => {');
  const handlerEnd = cartPageSource.indexOf('const handleItemClick', handlerStart);
  const handler = cartPageSource.slice(handlerStart, handlerEnd);
  const guardIndex = handler.indexOf('if (isSaving) return;');
  const reservationIndex = handler.indexOf('const externalUrlReservation = reserveExternalUrlWindow();');
  const firstAwaitIndex = handler.indexOf('await ');

  assert.ok(handlerStart >= 0 && handlerEnd > handlerStart);
  assert.ok(guardIndex >= 0);
  assert.ok(reservationIndex > guardIndex);
  assert.ok(reservationIndex < firstAwaitIndex);
  assert.match(
    handler,
    /initiateWhatsAppCheckout\([\s\S]*?promoInfo,\s*externalUrlReservation,?\s*\)/,
  );
});

test('cart clears stale location through the shared pincode normalizer', () => {
  assert.match(cartPageSource, /normalizeCheckoutPincode/);
  assert.match(
    cartPageSource,
    /setCheckoutInfo\(prev => normalizeCheckoutPincode\(prev, value\)\)/
  );
});

test('cart continues to allow orders with optional delivery details', () => {
  assert.doesNotMatch(cartPageSource, /required=/);
  assert.doesNotMatch(cartPageSource, /isCheckoutInfoValid/);
  assert.match(cartPageSource, /disabled=\{isSaving\}/);
});

test('cart treats WhatsApp launch failure as a saved order with retry', () => {
  assert.match(cartPageSource, /whatsappOpened/);
  assert.match(cartPageSource, /Your order is safely saved/);
  assert.match(cartPageSource, /WhatsApp could not open/);
  assert.match(cartPageSource, /Resend on WhatsApp/);
  assert.match(cartPageSource, /if \(checkoutResult\?\.savedToFirestore\)/);
  assert.match(
    cartPageSource,
    /whatsappOpened:\s*checkoutResult\?\.whatsappOpened !== false/
  );
  assert.match(cartPageSource, /supportCode:\s*checkoutResult\?\.supportCode\s*\|\|\s*''/);
  assert.match(cartPageSource, /Support code:\s*\{confirmationSupportCode\}/);
  assert.match(cartPageSource, /Please tap Send there to confirm/);
  assert.doesNotMatch(cartPageSource, /WhatsApp message was sent/);
});

test('cart always shows the confirmation support code, including successful WhatsApp handoffs', () => {
  assert.match(cartPageSource, /\{confirmationSupportCode\s*&&\s*\(/);
  assert.doesNotMatch(
    cartPageSource,
    /!checkoutConfirmation\.whatsappOpened\s*&&\s*(checkoutConfirmation\.supportCode|confirmationSupportCode)/
  );
});

test('the support code the customer is given is the RPH order code', () => {
  assert.match(cartPageSource, /orderId:\s*checkoutResult\?\.order\?\.orderId\s*\|\|\s*''/);
  assert.match(
    cartPageSource,
    /const confirmationSupportCode = checkoutConfirmation[\s\S]*?checkoutConfirmation\.orderId \|\| checkoutConfirmation\.supportCode/
  );
  assert.match(cartPageSource, /Screenshot this code and send it to us on WhatsApp/);

  const orderPageSource = fs.readFileSync(path.join(__dirname, '..', 'src', 'pages', 'OrderPage.jsx'), 'utf8');
  assert.match(orderPageSource, /const supportCode = order\.orderId \|\| order\.supportCode \|\| ''/);
  assert.match(orderPageSource, /Screenshot\{' '\}/);
  assert.match(orderPageSource, /send it to us on WhatsApp/);
});

test('built-in WhatsApp retry reports success or failure through the opaque same-attempt callback', () => {
  assert.match(
    cartPageSource,
    /recordWhatsAppRetry:\s*checkoutResult\?\.recordWhatsAppRetry/
  );
  assert.match(
    cartPageSource,
    /await checkoutConfirmation\.recordWhatsAppRetry\?\.\(\{\s*success:\s*true\s*\}\)/
  );
  assert.match(
    cartPageSource,
    /await checkoutConfirmation\.recordWhatsAppRetry\?\.\(\{\s*success:\s*false,\s*error:\s*openError\s*\}\)/
  );
  assert.doesNotMatch(cartPageSource, /checkoutConfirmation[\s\S]{0,80}(?:writerIdToken|primaryUserIdToken)/);
  assert.doesNotMatch(cartPageSource, /initiateWhatsAppCheckout[\s\S]{0,240}handleOpenWhatsAppAgain/);
});

test('the guest sign-in prompt is an offer, not something that looks typeable', () => {
  // It used to be a sand pill with the same radius and fill as the fields
  // beside it, so it read as an empty input - and it asked for a sign-in
  // without offering one.
  assert.doesNotMatch(
    cartPageSource,
    /<p className="rounded-\[24px\] bg-\[var\(--bg-tertiary\)\][^"]*">\s*Sign in to save/
  );
  assert.match(cartPageSource, /bg-\[var\(--color-sage-200\)\][\s\S]{0,400}Sign in and these details fill themselves in next time\./);
  assert.match(cartPageSource, /onClick=\{handleCheckoutSignIn\}/);
  assert.match(cartPageSource, /const handleCheckoutSignIn = async \(\) => \{[\s\S]*?await signInWithGoogle\(\);/);
});

test('a field that cannot be typed in does not look like one that can', () => {
  assert.match(cartPageSource, /disabled:bg-\[var\(--bg-sunken\)\]/);
  assert.match(cartPageSource, /disabled:text-\[var\(--text-muted\)\]/);
  assert.match(cartPageSource, /disabled=\{sameAsPhone\}/);
});
