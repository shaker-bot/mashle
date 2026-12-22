import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The server never reads these: the build copies the clue packs into the database.
  outputFileTracingExcludes: { "/api/**/*": ["./data/**/*"] },
};

export default nextConfig;
