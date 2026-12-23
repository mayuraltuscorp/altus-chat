import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@platform/auth", "@platform/realtime", "@platform/types", "@platform/ui", "@platform/validation"],
  experimental: {
    optimizePackageImports: ["@platform/ui", "lucide-react"],
    // Lets the client Router Cache reuse an already-rendered dynamic route
    // (everything under the dashboard layout, since it reads cookies) for
    // this many seconds instead of re-running the server component tree on
    // every single sidebar click — this is what made navigation feel slow.
    staleTimes: {
      dynamic: 30,
    },
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "*.supabase.co" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
  },
};

export default nextConfig;
