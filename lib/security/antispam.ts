import "server-only";
import { headers } from "next/headers";

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

function pruneExpired(now: number) {
  if (buckets.size < 250) return;
  for (const [k, b] of buckets.entries()) {
    if (now >= b.resetAt) buckets.delete(k);
  }
}

export async function getClientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "unknown";
  }
  return h.get("x-real-ip")?.trim() || "unknown";
}

/**
 * Límite de frecuencia en servidor para frenar bots y envíos masivos.
 */
export function checkRateLimit(params: {
  key: string;
  maxAttempts: number;
  windowMs: number;
}): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  pruneExpired(now);

  const existing = buckets.get(params.key);
  if (!existing || now >= existing.resetAt) {
    buckets.set(params.key, { count: 1, resetAt: now + params.windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (existing.count >= params.maxAttempts) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

/**
 * Limpia el contador tras un inicio de sesión exitoso para no penalizar usuarios legítimos.
 */
export function resetRateLimit(key: string) {
  buckets.delete(key);
}

/**
 * Valida señales antispam silenciosas (honeypot + tiempo mínimo humano).
 */
export function verifyHumanFormSubmission(params: {
  honeypot: FormDataEntryValue | null;
  loadedAtRaw: FormDataEntryValue | null;
  minElapsedMs?: number;
}): { ok: boolean; reason?: string } {
  const trap = typeof params.honeypot === "string" ? params.honeypot.trim() : "";
  if (trap.length > 0) {
    return { ok: false, reason: "honeypot" };
  }

  const loadedAt = Number(params.loadedAtRaw ?? 0);
  const minElapsed = params.minElapsedMs ?? 2500;
  if (Number.isFinite(loadedAt) && loadedAt > 0) {
    const elapsed = Date.now() - loadedAt;
    if (elapsed >= 0 && elapsed < minElapsed) {
      return { ok: false, reason: "too_fast" };
    }
  }

  return { ok: true };
}
