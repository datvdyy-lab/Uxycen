import { isDeveloperPhrase } from "@/lib/developer-phrase";

export type WaitlistEntry = {
  id: string;
  email: string;
  stage: string;
  goal: string;
  createdAt: string;
};

const KEY = "uxycen_waitlist";

function isEntry(value: unknown): value is WaitlistEntry {
  if (!value || typeof value !== "object") return false;
  const record = value as WaitlistEntry;
  return (
    typeof record.id === "string" &&
    typeof record.email === "string" &&
    typeof record.stage === "string" &&
    typeof record.goal === "string" &&
    typeof record.createdAt === "string"
  );
}

function isStoredPhrase(entry: WaitlistEntry) {
  return isDeveloperPhrase(entry.email) || isDeveloperPhrase(entry.stage) || isDeveloperPhrase(entry.goal);
}

export function readLocalWaitlist(): WaitlistEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isEntry).filter((item) => item.email.trim() && !isStoredPhrase(item)).slice(0, 200);
  } catch {
    return [];
  }
}

export function saveLocalWaitlist(entry: WaitlistEntry) {
  if (!entry.email.trim() || isStoredPhrase(entry)) return readLocalWaitlist();
  const next = [entry, ...readLocalWaitlist().filter((item) => item.id !== entry.id && item.email !== entry.email)].slice(0, 200);
  localStorage.setItem(KEY, JSON.stringify(next));
  return next;
}

export function mergeWaitlist(remote: WaitlistEntry[], local: WaitlistEntry[]) {
  const map = new Map<string, WaitlistEntry>();
  for (const item of [...remote, ...local]) {
    if (!item.email.trim() || isStoredPhrase(item)) continue;
    map.set(item.email.toLowerCase(), item);
  }
  return [...map.values()].sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt));
}
