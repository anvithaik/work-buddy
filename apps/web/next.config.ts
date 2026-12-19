import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// next-intl plugin: tells Next.js where our translation setup lives.
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // cacheComponents is OFF on purpose: login happens in the browser (Firebase),
  // and every page reads the language cookie, so server-side caching adds
  // complexity without real benefit for this app.

  // Development only: Next.js 16 blocks dev requests from any address other than
  // localhost. This lets a phone on the same WiFi open the site by the laptop's
  // WiFi IP — any home-network address, so a WiFi change needs no edit here.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],

  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    // Profile/portfolio photos (Cloudinary, Phase 3) and Google profile pictures.
    remotePatterns: [
      { protocol: "https", hostname: "res.cloudinary.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
  },
};

export default withNextIntl(nextConfig);
