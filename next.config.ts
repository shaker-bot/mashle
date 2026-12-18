import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The clue packs are read from disk at runtime; make sure Vercel ships them with the API functions.
  outputFileTracingIncludes: { "/api/**/*": ["./data/krillion.json", "./data/chainle.json"] },
};

export default nextConfig;
