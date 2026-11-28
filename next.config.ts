import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Ensure server-only binary/PDF packages are treated as external on the server
  serverExternalPackages: ["postgres", "unpdf"],
  // Optimize barrel exports to prevent traversing entire package trees
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "@reduxjs/toolkit",
      "motion",
      "cmdk",
    ],
  },
  eslint: {
    // Prevent ESLint warnings or errors from blocking production deployment builds
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
