/**
 * Shopify Store Credit Management Service
 * Handles gift card creation (store credits) via Shopify Admin GraphQL API
 *
 * TEMPORARY: Falls back to discount codes if gift cards require approval
 * TODO: Remove discount code fallback after Shopify approves write_gift_cards scope
 */

/**
 * Create discount code as fallback (temporary for testing)
 * Uses modern Shopify Discount Functions API
 * @private
 */
async function createDiscountCodeFallback(admin, params) {
  const {
    code,
    customerId,
    discountValue,
    validityDays = 365,
  } = params;

  const startsAt = new Date().toISOString();
  const endsAt = new Date(Date.now() + validityDays * 24 * 60 * 60 * 1000).toISOString();

  // Use the modern discountCodeBasicCreate mutation
  const mutation = `
    mutation CreateDiscountCode($basicCodeDiscount: DiscountCodeBasicInput!) {
      discountCodeBasicCreate(basicCodeDiscount: $basicCodeDiscount) {
        codeDiscountNode {
          id
          codeDiscount {
            ... on DiscountCodeBasic {
              codes(first: 1) {
                edges {
                  node {
                    code
                  }
                }
              }
              title
              customerGets {
                value {
                  ... on DiscountAmount {
                    amount {
                      amount
                    }
                  }
                }
              }
            }
          }
        }
        userErrors {
          field
          message
        }
      }
    }
  `;

  const basicCodeDiscount = {
    title: `Referral Reward - ${code}`,
    code: code,
    startsAt: startsAt,
    endsAt: endsAt,
    customerGets: {
      value: {
        discountAmount: {
          amount: parseFloat(discountValue),
          appliesOnEachItem: false,
        },
      },
      items: {
        all: true,
      },
    },
    customerSelection: {
      customers: {
        add: [customerId],
      },
    },
    usageLimit: 1,
  };

  try {
    const response = await admin.graphql(mutation, {
      variables: { basicCodeDiscount },
    });

    const data = response.body || response;

    if (data.data?.discountCodeBasicCreate?.userErrors?.length > 0) {
      throw new Error(
        `Discount Error: ${data.data.discountCodeBasicCreate.userErrors.map((e) => e.message).join(", ")}`
      );
    }

    const codeDiscountNode = data.data?.discountCodeBasicCreate?.codeDiscountNode;

    if (!codeDiscountNode) {
      throw new Error("Failed to create discount code");
    }

    const discountCode = codeDiscountNode.codeDiscount?.codes?.edges[0]?.node?.code || code;
    const discountId = codeDiscountNode.id;

    console.log(`⚠️  FALLBACK: Created discount code ${discountCode} for ${discountValue} (gift cards require approval)`);

    return {
      discountId: discountId,
      code: discountCode,
      customerId: customerId,
      amount: discountValue,
      currency: "DKK", // Default currency for fallback
      expiresOn: endsAt,
      isFallback: true, // Flag to indicate this is a temporary discount code
    };
  } catch (error) {
    console.error("Error creating discount code fallback:", error);
    throw error;
  }
}

/**
 * Create a gift card (store credit) for a specific customer
 * Falls back to discount codes if gift cards require Shopify approval
 * @param {object} admin - Shopify admin GraphQL client
 * @param {object} params - Gift card parameters
 * @returns {Promise<object>} Created gift card or discount code details
 */
