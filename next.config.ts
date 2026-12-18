import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The clue packs are read from disk at runtime; make sure Vercel ships them with the API functions.
  outputFileTracingIncludes: { "/api/**/*": ["./data/krillion.txt", "./data/chainle.json", "./db/schema.sql"] },
};

export default nextConfig;
