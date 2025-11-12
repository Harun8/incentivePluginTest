import { vitePlugin as remix } from "@remix-run/dev";
import { defineConfig, loadEnv } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const host = new URL(env.SHOPIFY_APP_URL || "http://localhost").hostname;
  let hmrConfig;

  if (host === "localhost") {
    hmrConfig = {
      protocol: "ws",
      host: "localhost",
      port: 64999,
      clientPort: 64999,
    };
  } else {
    hmrConfig = {
      protocol: "wss",
      host: host,
      port: parseInt(env.FRONTEND_PORT) || 8002,
      clientPort: 443,
    };
  }

  return {
    server: {
      port: Number(env.PORT || 3000),
      hmr: hmrConfig,
      fs: {
        allow: ["app", "node_modules"],
      },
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
