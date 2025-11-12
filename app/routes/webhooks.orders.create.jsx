import { authenticate } from "../shopify.server";
import { applyReferralCode, rewardReferrer } from "../services/referral-service.js";

export const action = async ({ request }) => {
  try {
    const { topic, shop, session, admin, payload } = await authenticate.webhook(request);

    console.log(`=== Order Created Webhook: ${shop} ===`);

    if (!payload || !payload.id) {
      console.error("Invalid payload received");
      return new Response("Invalid payload", { status: 400 });
    }

    const orderId = `gid://shopify/Order/${payload.id}`;
    const customerId = payload.customer?.id
      ? `gid://shopify/Customer/${payload.customer.id}`
      : null;

    console.log(`Order: ${orderId}`);
    console.log(`Customer: ${customerId}`);

    if (!customerId) {
      console.log("No customer associated with order - skipping");
      return new Response("No customer", { status: 200 });
    }

    // Extract referral code from order notes or attributes
    let referralCode = null;

    // Check order notes
    if (payload.note) {
      const match = payload.note.match(/REF-[A-Z0-9]+/i);
      if (match) {
        referralCode = match[0].toUpperCase();
      }
    }

    // Check order attributes if not in notes
    if (!referralCode && payload.note_attributes) {
      const refAttr = payload.note_attributes.find(
        (attr) => attr.name.toLowerCase() === "referral_code"
      );
      if (refAttr) {
        referralCode = refAttr.value.toUpperCase();
      }
    }

    if (!referralCode) {
      console.log("No referral code found in order");
      return new Response("No referral code", { status: 200 });
    }

    console.log(`Found referral code: ${referralCode}`);

    // Apply referral code (creates referee reward)
    try {
      const referral = await applyReferralCode(admin, shop, referralCode, customerId, {
        orderId: orderId,
        totalPrice: payload.total_price,
        email: payload.customer.email,
      });

      console.log(`✅ Referral applied: ${referral.id}`);

      // Reward referrer (creates referrer reward)
      const rewarded = await rewardReferrer(admin, shop, referral.id);

      console.log(`✅ Both parties rewarded`);

      return new Response("Referral processed", { status: 200 });
    } catch (error) {
      // Expected errors (business logic) - log but don't fail webhook
      if (
        error.message.includes("Cannot use your own referral code") ||
        error.message.includes("Customer has already used a referral code") ||
        error.message.includes("Order must be at least") ||
        error.message.includes("Invalid referral code") ||
        error.message.includes("Referral code already used")
      ) {
        console.log(`⚠️  Referral not processed: ${error.message}`);
        return new Response("Referral not applicable", { status: 200 });
      }

      // Unexpected errors - rethrow
      throw error;
    }
  } catch (error) {
    console.error("Error processing order webhook:", error);
    return new Response("Internal error", { status: 500 });
  }
};
