import { createClient } from "@supabase/supabase-js";
import { monthlyAmount, normalizeCareerProfile } from "@/lib/career-profile";
import { collectListings, curatedListings, type ScoreInput } from "@/lib/jobs";
import { buildNotification } from "@/lib/suggestions";
import type { CareerProfile, WorkMode } from "@/lib/types";

type EnvBag = {
  NEXT_PUBLIC_SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
};

function readEnv(env: unknown): EnvBag {
  const record = env && typeof env === "object" ? (env as Record<string, unknown>) : {};
  const url = typeof record.NEXT_PUBLIC_SUPABASE_URL === "string" ? record.NEXT_PUBLIC_SUPABASE_URL : process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = typeof record.SUPABASE_SERVICE_ROLE_KEY === "string" ? record.SUPABASE_SERVICE_ROLE_KEY : process.env.SUPABASE_SERVICE_ROLE_KEY;
  return { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key };
}

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function num(value: unknown) {
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : 0;
}

function profileFrom(row: Record<string, unknown>): CareerProfile {
  return normalizeCareerProfile({
    employmentStatus: row.employment_status,
    currentJobTitle: text(row.current_job_title),
    currentSalary: num(row.current_salary),
    currentSalaryPeriod: row.current_salary_period,
    targetSalary: num(row.target_salary),
    targetSalaryPeriod: row.target_salary_period,
    roleKeywords: text(row.role_keywords),
    workMode: row.work_mode as WorkMode,
  });
}

function scoreFrom(profile: CareerProfile, memories: string[]): ScoreInput {
  return {
    keywords: profile.roleKeywords,
    currentTitle: profile.currentJobTitle,
    memories,
    currentMonthly: monthlyAmount(profile.currentSalary, profile.currentSalaryPeriod),
    targetMonthly: monthlyAmount(profile.targetSalary, profile.targetSalaryPeriod),
    workMode: profile.workMode,
  };
}

export async function runNeptuneSweep(env: unknown) {
  const config = readEnv(env);
  if (!config.NEXT_PUBLIC_SUPABASE_URL || !config.SUPABASE_SERVICE_ROLE_KEY) {
    return { ok: false as const, reason: "no-service-role", inserted: 0 };
  }
  const supabase = createClient(config.NEXT_PUBLIC_SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const since = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString();
  const profiles = await supabase
    .from("profiles")
    .select(
      "id, employment_status, current_job_title, current_salary, current_salary_period, target_salary, target_salary_period, role_keywords, work_mode, updated_at",
    )
    .gte("updated_at", since)
    .limit(40);
  if (profiles.error || !profiles.data?.length) {
    return { ok: !profiles.error, reason: profiles.error ? "profiles" : "none", inserted: 0 };
  }

  let listings = curatedListings();
  try {
    const live = await collectListings("software engineer");
    if (live.listings.length) listings = live.listings;
  } catch {
    listings = curatedListings();
  }

  let inserted = 0;
  for (const row of profiles.data) {
    const userId = text(row.id);
    if (!userId) continue;
    const [memories, notes, planner] = await Promise.all([
      supabase.from("memory_cards").select("rule, active").eq("user_id", userId).limit(12),
      supabase
        .from("neptune_notifications")
        .select("type, is_read, created_at, action_payload")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(30),
      supabase.from("planner_state").select("timeline").eq("user_id", userId).maybeSingle(),
    ]);
    const rules = (memories.data ?? [])
      .filter((card) => card.active !== false)
      .map((card) => text(card.rule))
      .filter(Boolean);
    const existing = notes.data ?? [];
    const recentUnread = existing.some((note) => {
      if (note.is_read) return false;
      const created = new Date(text(note.created_at)).getTime();
      return Number.isFinite(created) && Date.now() - created < 3 * 60 * 60 * 1000;
    });
    if (recentUnread) continue;
    const knownUrls = existing
      .map((note) => {
        const payload = note.action_payload && typeof note.action_payload === "object" ? (note.action_payload as { key?: string; url?: string }) : {};
        return payload.key || payload.url || "";
      })
      .filter(Boolean);
    const timeline = Array.isArray(planner.data?.timeline) ? planner.data.timeline : [];
    const nextTask = timeline.find((item) => item && typeof item === "object" && !(item as { done?: boolean }).done) as
      | { title?: string }
      | undefined;
    const profile = profileFrom(row as Record<string, unknown>);
    const notification = buildNotification({
      score: scoreFrom(profile, rules),
      listings,
      existingCount: existing.length,
      knownUrls,
      nextTask: text(nextTask?.title),
    });
    const saved = await supabase.from("neptune_notifications").insert({
      id: notification.id,
      user_id: userId,
      type: notification.type,
      title: notification.title,
      body: notification.body,
      action_payload: notification.actionPayload,
      is_read: false,
      created_at: notification.createdAt,
    });
    if (!saved.error) inserted += 1;
  }
  return { ok: true as const, inserted };
}
