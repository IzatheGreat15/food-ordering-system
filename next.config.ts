import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets you open the dev site from 127.0.0.1 or from a phone on the same
  // Wi-Fi (e.g. http://192.168.1.20:3000). Without this the page JavaScript is
  // blocked in dev and pages stay stuck on their loading skeleton.
  allowedDevOrigins: ["127.0.0.1", "192.168.*.*", "10.*.*.*"],
  cacheComponents: true,
  partialPrefetching: true,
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
