import type { AuthSession } from "@/lib/domain/auth";
import { readJsonStorage, removeJsonStorage, writeJsonStorage } from "./json-storage";
import { storageKeys } from "./storage-keys";
import { isStoredAuthSession } from "./session-validation";

export async function readSecureSession(): Promise<AuthSession | null> {
  const session = await readJsonStorage<unknown>(storageKeys.customerSession, "secure");
  return isStoredAuthSession(session) ? session : null;
}

export function writeSecureSession(session: AuthSession) {
  return writeJsonStorage(storageKeys.customerSession, session, "secure");
}

export function clearSecureSession() {
  return removeJsonStorage(storageKeys.customerSession, "secure");
}
