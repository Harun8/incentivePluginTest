import { authenticate } from "../shopify.server";
import { applyReferralCode, rewardReferrer } from "../services/referral-service.js";

export const action = async ({ request }) => {
  try {
    const { admin, session } = await authenticate.admin(request);
    const formData = await request.formData();

    const referralCode = formData.get("referralCode");
    const refereeCustomerId = formData.get("refereeCustomerId");
    const orderId = formData.get("orderId") || `gid://shopify/Order/${Date.now()}`;
    const totalPrice = formData.get("totalPrice") || "500.00";
    const email = formData.get("email") || "test@example.com";

    console.log(`\n=== Manual Test: Processing Referral ===`);
    console.log(`Referral Code: ${referralCode}`);
    console.log(`Referee: ${refereeCustomerId}`);
    console.log(`Order: ${orderId} (${totalPrice} DKK)`);

    // Apply referral code (creates referee gift card)
    const referral = await applyReferralCode(
      admin,
      session.shop,
      referralCode,
      refereeCustomerId,
      {
        orderId,
        totalPrice,
        email,
      }
    );

    console.log(`✅ Referee rewarded: ${referral.refereeGiftCardCode}`);

    // Reward referrer (creates referrer gift card)
    const rewarded = await rewardReferrer(admin, session.shop, referral.id);

    console.log(`✅ Referrer rewarded: ${rewarded.referrerGiftCardCode}`);
    console.log(`=== Test Complete ===\n`);

    return new Response(
      JSON.stringify({
        success: true,
        referral: rewarded,
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (error) {
    console.error("Test error:", error);
    return new Response(
      JSON.stringify({
        error: error.message,
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
};
