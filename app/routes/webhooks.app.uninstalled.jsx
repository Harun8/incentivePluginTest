import { authenticate } from "../shopify.server";
import prisma from "../db.server";

export const action = async ({ request }) => {
  const { shop, session, payload } = await authenticate.webhook(request);

  console.log(`App uninstalled from shop: ${shop}`);

  // Clean up: Delete all sessions for this shop
  if (shop) {
    await prisma.session.deleteMany({ where: { shop } });
  }

  return new Response();
};
