import { defineConfig } from "drizzle-kit";

// `npm run db:generate` compares lib/schema.ts with the last migration and writes the next one.
export default defineConfig({ dialect: "postgresql", schema: "./lib/schema.ts", out: "./db/migrations" });
