import type { NextRequest } from "next/server";

const WINDOW_MS = 300 * 1000; // 300 seconds
const MAX_REQUESTS = 15;

interface RateEntry {
  timestamps: number[];
}

const ipStore = new Map<string, RateEntry>();

export function getClientIp(req: NextRequest): string {
  const forwardedFor = req.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }
  return req.headers.get("x-real-ip")?.trim() || "local";
}

/**
 * Checks whether the client IP is within the 15 requests / 300 seconds limit.
 * Returns { allowed: true } or { allowed: false, retryAfterSeconds }.
 */
export function checkRateLimit(req: NextRequest): {
  allowed: boolean;
  retryAfterSeconds?: number;
} {
  const ip = getClientIp(req);
  const now = Date.now();
  const windowStart = now - WINDOW_MS;

  const entry = ipStore.get(ip) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((ts) => ts > windowStart);

  if (entry.timestamps.length >= MAX_REQUESTS) {
    const oldest = entry.timestamps[0];
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + WINDOW_MS - now) / 1000)
    );
    ipStore.set(ip, entry);
    return { allowed: false, retryAfterSeconds };
  }

  entry.timestamps.push(now);
  ipStore.set(ip, entry);

  // Periodically prune stale IPs if map grows
  if (ipStore.size > 1000) {
    for (const [key, val] of ipStore.entries()) {
      if (val.timestamps.every((ts) => ts <= windowStart)) {
        ipStore.delete(key);
      }
    }
  }

  return { allowed: true };
}

/**
 * Redacts any Gemini API key value from error strings before logging or returning.
 */
export function redactApiKey(message: string): string {
  const key = process.env.GEMINI_API_KEY;
  let safe = message;
  if (key && key.length > 4) {
    safe = safe.split(key).join("[REDACTED]");
  }
  return safe.replace(/AIza[0-9A-Za-z_-]{20,}/g, "[REDACTED]");
}
