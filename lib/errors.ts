import { DrizzleQueryError } from "drizzle-orm/errors";

export class AppError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Drizzle wraps a database error in one of its own, whose message includes the query's values. This is the original. */
export function originalError(err: unknown): unknown {
  return err instanceof DrizzleQueryError && err.cause ? err.cause : err;
}

/**
 * Turns a setup problem (missing variable, unreachable or misconfigured database) into a plain hint, so whoever
 * deployed the site can see what to fix. The hints never include the connection string or other secrets.
 */
export function setupHint(error: unknown): string | null {
  const err = originalError(error);
  const e = err as { code?: string; message?: string };
  const msg = e?.message ?? "";
  if (msg.includes("DATABASE_URL is not set")) return "DATABASE_URL isn't set on the server. Add it and redeploy.";
  if (msg.includes("SESSION_SECRET")) return "SESSION_SECRET isn't set (it needs 16+ characters). Add it and redeploy.";
  if (err instanceof TypeError && /url/i.test(msg))
    return "DATABASE_URL isn't a valid connection string. If the password has symbols, reset it to letters and numbers.";
  switch (e?.code) {
    case "28P01":
      return "The database rejected the password in DATABASE_URL.";
    case "42P01":
    case "42703":
      return "The database's tables are missing or out of date. Run npm run db:migrate against this database.";
    case "3D000":
      return "The database named in DATABASE_URL doesn't exist.";
    case "XX000":
      if (/tenant|user not found/i.test(msg))
        return "The database pooler doesn't recognise the user in DATABASE_URL. Copy the Transaction pooler string again.";
      break;
    case "ENOTFOUND":
    case "EAI_AGAIN":
      return "The database host in DATABASE_URL can't be found. Check for typos or symbols in the password.";
    case "ENETUNREACH":
    case "EHOSTUNREACH":
      return "The database host isn't reachable from this server. On Supabase, use the Transaction pooler string, not Direct connection.";
    case "ECONNREFUSED":
    case "ETIMEDOUT":
    case "CONNECT_TIMEOUT":
      return "Couldn't connect to the database in time. Check the host and port in DATABASE_URL (Supabase's pooler uses 6543).";
    case "ENOENT":
      return "A game data file is missing from the deployment.";
  }
  return null;
}

export function errorResponse(err: unknown): Response {
  if (err instanceof AppError) return Response.json({ error: err.message }, { status: err.status });
  console.error(originalError(err));
  const hint = setupHint(err);
  return Response.json({ error: hint ? `Server setup problem: ${hint}` : "Something went wrong. Try again." }, { status: 500 });
}
