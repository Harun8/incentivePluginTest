import { generateReferralCode, generateDiscountCode } from "./referral-code.js";
import { createCustomerDiscount, customerHasOrders } from "./shopify-discount.js";
import prisma from "../db.server.js";

/**
 * Create a new referral for a customer
 */
export async function createReferral(shop, customerId, campaignId) {
  // Check if customer already has a referral for this campaign
  const existing = await prisma.referral.findFirst({
    where: {
      shop,
      referrerCustomerId: customerId,
      campaignId,
      status: { not: "expired" },
    },
  });

  if (existing) {
    return existing;
  }

  // Get campaign
  const campaign = await prisma.referralCampaign.findFirst({
    where: { id: campaignId, shop, active: true },
  });

  if (!campaign) {
    throw new Error("Campaign not found or inactive");
  }

  // Check if customer has reached max referrals
  const referralCount = await prisma.referral.count({
    where: {
      shop,
      referrerCustomerId: customerId,
      campaignId,
    },
  });

  if (referralCount >= campaign.maxUsesPerCustomer) {
    throw new Error("Maximum referrals reached for this campaign");
  }

  // Generate unique referral code
  let referralCode;
  let attempts = 0;
  const maxAttempts = 5;

  while (attempts < maxAttempts) {
    referralCode = generateReferralCode(customerId, Date.now() + attempts);

    const exists = await prisma.referral.findUnique({
      where: { referralCode },
    });

    if (!exists) break;
    attempts++;
  }

  if (attempts >= maxAttempts) {
    throw new Error("Failed to generate unique referral code");
  }

  // Calculate expiration date
  const expiresAt = new Date(Date.now() + campaign.validityDays * 24 * 60 * 60 * 1000);

  // Create referral
  const referral = await prisma.referral.create({
    data: {
      shop,
      campaignId,
      referrerCustomerId: customerId,
      referralCode,
      expiresAt,
      status: "pending",
    },
  });

  // Log event
  await prisma.referralEvent.create({
    data: {
      referralId: referral.id,
      shop,
      eventType: "created",
      metadata: JSON.stringify({ customerId }),
    },
  });

  return referral;
}

/**
 * Apply referral code to a customer (when they make first purchase)
 */
export async function applyReferralCode(admin, shop, referralCode, refereeCustomerId, orderDetails) {
  // Find referral
  const referral = await prisma.referral.findUnique({
    where: { referralCode },
    include: { campaign: true },
  });

  if (!referral) {
    throw new Error("Invalid referral code");
  }

  if (referral.shop !== shop) {
    throw new Error("Referral code is for a different shop");
  }

  if (referral.status !== "pending") {
    throw new Error("Referral code already used or expired");
  }

  if (referral.expiresAt && new Date() > referral.expiresAt) {
    await prisma.referral.update({
      where: { id: referral.id },
      data: { status: "expired" },
    });
    throw new Error("Referral code has expired");
  }

  // Check if referee is the same as referrer (prevent self-referral)
  if (referral.referrerCustomerId === refereeCustomerId) {
    throw new Error("Cannot use your own referral code");
  }

  // Check if referee has already used a referral
  const existingReferee = await prisma.referral.findFirst({
    where: {
      shop,
      refereeCustomerId,
      status: { in: ["completed", "rewarded"] },
    },
  });

  if (existingReferee) {
    throw new Error("Customer has already used a referral code");
  }

  // Check if order meets minimum value
  const campaign = referral.campaign;
  if (campaign.minOrderValue) {
    const orderValue = parseFloat(orderDetails.totalPrice);
    const minValue = parseFloat(campaign.minOrderValue);

    if (orderValue < minValue) {
      throw new Error(`Order must be at least $${minValue} to qualify`);
    }
  }

  // Create gift card (store credit) for referee
  let refereeGiftCardCode = referral.refereeGiftCardCode;
  let refereeGiftCardId = referral.refereeGiftCardId;
  let refereeCreditAmount = referral.refereeCreditAmount;

  if (!refereeGiftCardCode) {
    console.log(`Creating gift card for referee: ${refereeCustomerId} - Amount: ${campaign.creditAmount} ${campaign.currency}`);

    const giftCard = await createCustomerDiscount(admin, {
      code: `REFEREE-${referral.referralCode}`,
      customerId: refereeCustomerId,
      discountType: "fixed_amount",
      discountValue: campaign.creditAmount,
      validityDays: campaign.validityDays,
    });

    refereeGiftCardCode = giftCard.code;
    refereeGiftCardId = giftCard.discountId;
    refereeCreditAmount = campaign.creditAmount;
  }

  // Update referral with referee information
  const updatedReferral = await prisma.referral.update({
    where: { id: referral.id },
    data: {
      refereeCustomerId,
      refereeEmail: orderDetails.email,
      refereeOrderId: orderDetails.orderId,
      refereeOrderValue: orderDetails.totalPrice,
      refereeGiftCardCode,
      refereeGiftCardId,
      refereeCreditAmount,
      status: "completed",
      completedAt: new Date(),
    },
  });

  // Log event
  await prisma.referralEvent.create({
    data: {
      referralId: referral.id,
      shop,
      eventType: "completed",
      metadata: JSON.stringify({
        refereeCustomerId,
        orderId: orderDetails.orderId,
        orderValue: orderDetails.totalPrice,
      }),
    },
  });

  return updatedReferral;
}

