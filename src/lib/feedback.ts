import { isDeveloperPhrase } from "@/lib/developer-phrase";

export type FeedbackEntry = {
  id: string;
  message: string;
  createdAt: string;
};

const KEY = "uxycen_feedback";

function isEntry(value: unknown): value is FeedbackEntry {
  if (!value || typeof value !== "object") return false;
  const record = value as FeedbackEntry;
  return typeof record.id === "string" && typeof record.message === "string" && typeof record.createdAt === "string";
}

export function readLocalFeedback(): FeedbackEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isEntry).filter((item) => !isDeveloperPhrase(item.message)).slice(0, 100);
  } catch {
    return [];
  }
}

export function saveLocalFeedback(entry: FeedbackEntry) {
  const next = [entry, ...readLocalFeedback().filter((item) => item.id !== entry.id)].slice(0, 100);
  localStorage.setItem(KEY, JSON.stringify(next));
  return next;
}

export function mergeFeedback(remote: FeedbackEntry[], local: FeedbackEntry[]) {
  const map = new Map<string, FeedbackEntry>();
  for (const item of [...remote, ...local]) {
    if (!item.message.trim() || isDeveloperPhrase(item.message)) continue;
    map.set(item.id, item);
  }
  return [...map.values()].sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt));
}
