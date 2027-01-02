import { DELIVERY_RANGE_LABEL } from '../config/constants.js';

const INDIAN_PINCODE_REGEX = /^[1-9]\d{5}$/;

export const PINCODE_VALID_MESSAGE = `Delivery ${DELIVERY_RANGE_LABEL}, confirmed on WhatsApp`;
export const PINCODE_INVALID_MESSAGE = 'Enter a valid 6-digit Indian pincode (e.g. 643101).';

/**
 * Validates a 6-digit Indian pincode and returns honest policy copy without
 * inventing delivery dates or exact per-pincode charges.
 */
export function checkIndianPincode(rawInput) {
  const digits = String(rawInput ?? '').replace(/\s+/g, '');
  if (!digits) {
    return { valid: false, pincode: '', message: PINCODE_INVALID_MESSAGE };
  }
  if (!INDIAN_PINCODE_REGEX.test(digits)) {
    return { valid: false, pincode: digits, message: PINCODE_INVALID_MESSAGE };
  }
  return {
    valid: true,
    pincode: digits,
    message: `Delivering to ${digits} — ${DELIVERY_RANGE_LABEL}, confirmed on WhatsApp`,
  };
}
