import { defaultCareerProfile, normalizeCareerProfile } from "@/lib/career-profile";
import { normalizeMemoryProfile } from "@/lib/memory-profile";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { completePersona } from "@/lib/profile";
import type { AppState, CareerItem, Expense, MemoryCard, NeptuneNotification, Persona, ThemeMode } from "@/lib/types";

export type SessionProfile = {
  id: string;
  email: string;
  name: string;
  stage: string | null;
  city: string | null;
  theme: ThemeMode | null;
};

type RowError = { code?: string; message?: string } | null;

function unavailable(error: RowError) {
  if (!error) return false;
  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    /relation|schema cache|does not exist|could not find/i.test(error.message ?? "")
  );
}

export async function readSession(): Promise<SessionProfile | null> {
  const supabase = supabaseBrowser();
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.user) return null;
  const user = data.session.user;
  const fallback =
    (typeof user.user_metadata?.display_name === "string" && user.user_metadata.display_name) ||
    user.email?.split("@")[0] ||
    "Signed in";
  const profile = await supabase
    .from("profiles")
    .select("display_name, stage, city, theme")
    .eq("id", user.id)
    .maybeSingle();
  const theme = profile.data?.theme;
  return {
    id: user.id,
    email: user.email ?? "",
    name: profile.data?.display_name || fallback,
    stage: profile.data?.stage ?? null,
    city: profile.data?.city ?? null,
    theme: theme === "light" || theme === "dark" || theme === "system" ? theme : null,
  };
}

export async function syncTheme(mode: ThemeMode) {
  const supabase = supabaseBrowser();
  if (!supabase) return;
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user) return;
  await supabase.from("profiles").update({ theme: mode, updated_at: new Date().toISOString() }).eq("id", user.id);
}

function personaFromProfile(row: Record<string, unknown> | null | undefined): Persona {
  return completePersona(
    {
      displayName: stringField(row?.display_name),
      stage: stringField(row?.stage),
      city: stringField(row?.city),
      birthDate: stringField(row?.birth_date),
      career: stringField(row?.career),
      education: stringField(row?.education),
      nationality: stringField(row?.nationality),
      location: stringField(row?.location),
      surveySkipped: Boolean(row?.survey_skipped),
      survey: Array.isArray(row?.survey) ? row.survey : [],
    },
    {
      displayName: "Alex Chan",
      stage: "Fresh Grad",
      city: "Hong Kong",
      birthDate: "",
      career: "",
      jobStatus: "No Job",
      company: "",
      jobTitle: "",
      education: "",
      nationality: "",
      location: "Hong Kong",
      surveySkipped: false,
      survey: [],
    },
  );
}

function stringField(value: unknown) {
  return typeof value === "string" ? value : "";
}

