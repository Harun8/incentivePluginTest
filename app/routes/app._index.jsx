import { json } from "@remix-run/node";
import { useLoaderData, Link } from "@remix-run/react";
import {
  Page,
  Layout,
  Card,
  Text,
  BlockStack,
  InlineGrid,
  Button,
  DataTable,
} from "@shopify/polaris";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";

export const loader = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  // Get campaigns
  const campaigns = await prisma.referralCampaign.findMany({
    where: { shop },
    orderBy: { createdAt: "desc" },
  });

  // Get referrals with stats
  const referrals = await prisma.referral.findMany({
    where: { shop },
    orderBy: { createdAt: "desc" },
    take: 10,
    include: { campaign: true },
  });

  // Calculate stats
  const allReferrals = await prisma.referral.findMany({ where: { shop } });
  const stats = {
    total: allReferrals.length,
    pending: allReferrals.filter((r) => r.status === "pending").length,
    completed: allReferrals.filter((r) => r.status === "completed").length,
    rewarded: allReferrals.filter((r) => r.status === "rewarded").length,
    totalRevenue: allReferrals
      .filter((r) => r.refereeOrderValue)
      .reduce((sum, r) => sum + parseFloat(r.refereeOrderValue || 0), 0),
    totalCredits: allReferrals
      .filter((r) => r.status === "rewarded")
      .reduce(
        (sum, r) =>
          sum +
          parseFloat(r.refereeCreditAmount || 0) +
          parseFloat(r.referrerCreditAmount || 0),
        0
      ),
  };

  return json({ campaigns, referrals, stats });
};

export default function Index() {
  const { campaigns, referrals, stats } = useLoaderData();

  const roi = stats.totalCredits > 0
    ? ((stats.totalRevenue / stats.totalCredits) * 100).toFixed(0)
    : 0;

  return (
    <Page title="Gift-a-Friend Dashboard">
      <BlockStack gap="500">
        <Layout>
          <Layout.Section>
            <InlineGrid columns={{ xs: 1, sm: 2, md: 4 }} gap="400">
              <Card>
                <BlockStack gap="200">
                  <Text variant="headingMd" as="h3">
                    Total Referrals
                  </Text>
                  <Text variant="heading2xl" as="p">
                    {stats.total}
                  </Text>
                </BlockStack>
              </Card>
              <Card>
                <BlockStack gap="200">
                  <Text variant="headingMd" as="h3">
                    Pending
                  </Text>
                  <Text variant="heading2xl" as="p">
                    {stats.pending}
                  </Text>
                </BlockStack>
              </Card>
              <Card>
                <BlockStack gap="200">
                  <Text variant="headingMd" as="h3">
                    Rewarded
                  </Text>
                  <Text variant="heading2xl" as="p">
                    {stats.rewarded}
                  </Text>
                </BlockStack>
              </Card>
              <Card>
                <BlockStack gap="200">
                  <Text variant="headingMd" as="h3">
                    ROI
                  </Text>
                  <Text variant="heading2xl" as="p">
                    {roi}%
                  </Text>
                </BlockStack>
              </Card>
            </InlineGrid>
          </Layout.Section>

          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <InlineGrid columns={2} alignItems="center">
                  <Text variant="headingLg" as="h2">
                    Active Campaigns
                  </Text>
                  <div style={{ textAlign: "right" }}>
                    <Link to="/app/campaigns/new">
                      <Button variant="primary">Create Campaign</Button>
                    </Link>
                  </div>
                </InlineGrid>
                {campaigns.length === 0 ? (
                  <Text>No campaigns yet. Create one to get started!</Text>
                ) : (
                  <DataTable
                    columnContentTypes={["text", "text", "text", "text"]}
                    headings={["Campaign", "Credit Amount", "Status", ""]}
                    rows={campaigns.map((c) => [
                      c.name,
                      `${c.creditAmount} ${c.currency}`,
                      c.active ? "Active" : "Inactive",
                      <Link key={c.id} to={`/app/campaigns/${c.id}`}>
                        View
                      </Link>,
                    ])}
                  />
                )}
              </BlockStack>
            </Card>
          </Layout.Section>

          <Layout.Section>
            <Card>
              <BlockStack gap="400">
                <Text variant="headingLg" as="h2">
                  Recent Referrals
                </Text>
                {referrals.length === 0 ? (
                  <Text>No referrals yet.</Text>
                ) : (
                  <DataTable
                    columnContentTypes={["text", "text", "text", "text"]}
                    headings={["Code", "Campaign", "Status", "Date"]}
                    rows={referrals.map((r) => [
                      r.referralCode,
                      r.campaign.name,
                      r.status,
                      new Date(r.createdAt).toLocaleDateString(),
                    ])}
                  />
                )}
                <div>
                  <Link to="/app/referrals">
                    <Button>View All Referrals</Button>
                  </Link>
                </div>
              </BlockStack>
            </Card>
          </Layout.Section>
        </Layout>
      </BlockStack>
    </Page>
  );
}
