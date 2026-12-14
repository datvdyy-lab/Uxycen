export const FREE_DAILY_LIMIT = 15;
export const GUEST_DAILY_LIMIT = 5;

export const QUOTA_NOTE =
  "Daily cloud AI quota is used up, so this reply came from the on-device negotiation engine. The daily cloud AI quota resets at 00:00 UTC.";

export type AiUsage = {
  used: number;
  limit: number;
  remaining: number;
  limited: boolean;
};

export function utcDateKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

export function usageFrom(used: number, limit: number): AiUsage {
  const safeUsed = Math.max(0, Math.floor(used));
  const safeLimit = Math.max(1, Math.floor(limit));
  const remaining = Math.max(0, safeLimit - safeUsed);
  return {
    used: safeUsed,
    limit: safeLimit,
    remaining,
    limited: safeUsed >= safeLimit,
  };
}
