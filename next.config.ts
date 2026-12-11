import type { NextConfig } from "next";

// Importing env validates the environment at startup, so `next dev` and
// `next build` fail early with the names of missing variables.
import { parseDevOrigins } from "./src/lib/dev-origins";
import { env } from "./src/lib/env";

const nextConfig: NextConfig = {
  // Dev only: lets the dev server serve its client runtime and HMR to the hosts
  // listed in DEV_ORIGIN (.env.local). Without it, pages render but client
  // components (menus, forms, toasts) do not work from another address.
  allowedDevOrigins: parseDevOrigins(env.DEV_ORIGIN),
  // Stop `next dev` / `next build` from writing AGENTS.md into the repo.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
