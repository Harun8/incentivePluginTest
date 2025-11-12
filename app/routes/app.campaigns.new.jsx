import { json, redirect } from "@remix-run/node";
import { Form, useActionData } from "@remix-run/react";
import { Page, Card, FormLayout, TextField, Button, Checkbox, BlockStack } from "@shopify/polaris";
import { authenticate } from "../shopify.server";
import prisma from "../db.server";

export const action = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const formData = await request.formData();

  const campaign = await prisma.referralCampaign.create({
    data: {
      shop: session.shop,
      name: formData.get("name"),
      description: formData.get("description") || null,
      creditAmount: formData.get("creditAmount"),
      currency: formData.get("currency") || "DKK",
      minOrderValue: formData.get("minOrderValue") || null,
      validityDays: parseInt(formData.get("validityDays") || "365"),
      maxUsesPerCustomer: parseInt(formData.get("maxUsesPerCustomer") || "10"),
      active: formData.get("active") === "on",
    },
  });

  return redirect(`/app/campaigns/${campaign.id}`);
};

export default function NewCampaign() {
  const actionData = useActionData();

  return (
    <Page
      title="Create Campaign"
      backAction={{ url: "/app/campaigns" }}
    >
      <Card>
        <Form method="post">
          <FormLayout>
            <TextField
              label="Campaign Name"
              name="name"
              autoComplete="off"
              required
            />
            <TextField
              label="Description"
              name="description"
              multiline={3}
              autoComplete="off"
            />
            <TextField
              label="Credit Amount (both parties receive this)"
              name="creditAmount"
              type="number"
              required
              helpText="e.g., 100"
            />
            <TextField
              label="Currency"
              name="currency"
              value="DKK"
              autoComplete="off"
            />
            <TextField
              label="Minimum Order Value"
              name="minOrderValue"
              type="number"
              helpText="Optional - e.g., 400"
            />
            <TextField
              label="Validity (days)"
              name="validityDays"
              type="number"
              value="365"
            />
            <TextField
              label="Max Uses Per Customer"
              name="maxUsesPerCustomer"
              type="number"
              value="10"
            />
            <Checkbox
              label="Active"
              name="active"
              checked
            />
            <Button submit variant="primary">
              Create Campaign
            </Button>
          </FormLayout>
        </Form>
      </Card>
    </Page>
  );
}
