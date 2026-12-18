import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The schema is read from disk at runtime. The clue packs aren't: the build copies them into the database.
  outputFileTracingIncludes: { "/api/**/*": ["./db/schema.sql"] },
  outputFileTracingExcludes: { "/api/**/*": ["./data/**/*"] },
};

export default nextConfig;
