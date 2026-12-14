import { DEVELOPER_SESSION_KEY, DEVELOPER_TTL_MS } from "@/lib/developer-phrase";

export function clearDeveloperModeIfReloaded() {
  if (typeof window === "undefined") return;
  const entry = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  if (entry?.type === "reload") sessionStorage.removeItem(DEVELOPER_SESSION_KEY);
}

export function readDeveloperExpiry(now = Date.now()) {
  if (typeof window === "undefined") return null;
  const until = Number(sessionStorage.getItem(DEVELOPER_SESSION_KEY));
  if (!Number.isFinite(until) || until <= now) return null;
  return until;
}

export function clearExpiredDeveloperMode(now = Date.now()) {
  if (readDeveloperExpiry(now) === null) sessionStorage.removeItem(DEVELOPER_SESSION_KEY);
}

export function isDeveloperMode(now = Date.now()) {
  return readDeveloperExpiry(now) !== null;
}

export function activateDeveloperMode(now = Date.now()) {
  const until = now + DEVELOPER_TTL_MS;
  sessionStorage.setItem(DEVELOPER_SESSION_KEY, String(until));
  window.dispatchEvent(new Event("uxycen-developer"));
  return until;
}