export async function pullState(userId: string): Promise<AppState | null> {
  const supabase = supabaseBrowser();
  if (!supabase) return null;
  const [planner, career, transactions, memories, profile, careerCols, memoryProfile, notifications] = await Promise.all([
    supabase.from("planner_state").select("*").eq("user_id", userId).maybeSingle(),
    supabase.from("career_items").select("*").eq("user_id", userId),
    supabase.from("transactions").select("*").eq("user_id", userId),
    supabase.from("memory_cards").select("*").eq("user_id", userId),
    supabase
      .from("profiles")
      .select("display_name, stage, city, birth_date, career, education, nationality, location, survey, survey_skipped")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("employment_status, current_job_title, current_salary, current_salary_period, target_salary, target_salary_period, role_keywords, work_mode")
      .eq("id", userId)
      .maybeSingle(),
    supabase.from("user_memory_profile").select("*").eq("user_id", userId).maybeSingle(),
    supabase.from("neptune_notifications").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(40),
  ]);
  if (
    unavailable(planner.error) ||
    unavailable(career.error) ||
    unavailable(transactions.error) ||
    unavailable(memories.error)
  ) {
    return null;
  }
  if (planner.error || career.error || transactions.error || memories.error) return null;
  if (!planner.data) return null;

  const row = planner.data;
  const expenses: Expense[] = (transactions.data ?? []).map((item) => ({
    id: String(item.id),
    title: String(item.title),
    amount: Number(item.amount),
    category: item.category,
    nutrition: item.nutrition,
    dayKey: String(item.day_key),
    inPool: Boolean(item.in_pool),
    createdAt: String(item.created_at),
  }));
  const careerItems: CareerItem[] = (career.data ?? []).map((item) => ({
    id: String(item.id),
    company: String(item.company),
    role: String(item.role),
    stage: item.stage,
    location: String(item.location ?? ""),
    deadline: item.deadline ? String(item.deadline) : null,
    notes: String(item.notes ?? ""),
    tasks: Array.isArray(item.tasks) ? item.tasks : [],
  }));
  const memoryCards: MemoryCard[] = (memories.data ?? []).map((item) => ({
    id: String(item.id),
    category: item.category,
    rule: String(item.rule),
    source: String(item.source),
    active: Boolean(item.active),
    pinned: Boolean(item.pinned),
  }));

  const careerProfile = careerCols.error
    ? defaultCareerProfile()
    : normalizeCareerProfile({
        employmentStatus: careerCols.data?.employment_status,
        currentJobTitle: careerCols.data?.current_job_title ?? "",
        currentSalary: careerCols.data?.current_salary ?? 0,
        currentSalaryPeriod: careerCols.data?.current_salary_period,
        targetSalary: careerCols.data?.target_salary ?? 0,
        targetSalaryPeriod: careerCols.data?.target_salary_period,
        roleKeywords: careerCols.data?.role_keywords ?? "",
        workMode: careerCols.data?.work_mode,
      });
  const memory = memoryProfile.error || !memoryProfile.data
    ? normalizeMemoryProfile(null)
    : normalizeMemoryProfile({
        narrativeSummary: memoryProfile.data.narrative_summary,
        calibrationScore: memoryProfile.data.calibration_score,
        signalsCount: memoryProfile.data.signals_count,
      });
  const notes: NeptuneNotification[] = notifications.error
    ? []
    : (notifications.data ?? []).map((item) => notificationFrom(item));

  return {
    version: 1,
    persona: personaFromProfile(profile.data),
    monthlyIncome: Number(row.monthly_income),
    fixedCosts: Number(row.fixed_costs),
    savingsFloor: Number(row.savings_floor),
    cycleDaysRemaining: Number(row.cycle_days_remaining),
    tomorrowCapDelta: Number(row.tomorrow_cap_delta ?? 0),
    ...unpackDayMeta(row.day_meta),
    vibes: row.vibes,
    expenses,
    career: careerItems,
    careerProfile,
    memories: memoryCards,
    memoryProfile: memory,
    timeline: Array.isArray(row.timeline) ? row.timeline : [],
    negotiatedToday: Boolean(row.negotiated_today),
    jobMatches: [],
    jobMatchesDegraded: false,
    jobMatchesReady: false,
    notifications: notes,
  };
}

function notificationFrom(item: Record<string, unknown>): NeptuneNotification {
  const type = item.type === "job_match" || item.type === "question" || item.type === "reminder" ? item.type : "reminder";
  const payload = item.action_payload && typeof item.action_payload === "object" ? (item.action_payload as NeptuneNotification["actionPayload"]) : {};
  return {
    id: String(item.id),
    type,
    title: String(item.title ?? ""),
    body: String(item.body ?? ""),
    actionPayload: payload,
    isRead: Boolean(item.is_read),
    createdAt: String(item.created_at ?? new Date().toISOString()),
  };
}

export async function upsertNotification(userId: string, item: NeptuneNotification) {
  const supabase = supabaseBrowser();
  if (!supabase) return false;
  const saved = await supabase.from("neptune_notifications").upsert({
    id: item.id,
    user_id: userId,
    type: item.type,
    title: item.title,
    body: item.body,
    action_payload: item.actionPayload,
    is_read: item.isRead,
    created_at: item.createdAt,
  });
  return !saved.error;
}

const CAP_KEY = "__dailyCapOverride";

function packDayMeta(state: AppState) {
  const meta: AppState["dayMeta"] = { ...state.dayMeta };
  delete meta[CAP_KEY];
  if (typeof state.dailyCapOverride === "number") {
    meta[CAP_KEY] = { cap: state.dailyCapOverride, negotiated: true };
  }
  return meta;
}

function unpackDayMeta(raw: unknown) {
  const meta: AppState["dayMeta"] = raw && typeof raw === "object" ? { ...(raw as AppState["dayMeta"]) } : {};
  const packed = meta[CAP_KEY];
  delete meta[CAP_KEY];
  return {
    dayMeta: meta,
    dailyCapOverride: packed && typeof packed.cap === "number" ? packed.cap : null,
  };
}