/**
 * Reward the referrer (called after referee completes first order)
 */
export async function rewardReferrer(admin, shop, referralId) {
  const referral = await prisma.referral.findUnique({
    where: { id: referralId },
    include: { campaign: true },
  });

  if (!referral) {
    throw new Error("Referral not found");
  }

  if (referral.status !== "completed") {
    throw new Error("Referral must be completed before rewarding");
  }

  if (referral.referrerGiftCardCode) {
    return referral; // Already rewarded
  }

  const campaign = referral.campaign;

  console.log(`Creating gift card for referrer: ${referral.referrerCustomerId} - Amount: ${campaign.creditAmount} ${campaign.currency}`);

  // Create gift card (store credit) for referrer - SAME amount as referee
  const giftCard = await createCustomerDiscount(admin, {
    code: `REFERRER-${referral.referralCode}`,
    customerId: referral.referrerCustomerId,
    discountType: "fixed_amount",
    discountValue: campaign.creditAmount, // Same amount as referee
    validityDays: campaign.validityDays,
  });

  // Update referral
  const updatedReferral = await prisma.referral.update({
    where: { id: referralId },
    data: {
      referrerGiftCardCode: giftCard.code,
      referrerGiftCardId: giftCard.discountId,
      referrerCreditAmount: campaign.creditAmount,
      status: "rewarded",
      rewardedAt: new Date(),
    },
  });

  // Log appropriate message based on whether we're using gift cards or discount codes
  if (giftCard.isFallback) {
    console.log(`⚠️  Both parties rewarded with ${campaign.creditAmount} ${campaign.currency} discount codes (TEMPORARY FALLBACK)`);
    console.log(`📝 Once Shopify approves write_gift_cards scope, these will become gift cards automatically`);
  } else {
    console.log(`✅ Both parties rewarded with ${campaign.creditAmount} ${campaign.currency} store credit (gift cards)`);
  }

  // Log event
  await prisma.referralEvent.create({
    data: {
      referralId,
      shop,
      eventType: "rewarded",
      metadata: JSON.stringify({
        referrerGiftCardCode: giftCard.code,
        refereeGiftCardCode: referral.refereeGiftCardCode,
        creditAmount: campaign.creditAmount,
        currency: campaign.currency,
      }),
    },
  });

  return updatedReferral;
}

/**
 * Get referrals for a customer
 */
export async function getCustomerReferrals(shop, customerId) {
  return await prisma.referral.findMany({
    where: {
      shop,
      referrerCustomerId: customerId,
    },
    include: {
      campaign: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });
}

/**
 * Get referral statistics for a customer
 */
export async function getCustomerStats(shop, customerId) {
  const referrals = await prisma.referral.findMany({
    where: {
      shop,
      referrerCustomerId: customerId,
    },
  });

  return {
    total: referrals.length,
    pending: referrals.filter((r) => r.status === "pending").length,
    completed: referrals.filter((r) => r.status === "completed").length,
    rewarded: referrals.filter((r) => r.status === "rewarded").length,
    expired: referrals.filter((r) => r.status === "expired").length,
  };
}
