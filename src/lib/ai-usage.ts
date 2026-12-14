import { requestHasDeveloperAccess } from "@/lib/developer-phrase";
import { GUEST_DAILY_LIMIT, FREE_DAILY_LIMIT, usageFrom, utcDateKey, type AiUsage } from "@/lib/ai-quota";
import { parseCookieHeader, supabaseFromRequest } from "@/lib/supabase/request";

const COOKIE = "uxycen_ai_used";

export type UsageResult = {
  usage: AiUsage;
  setCookie?: string;
};

function cookieValue(header: string, today: string) {
  const raw = parseCookieHeader(header)[COOKIE];
  if (!raw) return 0;
  const [date, count] = raw.split(":");
  if (date !== today) return 0;
  const value = Number(count);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

function writeCookie(today: string, used: number) {
  return `${COOKIE}=${today}:${used}; Path=/; Max-Age=172800; SameSite=Lax; HttpOnly`;
}

function missingTable(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    /relation|schema cache|does not exist|could not find/i.test(error.message ?? "")
  );
}

function settleCount(used: number, limit: number, consume: boolean): UsageResult {
  if (!consume || used >= limit) return { usage: { ...usageFrom(used, limit), limited: used >= limit } };
  const next = used + 1;
  return {
    usage: { ...usageFrom(next, limit), limited: false },
    setCookie: writeCookie(utcDateKey(), next),
  };
}

function fromCookie(request: Request, limit: number, consume: boolean): UsageResult {
  const today = utcDateKey();
  const used = cookieValue(request.headers.get("cookie") ?? "", today);
  const result = settleCount(used, limit, consume);
  if (!result.setCookie) return result;
  return { ...result, setCookie: writeCookie(today, result.usage.used) };
}

export async function readAiUsage(request: Request): Promise<UsageResult> {
  return settleUsage(request, false);
}

export async function consumeAiUsage(request: Request): Promise<UsageResult> {
  if (requestHasDeveloperAccess(request)) {
    const current = await settleUsage(request, false);
    return {
      usage: {
        ...current.usage,
        limited: false,
        remaining: Math.max(current.usage.remaining, 1),
      },
    };
  }
  return settleUsage(request, true);
}

async function settleUsage(request: Request, consume: boolean): Promise<UsageResult> {
  const supabase = supabaseFromRequest(request);
  if (!supabase) return fromCookie(request, GUEST_DAILY_LIMIT, consume);
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return fromCookie(request, GUEST_DAILY_LIMIT, consume);
    const today = utcDateKey();
    const existing = await supabase
      .from("ai_usage_daily")
      .select("count")
      .eq("user_id", data.user.id)
      .eq("usage_date", today)
      .maybeSingle();
    if (existing.error) {
      if (missingTable(existing.error)) return fromCookie(request, FREE_DAILY_LIMIT, consume);
      return fromCookie(request, FREE_DAILY_LIMIT, consume);
    }
    const used = Number(existing.data?.count ?? 0);
    const current = Number.isFinite(used) ? used : 0;
    if (!consume || current >= FREE_DAILY_LIMIT) {
      return { usage: { ...usageFrom(current, FREE_DAILY_LIMIT), limited: consume && current >= FREE_DAILY_LIMIT } };
    }
    const next = current + 1;
    const saved = await supabase.from("ai_usage_daily").upsert({
      user_id: data.user.id,
      usage_date: today,
      count: next,
    });
    if (saved.error) return fromCookie(request, FREE_DAILY_LIMIT, consume);
    return { usage: { ...usageFrom(next, FREE_DAILY_LIMIT), limited: false } };
  } catch {
    return fromCookie(request, GUEST_DAILY_LIMIT, consume);
  }
}

export function jsonWithUsage(body: unknown, setCookie?: string, status = 200) {
  const response = Response.json(body, { status });
  if (setCookie) response.headers.set("Set-Cookie", setCookie);
  return response;
}
