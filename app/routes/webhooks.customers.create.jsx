import { authenticate } from "../shopify.server";
import prisma from "../db.server";
import { createReferral } from "../services/referral-service.js";

export const action = async ({ request }) => {
  try {
    const { topic, shop, session, payload } = await authenticate.webhook(request);

    console.log(`=== Customer Created Webhook: ${shop} ===`);

    if (!payload || !payload.id) {
      console.error("Invalid payload received");
      return new Response("Invalid payload", { status: 400 });
    }

    const customerId = `gid://shopify/Customer/${payload.id}`;
    const customerEmail = payload.email;

    console.log(`New customer created: ${customerId} (${customerEmail})`);

    // Get active campaign for this shop
    const campaign = await prisma.referralCampaign.findFirst({
      where: {
        shop,
        active: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    if (!campaign) {
      console.log("No active campaign found - skipping referral code generation");
      return new Response("No active campaign", { status: 200 });
    }

    console.log(`Active campaign found: ${campaign.name} (${campaign.id})`);

    // Check if customer already has a referral code for this campaign
    const existing = await prisma.referral.findFirst({
      where: {
        shop,
        referrerCustomerId: customerId,
        campaignId: campaign.id,
      },
    });

    if (existing) {
      console.log(`Customer already has referral code: ${existing.referralCode}`);
      return new Response("Referral already exists", { status: 200 });
    }

    // Create referral code for new customer
    const referral = await createReferral(shop, customerId, campaign.id);

    console.log(`✅ Referral code created automatically: ${referral.referralCode}`);
    console.log(`Customer ${customerEmail} can now share their code with friends!`);

    // TODO: Send welcome email with referral code
    // This would be implemented with Shopify's email API or a third-party service

    return new Response("Referral created", { status: 200 });
  } catch (error) {
    console.error("Error processing customer webhook:", error);
    return new Response("Internal error", { status: 500 });
  }
};
