import { json } from "@remix-run/node";
import { useLoaderData, Link } from "@remix-run/react";
import { Page, Card, DataTable, Button, BlockStack } from "@shopify/polaris";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const campaigns = await prisma.referralCampaign.findMany({
    where: { shop: session.shop },
    orderBy: { createdAt: "desc" },
  });
  return json({ campaigns });
};

export default function Campaigns() {
  const { campaigns } = useLoaderData();

  return (
    <Page
      title="Campaigns"
      primaryAction={{
        content: "Create Campaign",
        url: "/app/campaigns/new",
      }}
    >
      <Card>
        <BlockStack gap="400">
          {campaigns.length === 0 ? (
            <p>No campaigns yet. Create your first campaign!</p>
          ) : (
            <DataTable
              columnContentTypes={["text", "text", "text", "text", "text", "text"]}
              headings={["Name", "Credit Amount", "Min Order", "Validity", "Status", ""]}
              rows={campaigns.map((c) => [
                c.name,
                `${c.creditAmount} ${c.currency}`,
                c.minOrderValue || "-",
                `${c.validityDays} days`,
                c.active ? "Active" : "Inactive",
                <Link key={c.id} to={`/app/campaigns/${c.id}`}>Edit</Link>,
              ])}
            />
          )}
        </BlockStack>
      </Card>
    </Page>
  );
}
