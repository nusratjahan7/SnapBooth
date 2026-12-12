/**
 * Stable identity for this browser tab.
 *
 * `sessionStorage` (not `localStorage`) means one seat per tab: a reconnect or
 * refresh keeps the same id, while opening a second tab creates a genuinely
 * separate guest instead of stealing the first tab's seat.
 */
const STORAGE_KEY = "snapbooth:client-id";

function defaultStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `c-${crypto.randomUUID()}`;
  }
  return `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getClientId(
  storage: Storage | null = defaultStorage(),
): string {
  if (!storage) return createId();
  try {
    const existing = storage.getItem(STORAGE_KEY);
    if (existing && existing.length >= 8) return existing;
    const next = createId();
    storage.setItem(STORAGE_KEY, next);
    return next;
  } catch {
    // Private-mode storage can throw; an in-memory id still works for this tab.
    return createId();
  }
}
