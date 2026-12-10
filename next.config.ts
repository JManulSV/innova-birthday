import type { NextConfig } from "next";

// Validates the environment at startup, so `next dev` and `next build` fail
// early with the names of missing variables.
import "./src/lib/env";

const nextConfig: NextConfig = {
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
