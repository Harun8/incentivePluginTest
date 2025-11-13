import { Form, useLoaderData } from "@remix-run/react";
import { login } from "../../shopify.server";
import { LoginErrorType } from "@shopify/shopify-app-remix/server";

export const loader = async ({ request }) => {
  const errors = await login(request);

  return { errors, polarisTranslations: {} };
};

export default function Auth() {
  const loaderData = useLoaderData();
  const actionData = {};
  const errors = actionData?.errors || loaderData?.errors;

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "100vh", fontFamily: "Inter, sans-serif" }}>
      <div style={{ maxWidth: "400px", width: "100%", padding: "24px" }}>
        <h1 style={{ fontSize: "24px", fontWeight: "600", marginBottom: "24px", textAlign: "center" }}>IncentivePlugin</h1>
        <div style={{ border: "1px solid #e5e7eb", borderRadius: "8px", padding: "24px", backgroundColor: "white" }}>
          {errors?.shop === LoginErrorType.MissingShop && (
            <div style={{ padding: "12px", backgroundColor: "#fef2f2", border: "1px solid #fecaca", borderRadius: "6px", marginBottom: "16px" }}>
              <p style={{ color: "#991b1b", fontSize: "14px" }}>Please provide a shop domain to log in</p>
            </div>
          )}
          {errors?.shop === LoginErrorType.InvalidShop && (
            <div style={{ padding: "12px", backgroundColor: "#fef2f2", border: "1px solid #fecaca", borderRadius: "6px", marginBottom: "16px" }}>
              <p style={{ color: "#991b1b", fontSize: "14px" }}>Please provide a valid shop domain</p>
            </div>
          )}
          <Form method="post" action="/auth/login">
            <label htmlFor="shop" style={{ display: "block", fontSize: "14px", fontWeight: "500", marginBottom: "8px" }}>
              Shop domain
            </label>
            <input
              type="text"
              name="shop"
              id="shop"
              placeholder="example.myshopify.com"
              style={{
                width: "100%",
                padding: "10px 12px",
                border: "1px solid #d1d5db",
                borderRadius: "6px",
                fontSize: "14px",
                marginBottom: "16px"
              }}
              autoComplete="on"
            />
            <button
              type="submit"
              style={{
                width: "100%",
                padding: "10px 16px",
                backgroundColor: "#2563eb",
                color: "white",
                border: "none",
                borderRadius: "6px",
                fontSize: "14px",
                fontWeight: "500",
                cursor: "pointer"
              }}
            >
              Log in
            </button>
          </Form>
        </div>
      </div>
    </div>
  );
}
