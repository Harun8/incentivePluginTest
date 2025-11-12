import { redirect } from "@remix-run/node";
import { login } from "../../shopify.server";

export const loader = async ({ request }) => {
  const { searchParams } = new URL(request.url);

  if (searchParams.has("shop")) {
    throw redirect(`/auth/login?${searchParams.toString()}`);
  }

  return login(request);
};

export default function Index() {
  return null;
}