export async function createCustomerDiscount(admin, params) {
  const {
    code,
    customerId, // Shopify GID: gid://shopify/Customer/123
    discountType, // Always "fixed_amount" for store credits
    discountValue, // Amount in currency (e.g., "100" for 100 kr)
    validityDays = 365, // Gift cards typically valid for 1 year
    usageLimit = 1,
    minOrderValue = null,
  } = params;

  // Calculate expiry date (gift cards typically valid for 1 year)
  const expiresOn = new Date(Date.now() + validityDays * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  // Create gift card mutation (store credit)
  const mutation = `
    mutation CreateGiftCard($input: GiftCardCreateInput!) {
      giftCardCreate(input: $input) {
        giftCard {
          id
          initialValue {
            amount
            currencyCode
          }
          balance {
            amount
            currencyCode
          }
          customer {
            id
            email
          }
          note
          expiresOn
          maskedCode
        }
        giftCardCode
        userErrors {
          field
          message
        }
      }
    }
  `;

  const amount = parseFloat(discountValue);

  const input = {
    note: `Referral reward - ${code}`,
    expiresOn: expiresOn,
    customerId: customerId,
    initialValue: amount,
  };

  try {
    const response = await admin.graphql(mutation, {
      variables: { input },
    });

    // Handle response - Shopify GraphQL client returns data directly
    const data = response.body || response;

    if (data.data?.giftCardCreate?.userErrors?.length > 0) {
      throw new Error(
        `Shopify API Error: ${data.data.giftCardCreate.userErrors.map((e) => e.message).join(", ")}`
      );
    }

    const giftCard = data.data?.giftCardCreate?.giftCard;
    const giftCardCode = data.data?.giftCardCreate?.giftCardCode;

    if (!giftCard) {
      throw new Error("Failed to create gift card (store credit)");
    }

    console.log(`✅ Created gift card: ${giftCardCode} with value ${giftCard.balance.amount} ${giftCard.balance.currencyCode}`);

    return {
      discountId: giftCard.id,
      code: giftCardCode,
      customerId: customerId,
      amount: giftCard.balance.amount,
      currency: giftCard.balance.currencyCode,
      expiresOn: giftCard.expiresOn,
      isFallback: false,
    };
  } catch (error) {
    // Check if error is due to protected customer data approval requirement
    const errorMessage = error.message || String(error);

    if (errorMessage.includes("not approved") ||
        errorMessage.includes("protected customer data") ||
        errorMessage.includes("GiftCard object")) {

      console.log("⚠️  Gift cards require Shopify approval - falling back to discount codes for testing");
      console.log("📝 Apply for protected customer data access: https://shopify.dev/docs/apps/launch/protected-customer-data");

      // Fallback to discount code
      try {
        return await createDiscountCodeFallback(admin, params);
      } catch (fallbackError) {
        console.error("Error creating discount code fallback:", fallbackError);
        throw new Error(`Both gift card and discount code creation failed: ${fallbackError.message}`);
      }
    }

    // For other errors, throw as-is
    console.error("Error creating gift card:", error);
    throw error;
  }
}

/**
 * Delete a discount code
 */
export async function deleteDiscount(admin, discountId) {
  const mutation = `
    mutation DeleteDiscount($id: ID!) {
      discountCodeDelete(id: $id) {
        deletedCodeDiscountId
        userErrors {
          field
          message
        }
      }
    }
  `;

  try {
    const response = await admin.graphql(mutation, {
      variables: { id: discountId },
    });

    const data = response.body || response;

    if (data.data?.discountCodeDelete?.userErrors?.length > 0) {
      throw new Error(
        `Shopify API Error: ${data.data.discountCodeDelete.userErrors.map((e) => e.message).join(", ")}`
      );
    }

    return {
      success: true,
      deletedId: data.data?.discountCodeDelete?.deletedCodeDiscountId,
    };
  } catch (error) {
    console.error("Error deleting discount:", error);
    throw error;
  }
}

/**
 * Get customer by ID
 */
export async function getCustomer(admin, customerId) {
  const query = `
    query GetCustomer($id: ID!) {
      customer(id: $id) {
        id
        email
        firstName
        lastName
        orders(first: 1) {
          edges {
            node {
              id
            }
          }
        }
      }
    }
  `;

  try {
    const response = await admin.graphql(query, {
      variables: { id: customerId },
    });

    const data = response.body || response;
    return data.data?.customer || null;
  } catch (error) {
    console.error("Error fetching customer:", error);
    return null;
  }
}

/**
 * Check if customer has any orders
 */
export async function customerHasOrders(admin, customerId) {
  const customer = await getCustomer(admin, customerId);
  return customer?.orders?.edges?.length > 0;
}
