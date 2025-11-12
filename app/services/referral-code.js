/**
 * Generate a unique referral code for a customer
 * Format: REF-XXXXX (5 alphanumeric characters)
 */
export function generateReferralCode(customerId, timestamp = Date.now()) {
  // Extract numeric ID from Shopify GID if present
  const numericId = typeof customerId === 'string'
    ? customerId.split('/').pop()
    : customerId;

  // Create a hash from customer ID and timestamp
  const hash = `${numericId}-${timestamp}`;
  const code = btoa(hash)
    .replace(/[^A-Z0-9]/g, '')
    .substring(0, 5);

  return `REF-${code}`;
}

/**
 * Generate a discount code (used as fallback before gift card approval)
 * Format: DISCOUNT-XXXXX
 */
export function generateDiscountCode(referralCode) {
  return `DISCOUNT-${referralCode}`;
}
