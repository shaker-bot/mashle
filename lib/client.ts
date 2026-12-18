"use client";

export interface StoredSession {
  token: string;
  playerId: string;
}

const key = (code: string) => `mashle:session:${code.toUpperCase()}`;

export function loadSession(code: string): StoredSession | null {
  try {
    const raw = localStorage.getItem(key(code));
    return raw ? (JSON.parse(raw) as StoredSession) : null;
  } catch {
    return null;
  }
}

export function saveSession(code: string, s: StoredSession) {
  localStorage.setItem(key(code), JSON.stringify(s));
}

export function clearSession(code: string) {
  localStorage.removeItem(key(code));
}

export function rememberedName(): string {
  try {
    return localStorage.getItem("mashle:name") ?? "";
  } catch {
    return "";
  }
}

export function rememberName(name: string) {
  localStorage.setItem("mashle:name", name);
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function api<T = unknown>(path: string, opts: { method?: string; body?: unknown; token?: string } = {}): Promise<T> {
  const res = await fetch(path, {
    method: opts.method ?? (opts.body === undefined ? "GET" : "POST"),
    headers: {
      ...(opts.body !== undefined ? { "content-type": "application/json" } : {}),
      ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}),
    },
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, (data as { error?: string }).error ?? "Something went wrong.");
  return data as T;
}
