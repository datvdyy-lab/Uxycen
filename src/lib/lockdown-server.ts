import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  LOCKDOWN_COOKIE,
  LOCKDOWN_MS,
  isLockdownActive,
  newerLockdown,
  parseLockdownCookie,
  type LockdownRecord,
} from "@/lib/lockdown";

type Memory = { record: LockdownRecord | null; explicit: boolean };

const memory = globalThis as typeof globalThis & { __uxycenLockdown?: Memory };

function slot(): Memory {
  if (!memory.__uxycenLockdown) memory.__uxycenLockdown = { record: null, explicit: false };
  return memory.__uxycenLockdown;
}

function client(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function missingTable(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    /relation|schema cache|does not exist|could not find/i.test(error.message ?? "")
  );
}

async function readRemote(): Promise<LockdownRecord | null | undefined> {
  const supabase = client();
  if (!supabase) return undefined;
  const { data, error } = await supabase.from("site_lockdown").select("ends_at, updated_at").eq("id", "site").maybeSingle();
  if (error) {
    if (missingTable(error)) return undefined;
    return undefined;
  }
  if (!data) return null;
  return {
    endsAt: typeof data.ends_at === "string" ? data.ends_at : null,
    updatedAt: typeof data.updated_at === "string" ? data.updated_at : new Date(0).toISOString(),
  };
}

async function writeRemote(record: LockdownRecord) {
  const supabase = client();
  if (!supabase) return false;
  const { error } = await supabase.from("site_lockdown").upsert({
    id: "site",
    ends_at: record.endsAt,
    updated_at: record.updatedAt,
  });
  return !error;
}

export function lockdownCookie(record: LockdownRecord | null) {
  if (!record || !isLockdownActive(record)) {
    return `${LOCKDOWN_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
  }
  const maxAge = Math.max(1, Math.ceil((Date.parse(record.endsAt ?? "") - Date.now()) / 1000));
  return `${LOCKDOWN_COOKIE}=${encodeURIComponent(JSON.stringify(record))}; Path=/; Max-Age=${maxAge}; SameSite=Lax`;
}

export async function readLockdownState(cookieValue: string | null): Promise<{
  record: LockdownRecord | null;
  active: boolean;
  authoritative: boolean;
}> {
  const current = slot();
  const remote = await readRemote();
  const cookie = parseLockdownCookie(cookieValue ? decodeCookie(cookieValue) : null);
  const shared = newerLockdown(remote === undefined ? null : remote, current.explicit ? current.record : null);
  const record = newerLockdown(shared, cookie);
  const authoritative = remote !== undefined || current.explicit || cookie !== null;
  return { record, active: isLockdownActive(record), authoritative };
}

function decodeCookie(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export async function writeLockdown(endsAt: string | null) {
  const record: LockdownRecord = { endsAt, updatedAt: new Date().toISOString() };
  const current = slot();
  current.record = record;
  current.explicit = true;
  const persisted = await writeRemote(record);
  return { record, persisted: persisted ? ("supabase" as const) : ("local" as const) };
}

export function lockdownEndsFromNow(now = Date.now()) {
  return new Date(now + LOCKDOWN_MS).toISOString();
}

export function lockdownAllows(pathname: string) {
  if (pathname === "/") return true;
  if (pathname === "/developer") return true;
  if (pathname === "/api/lockdown" || pathname === "/api/feedback" || pathname === "/api/waitlist") return true;
  return false;
}
