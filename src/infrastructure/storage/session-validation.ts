import type { AuthSession } from "../../domain/auth";

/** Stored JSON is untrusted, including data written by an older app version. */
export function isStoredAuthSession(value: unknown): value is AuthSession {
  if (!value || typeof value !== "object") return false;
  const session = value as Record<string, unknown>;
  if (!session.customer || typeof session.customer !== "object") return false;
  const customer = session.customer as Record<string, unknown>;
  if (!["id", "name", "phone", "city"].every((key) => typeof customer[key] === "string")) return false;
  if (!customer.id || typeof customer.portalEnabled !== "boolean") return false;
  if (!["email", "avatarUrl", "branchId"].every((key) => customer[key] === undefined || typeof customer[key] === "string")) return false;
  if (customer.verified !== undefined && typeof customer.verified !== "boolean") return false;
  return ["token", "csrfToken", "refreshToken", "expiresAt"].every((key) => session[key] === undefined || typeof session[key] === "string");
}

export function canRestoreOffline(session: AuthSession, errorCode: string, now = Date.now()): boolean {
  return (errorCode === "NETWORK_UNAVAILABLE" || errorCode === "TIMEOUT")
    && !!session.token && !!session.expiresAt && Date.parse(session.expiresAt) > now
    && session.customer.portalEnabled === true && session.customer.verified !== false;
}
