import { json } from "@remix-run/node";
import { useLoaderData } from "@remix-run/react";
import { Page, Card, DataTable, Badge } from "@shopify/polaris";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const referrals = await prisma.referral.findMany({
    where: { shop: session.shop },
    include: { campaign: true },
    orderBy: { createdAt: "desc" },
  });
  return json({ referrals });
};

export default function Referrals() {
  const { referrals } = useLoaderData();

  const getStatusBadge = (status) => {
    const statusMap = {
      pending: "info",
      completed: "warning",
      rewarded: "success",
      expired: "critical",
    };
    return <Badge tone={statusMap[status] || "info"}>{status}</Badge>;
  };

  return (
    <Page title="Referrals">
      <Card>
        {referrals.length === 0 ? (
          <p>No referrals yet.</p>
        ) : (
          <DataTable
            columnContentTypes={["text", "text", "text", "text", "text"]}
            headings={["Code", "Campaign", "Referrer", "Status", "Created"]}
            rows={referrals.map((r) => [
              r.referralCode,
              r.campaign.name,
              r.referrerCustomerId.split("/").pop(),
              getStatusBadge(r.status),
              new Date(r.createdAt).toLocaleDateString(),
            ])}
          />
        )}
      </Card>
    </Page>
  );
}
