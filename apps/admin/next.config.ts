import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@platform/auth", "@platform/ui"],
};

export default nextConfig;
