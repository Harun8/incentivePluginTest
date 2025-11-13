import { vitePlugin as remix } from "@remix-run/dev";
import { defineConfig, loadEnv } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  // Shopify CLI sets PORT as a process env var, so prioritize process.env.PORT
  const port = Number(process.env.PORT || env.PORT || 3000);
  const host = new URL(process.env.SHOPIFY_APP_URL || env.SHOPIFY_APP_URL || "http://localhost").hostname;
  let hmrConfig;

  if (host === "localhost") {
    hmrConfig = {
      protocol: "ws",
      host: "localhost",
      port: 64999,
      clientPort: 64999,
    };
  } else {
    // For Cloudflare/ngrok tunnels, use simpler HMR config
    hmrConfig = {
      protocol: "wss",
      host: host,
      port: port,
      clientPort: 443,
    };
  }

  return {
    server: {
      port: port,
      hmr: hmrConfig,
      fs: {
        allow: ["app", "node_modules"],
      },
      allowedHosts: [
        ".trycloudflare.com",
        ".ngrok.io",
        ".myshopify.com",
      ],
    },
    plugins: [
      remix({
        ignoredRouteFiles: ["**/.*"],
      }),
      tsconfigPaths(),
    ],
    build: {
      assetsInlineLimit: 0,
    },
  };
});
