import { describe, expect, it } from "vitest";
import { DrizzleQueryError } from "drizzle-orm/errors";
import { setupHint } from "@/lib/errors";

describe("setupHint", () => {
  it("explains common deploy mistakes without echoing secrets", () => {
    expect(setupHint(new Error("DATABASE_URL is not set"))).toMatch(/isn't set/);
    expect(setupHint(Object.assign(new Error("password authentication failed"), { code: "28P01" }))).toMatch(/password/);
    expect(setupHint(Object.assign(new Error("getaddrinfo ENOTFOUND db.x"), { code: "ENOTFOUND" }))).toMatch(/can't be found/);
    expect(setupHint(Object.assign(new Error("connect ENETUNREACH"), { code: "ENETUNREACH" }))).toMatch(/Transaction pooler/);
    expect(setupHint(Object.assign(new Error("Tenant or user not found"), { code: "XX000" }))).toMatch(/pooler/);
    const wrapped = new DrizzleQueryError("select 1", [], Object.assign(new Error("password authentication failed"), { code: "28P01" }));
    expect(setupHint(wrapped)).toMatch(/password/);
    expect(setupHint(Object.assign(new Error("relation \"rooms\" does not exist"), { code: "42P01" }))).toMatch(/db:migrate/);
    expect(setupHint(new Error("boom"))).toBeNull();
  });
});