export async function pushState(userId: string, state: AppState) {
  const supabase = supabaseBrowser();
  if (!supabase) return { ok: false as const };
  const now = new Date().toISOString();
  const planner = await supabase.from("planner_state").upsert({
    user_id: userId,
    monthly_income: state.monthlyIncome,
    fixed_costs: state.fixedCosts,
    savings_floor: state.savingsFloor,
    cycle_days_remaining: state.cycleDaysRemaining,
    tomorrow_cap_delta: state.tomorrowCapDelta,
    vibes: state.vibes,
    timeline: state.timeline,
    day_meta: packDayMeta(state),
    negotiated_today: state.negotiatedToday,
    updated_at: now,
  });
  if (planner.error) return { ok: false as const, missing: unavailable(planner.error) };

  const profileBase = {
    display_name: state.persona.displayName,
    stage: state.persona.stage,
    city: state.persona.city,
    birth_date: state.persona.birthDate || null,
    career: state.persona.career,
    education: state.persona.education,
    nationality: state.persona.nationality,
    location: state.persona.location,
    survey: state.persona.survey,
    survey_skipped: state.persona.surveySkipped,
    updated_at: now,
  };
  const profileUpdate = await supabase.from("profiles").update({
    ...profileBase,
    job_status: state.persona.jobStatus,
    company: state.persona.company,
    job_title: state.persona.jobTitle,
    employment_status: state.careerProfile.employmentStatus,
    current_job_title: state.careerProfile.currentJobTitle,
    current_salary: state.careerProfile.currentSalary,
    current_salary_period: state.careerProfile.currentSalaryPeriod,
    target_salary: state.careerProfile.targetSalary,
    target_salary_period: state.careerProfile.targetSalaryPeriod,
    role_keywords: state.careerProfile.roleKeywords,
    work_mode: state.careerProfile.workMode,
  }).eq("id", userId);
  if (profileUpdate.error) {
    const retry = await supabase.from("profiles").update(profileBase).eq("id", userId);
    if (retry.error) {
      await supabase.from("profiles").update({
        display_name: state.persona.displayName,
        stage: state.persona.stage,
        city: state.persona.city,
        updated_at: now,
      }).eq("id", userId);
    }
  }

  const careerRows = state.career.map((item) => ({
    id: item.id,
    user_id: userId,
    company: item.company,
    role: item.role,
    stage: item.stage,
    location: item.location,
    deadline: item.deadline,
    notes: item.notes,
    tasks: item.tasks,
  }));
  const expenseRows = state.expenses.map((item) => ({
    id: item.id,
    user_id: userId,
    title: item.title,
    amount: item.amount,
    category: item.category,
    nutrition: item.nutrition,
    day_key: item.dayKey,
    in_pool: item.inPool,
    created_at: item.createdAt,
  }));
  const memoryRows = state.memories.map((item) => ({
    id: item.id,
    user_id: userId,
    category: item.category,
    rule: item.rule,
    source: item.source,
    active: item.active,
    pinned: item.pinned,
  }));

  const replaced = await Promise.all([
    replaceOwned(userId, "career_items", careerRows),
    replaceOwned(userId, "transactions", expenseRows),
    replaceOwned(userId, "memory_cards", memoryRows),
  ]);
  await supabase.from("user_memory_profile").upsert({
    user_id: userId,
    narrative_summary: state.memoryProfile.narrativeSummary,
    calibration_score: state.memoryProfile.calibrationScore,
    signals_count: state.memoryProfile.signalsCount,
    updated_at: now,
  });
  await Promise.all(state.notifications.map((item) => upsertNotification(userId, item)));
  return { ok: replaced.every(Boolean) };
}

async function replaceOwned(
  userId: string,
  table: "career_items" | "transactions" | "memory_cards",
  rows: Record<string, unknown>[],
) {
  const supabase = supabaseBrowser();
  if (!supabase) return false;
  if (rows.length) {
    const saved = await supabase.from(table).upsert(rows);
    if (saved.error) return false;
    const ids = rows.map((row) => String(row.id));
    const removed = await supabase.from(table).delete().eq("user_id", userId).not("id", "in", `(${ids.join(",")})`);
    return !removed.error;
  }
  const removed = await supabase.from(table).delete().eq("user_id", userId);
  return !removed.error;
}

export async function signOut() {
  const supabase = supabaseBrowser();
  if (!supabase) return;
  await supabase.auth.signOut();
}
