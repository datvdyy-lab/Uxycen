"use client";

import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { applyAccountEdit, type AccountEdit } from "@/lib/account-edit";
import { deriveBudget, memoryImpact, mealBanner, pacingLabel } from "@/lib/budget";
import { careerUnset, normalizeCareerProfile } from "@/lib/career-profile";
import { dayKey } from "@/lib/dates";
import { roundMoney } from "@/lib/format";
import { careerFromDraft, type JobDraft } from "@/lib/job-parse";
import { curatedListings, rankListings, scoreInputFromProfile } from "@/lib/jobs";
import { calibrationFromSignals, composeNarrative, emptyMemoryProfile, normalizeMemoryProfile, refineMemoryLocally, similarRule, type RefineKind } from "@/lib/memory-profile";
import { clearSignupPersona, completePersona, readSignupPersona } from "@/lib/profile";
import { pullState, pushState, readSession, signOut, upsertNotification, type SessionProfile } from "@/lib/remote-sync";
import { createSeed } from "@/lib/seed";
import type {
  AppState,
  CareerItem,
  CareerProfile,
  CareerStage,
  Expense,
  ExpenseCategory,
  JobMatch,
  MemoryCard,
  MemoryCategory,
  NeptuneNotification,
  NegotiateResult,
  NotificationPayload,
  Nutrition,
  Persona,
  SurveyAnswer,
  TimelineItem,
} from "@/lib/types";

const STORAGE_KEY = "uxycen-state-v1";

type SyncState = "device" | "synced" | "offline";

type StoreValue = {
  state: AppState;
  session: SessionProfile | null;
  sync: SyncState;
  budget: ReturnType<typeof deriveBudget>;
  pacing: string;
  meal: string;
  impact: string;
  logExpense: (expense: Omit<Expense, "id" | "dayKey" | "inPool" | "createdAt">) => void;
  deleteExpense: (id: string) => void;
  setVibe: (key: keyof AppState["vibes"], value: number) => void;
  applyNegotiation: (result: NegotiateResult) => void;
  applyAccountEdit: (edit: AccountEdit) => void;
  addCareer: (draft: JobDraft) => void;
  setCareerStage: (id: string, stage: CareerStage) => void;
  deleteCareer: (id: string) => void;
  toggleDone: (id: string) => void;
  reschedule: (id: string) => void;
  addMemory: (card: Pick<MemoryCard, "category" | "rule">) => void;
  updateMemory: (id: string, patch: Partial<Pick<MemoryCard, "rule" | "active" | "pinned" | "category">>) => void;
  deleteMemory: (id: string) => void;
  updateCareerProfile: (profile: CareerProfile) => void;
  updateSummary: (summary: string) => void;
  refineMemory: (signal: string, kind: RefineKind) => void;
  setJobMatches: (jobs: JobMatch[], degraded: boolean) => void;
  acceptNotification: (item: NeptuneNotification) => void;
  patchNotification: (id: string, patch: { isRead?: boolean; actionPayload?: NotificationPayload }) => void;
  reset: () => void;
  updatePersona: (persona: Persona) => void;
  signOut: () => Promise<void>;
};

const StoreContext = createContext<StoreValue | null>(null);

type Action =
  | { type: "replace"; state: AppState }
  | { type: "log"; expense: Omit<Expense, "id" | "dayKey" | "inPool" | "createdAt"> }
  | { type: "delete-expense"; id: string }
  | { type: "vibe"; key: keyof AppState["vibes"]; value: number }
  | { type: "negotiate"; result: NegotiateResult }
  | { type: "account"; edit: AccountEdit }
  | { type: "career"; draft: JobDraft }
  | { type: "stage"; id: string; stage: CareerStage }
  | { type: "delete-career"; id: string }
  | { type: "toggle"; id: string }
  | { type: "reschedule"; id: string }
  | { type: "memory"; card: Pick<MemoryCard, "category" | "rule"> }
  | { type: "patch-memory"; id: string; patch: Partial<Pick<MemoryCard, "rule" | "active" | "pinned" | "category">> }
  | { type: "delete-memory"; id: string }
  | { type: "persona"; persona: Persona }
  | { type: "career-profile"; profile: CareerProfile }
  | { type: "memory-summary"; summary: string }
  | {
      type: "memory-refined";
      narrativeSummary: string;
      calibrationScore: number;
      signalsCount: number;
      card: { category: MemoryCategory; rule: string; source: string } | null;
    }
  | { type: "notification-add"; item: NeptuneNotification }
  | { type: "notification-patch"; id: string; isRead?: boolean; actionPayload?: NotificationPayload }
  | { type: "matches"; jobs: JobMatch[]; degraded: boolean }
  | { type: "reset" };

function loadState() {
  const seed = createSeed();
  let state = seed;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed.version === 1 && Array.isArray(parsed.expenses) && Array.isArray(parsed.timeline)) {
        state = hydrateState(parsed, seed);
      }
    }
  } catch {
    state = seed;
  }
  const signup = readSignupPersona();
  if (!signup) return state;
  clearSignupPersona();
  const persona = completePersona(signup, state.persona);
  const answers = persona.survey.filter((item) => item.answer.trim());
  return {
    ...state,
    persona,
    memories: answers.length ? [onboardingMemory(answers), ...state.memories] : state.memories,
  };
}

function hydrateState(parsed: AppState, seed: AppState): AppState {
  return {
    ...seed,
    ...parsed,
    persona: completePersona(parsed.persona, seed.persona),
    dailyCapOverride: typeof parsed.dailyCapOverride === "number" ? parsed.dailyCapOverride : null,
    careerProfile: parsed.careerProfile ? normalizeCareerProfile(parsed.careerProfile, seed.careerProfile) : seed.careerProfile,
    memoryProfile: parsed.memoryProfile ? normalizeMemoryProfile(parsed.memoryProfile) : emptyMemoryProfile(),
    jobMatches: Array.isArray(parsed.jobMatches) ? parsed.jobMatches : [],
    jobMatchesDegraded: Boolean(parsed.jobMatchesDegraded),
    jobMatchesReady: Array.isArray(parsed.jobMatches) && parsed.jobMatches.length > 0,
    notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
    expenses: Array.isArray(parsed.expenses) ? parsed.expenses : seed.expenses,
    timeline: Array.isArray(parsed.timeline) ? parsed.timeline : seed.timeline,
    career: Array.isArray(parsed.career) ? parsed.career : seed.career,
    memories: Array.isArray(parsed.memories) ? parsed.memories : seed.memories,
  };
}

function narrativeInput(state: AppState, signal?: string) {
  return {
    name: state.persona.displayName,
    location: state.persona.location || state.persona.city,
    education: state.persona.education,
    career: state.careerProfile,
    memories: state.memories.filter((card) => card.active).map((card) => card.rule),
    signal,
  };
}

function bumpSignals(state: AppState): AppState {
  const signalsCount = state.memoryProfile.signalsCount + 1;
  const narrativeSummary =
    state.memoryProfile.narrativeSummary.trim() ||
    composeNarrative(narrativeInput(state));
  return {
    ...state,
    memoryProfile: {
      narrativeSummary,
      signalsCount,
      calibrationScore: calibrationFromSignals(signalsCount),
    },
  };
}

function onboardingMemory(answers: SurveyAnswer[]): MemoryCard {
  return {
    id: crypto.randomUUID(),
    category: "Behavioral Patterns",
    rule: answers.map((item) => item.answer.trim()).join(". "),
    source: "Learned from onboarding",
    active: true,
    pinned: false,
  };
}

function rescheduleAt(iso: string) {
  const current = new Date(iso);
  const next = new Date(current);
  if (current.getHours() >= 12) {
    next.setDate(current.getDate() + 1);
    next.setHours(9, 0, 0, 0);
  } else {
    next.setHours(current.getHours() + 3, current.getMinutes(), 0, 0);
  }
  return next.toISOString();
}

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "replace":
    case "reset":
      return action.type === "reset" ? createSeed() : action.state;
    case "log": {
      const today = dayKey();
      return bumpSignals({
        ...state,
        expenses: [
          ...state.expenses,
          {
            ...action.expense,
            id: crypto.randomUUID(),
            dayKey: today,
            inPool: true,
            createdAt: new Date().toISOString(),
          },
        ],
      });
    }
    case "delete-expense":
      return { ...state, expenses: state.expenses.filter((expense) => expense.id !== action.id) };
    case "vibe":
      return { ...state, vibes: { ...state.vibes, [action.key]: action.value } };
    case "negotiate":
      return applyNegotiation(state, action.result);
    case "account":
      return applyAccountEdit(state, action.edit);
    case "career": {
      const created = careerFromDraft(action.draft);
      return {
        ...state,
        career: [created.item, ...state.career],
        timeline: [...state.timeline, ...created.timeline].sort((a, b) => a.at.localeCompare(b.at)),
      };
    }
    case "stage":
      return {
        ...state,
        career: state.career.map((item) => (item.id === action.id ? { ...item, stage: action.stage } : item)),
      };
    case "delete-career": {
      const item = state.career.find((career) => career.id === action.id);
      const taskIds = new Set(item?.tasks.map((task) => task.id) ?? []);
      return {
        ...state,
        career: state.career.filter((career) => career.id !== action.id),
        timeline: state.timeline.filter((entry) => !taskIds.has(entry.id)),
      };
    }
    case "toggle":
      return {
        ...state,
        timeline: state.timeline.map((item) => (item.id === action.id ? { ...item, done: !item.done } : item)),
        career: state.career.map((job) => ({
          ...job,
          tasks: job.tasks.map((task) => (task.id === action.id ? { ...task, done: !task.done } : task)),
        })),
      };
    case "reschedule":
      return {
        ...state,
        timeline: state.timeline
          .map((item) => (item.id === action.id ? { ...item, at: rescheduleAt(item.at) } : item))
          .sort((a, b) => a.at.localeCompare(b.at)),
      };
    case "memory":
      return {
        ...state,
        memories: [
          {
            id: crypto.randomUUID(),
            category: action.card.category,
            rule: action.card.rule,
            source: "User Pinned",
            active: true,
            pinned: true,
          },
          ...state.memories,
        ],
      };
    case "patch-memory":
      return {
        ...state,
        memories: state.memories.map((card) => (card.id === action.id ? { ...card, ...action.patch } : card)),
      };
    case "delete-memory":
      return { ...state, memories: state.memories.filter((card) => card.id !== action.id) };
    case "persona":
      return {
        ...state,
        persona: action.persona,
      };
    case "career-profile":
      return bumpSignals({ ...state, careerProfile: normalizeCareerProfile(action.profile, state.careerProfile) });
    case "memory-summary":
      return {
        ...state,
        memoryProfile: { ...state.memoryProfile, narrativeSummary: action.summary },
      };
    case "memory-refined": {
      if (action.signalsCount < state.memoryProfile.signalsCount) return state;
      const card = action.card;
      const memories =
        card && !similarRule(state.memories.map((item) => item.rule), card.rule)
          ? [
              {
                id: crypto.randomUUID(),
                category: card.category,
                rule: card.rule,
                source: card.source,
                active: true,
                pinned: false,
              },
              ...state.memories,
            ]
          : state.memories;
      return {
        ...state,
        memories,
        memoryProfile: {
          narrativeSummary: action.narrativeSummary,
          calibrationScore: action.calibrationScore,
          signalsCount: action.signalsCount,
        },
      };
    }
    case "notification-add":
      if (state.notifications.some((item) => item.id === action.item.id)) return state;
      return { ...state, notifications: [action.item, ...state.notifications] };
    case "notification-patch":
      return {
        ...state,
        notifications: state.notifications.map((item) =>
          item.id === action.id
            ? {
                ...item,
                isRead: action.isRead ?? item.isRead,
                actionPayload: action.actionPayload ?? item.actionPayload,
              }
            : item,
        ),
      };
    case "matches":
      return { ...state, jobMatches: action.jobs, jobMatchesDegraded: action.degraded, jobMatchesReady: true };
    default:
      return state;
  }
}

function applyNegotiation(state: AppState, result: NegotiateResult): AppState {
  const today = dayKey();
  let timeline: TimelineItem[] = state.timeline.map((item) => ({ ...item }));
  let career: CareerItem[] = state.career.map((item) => ({
    ...item,
    tasks: item.tasks.map((task) => ({ ...task })),
  }));
  for (const op of result.patch.timelineOps) {
    if (op.op === "complete") {
      timeline = timeline.map((item) => (item.id === op.id ? { ...item, done: true } : item));
      career = career.map((job) => ({
        ...job,
        tasks: job.tasks.map((task) => (task.id === op.id ? { ...task, done: true } : task)),
      }));
    } else if (op.op === "move") {
      timeline = timeline.map((item) =>
        item.id === op.id
          ? { ...item, at: op.at, title: op.title ?? item.title, detail: op.detail ?? item.detail }
          : item,
      );
    } else {
      timeline = [
        ...timeline,
        {
          id: crypto.randomUUID(),
          title: op.title,
          detail: op.detail ?? "",
          at: op.at,
          kind: op.kind,
          done: false,
        },
      ];
    }
  }
  const expense = result.patch.expense;
  const expenses: Expense[] = expense
    ? [
        ...state.expenses,
        {
          id: crypto.randomUUID(),
          title: expense.title,
          amount: expense.amount,
          category: expense.category,
          nutrition: expense.nutrition,
          dayKey: today,
          inPool: true,
          createdAt: new Date().toISOString(),
        },
      ]
    : state.expenses;
  const memories: MemoryCard[] = result.patch.memory
    ? [
        ...state.memories,
        {
          id: crypto.randomUUID(),
          category: result.patch.memory.category,
          rule: result.patch.memory.rule,
          source: result.patch.memory.source,
          active: true,
          pinned: false,
        },
      ]
    : state.memories;
  const next: AppState = {
    ...state,
    timeline: timeline.sort((a, b) => a.at.localeCompare(b.at)),
    career,
    expenses,
    memories,
    tomorrowCapDelta: roundMoney(state.tomorrowCapDelta + result.patch.tomorrowCapDelta),
    negotiatedToday: true,
  };
  return {
    ...next,
    dayMeta: {
      ...state.dayMeta,
      [today]: { cap: deriveBudget(next).dailyCap, negotiated: true },
    },
  };
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadState);
  const [session, setSession] = useState<SessionProfile | null>(null);
  const [sync, setSync] = useState<SyncState>("device");
  const hydrated = useRef(false);
  const skipPush = useRef(true);
  const latest = useRef(state);
  const sessionRef = useRef(session);
  useEffect(() => {
    latest.current = state;
    sessionRef.current = session;
  });
  const careerKey = JSON.stringify(state.careerProfile);
  const memoryKey = state.memories
    .filter((card) => card.active)
    .map((card) => card.rule)
    .join("\n")
    .slice(0, 800);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const profile = await readSession();
      if (cancelled) return;
      setSession(profile);
      if (!profile) {
        hydrated.current = true;
        return;
      }
      if (profile.theme) {
        localStorage.setItem("uxycen-theme", profile.theme);
        window.dispatchEvent(new Event("uxycen-theme"));
      }
      const remote = await pullState(profile.id);
      if (cancelled) return;
      if (remote) {
        const local = loadState();
        let merged = remote;
        let keepLocal = false;
        if (!remote.memoryProfile.narrativeSummary && local.memoryProfile.narrativeSummary) {
          merged = { ...merged, memoryProfile: local.memoryProfile };
          keepLocal = true;
        }
        if (careerUnset(remote.careerProfile) && !careerUnset(local.careerProfile)) {
          merged = { ...merged, careerProfile: local.careerProfile };
          keepLocal = true;
        }
        const remoteIds = new Set(remote.notifications.map((item) => item.id));
        const localOnly = local.notifications.filter((item) => !remoteIds.has(item.id));
        merged = { ...merged, notifications: [...localOnly, ...remote.notifications] };
        for (const item of localOnly) void upsertNotification(profile.id, item);
        skipPush.current = !keepLocal;
        dispatch({ type: "replace", state: merged });
        setSync("synced");
      } else {
        const pushed = await pushState(profile.id, loadState());
        setSync(pushed.ok ? "synced" : "offline");
      }
      hydrated.current = true;
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!session || !hydrated.current) return;
    if (skipPush.current) {
      skipPush.current = false;
      return;
    }
    const handle = window.setTimeout(() => {
      void pushState(session.id, state).then((result) => {
        setSync(result.ok ? "synced" : "offline");
      });
    }, 500);
    return () => window.clearTimeout(handle);
  }, [state, session]);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      const current = latest.current;
      const memories = current.memories.filter((card) => card.active).map((card) => card.rule);
      const score = scoreInputFromProfile(current.careerProfile, memories);
      void (async () => {
        try {
          const response = await fetch("/api/jobs/search", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            cache: "no-store",
            body: JSON.stringify({ profile: current.careerProfile, memories }),
          });
          const payload = (await response.json()) as { jobs?: JobMatch[]; degraded?: boolean };
          if (cancelled) return;
          if (response.ok && Array.isArray(payload.jobs) && payload.jobs.length) {
            dispatch({ type: "matches", jobs: payload.jobs, degraded: Boolean(payload.degraded) });
            return;
          }
        } catch {
          // Curated matches still let the panel render.
        }
        if (!cancelled) {
          dispatch({
            type: "matches",
            jobs: rankListings(curatedListings(), score).slice(0, 6),
            degraded: true,
          });
        }
      })();
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [careerKey, memoryKey]);

  const budget = useMemo(() => deriveBudget(state), [state]);
  const value: StoreValue = {
    state,
    session,
    sync,
    budget,
    pacing: pacingLabel(state.vibes.chillGrind),
    meal: mealBanner(state, budget.recommended),
    impact: memoryImpact(state, budget.dailyCap, budget.tomorrowCap),
    logExpense: (expense) => dispatch({ type: "log", expense }),
    deleteExpense: (id) => dispatch({ type: "delete-expense", id }),
    setVibe: (key, vibe) => dispatch({ type: "vibe", key, value: vibe }),
    applyNegotiation: (result) => dispatch({ type: "negotiate", result }),
    applyAccountEdit: (edit) => dispatch({ type: "account", edit }),
    addCareer: (draft) => dispatch({ type: "career", draft }),
    setCareerStage: (id, stage) => dispatch({ type: "stage", id, stage }),
    deleteCareer: (id) => dispatch({ type: "delete-career", id }),
    toggleDone: (id) => dispatch({ type: "toggle", id }),
    reschedule: (id) => dispatch({ type: "reschedule", id }),
    addMemory: (card) => dispatch({ type: "memory", card }),
    updateMemory: (id, patch) => dispatch({ type: "patch-memory", id, patch }),
    deleteMemory: (id) => dispatch({ type: "delete-memory", id }),
    updateCareerProfile: (profile) => dispatch({ type: "career-profile", profile }),
    updateSummary: (summary) => dispatch({ type: "memory-summary", summary }),
    refineMemory: (signal, kind) => {
      const current = latest.current;
      const local = refineMemoryLocally({
        ...narrativeInput(current, signal),
        signalsCount: current.memoryProfile.signalsCount,
        kind,
      });
      dispatch({ type: "memory-refined", ...local });
      void fetch("/api/memory/refine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: current.persona.displayName,
          location: current.persona.location || current.persona.city,
          education: current.persona.education,
          career: current.careerProfile,
          memories: current.memories.filter((card) => card.active).map((card) => card.rule),
          signal,
          signalsCount: current.memoryProfile.signalsCount,
          kind,
        }),
      })
        .then(async (response) => {
          if (!response.ok) return;
          const body = (await response.json()) as {
            narrativeSummary?: string;
            calibrationScore?: number;
            signalsCount?: number;
            card?: { category: MemoryCategory; rule: string; source: string } | null;
          };
          if (typeof body.narrativeSummary !== "string" || typeof body.signalsCount !== "number") return;
          dispatch({
            type: "memory-refined",
            narrativeSummary: body.narrativeSummary,
            calibrationScore: Number(body.calibrationScore),
            signalsCount: body.signalsCount,
            card: body.card ?? null,
          });
        })
        .catch(() => undefined);
    },
    setJobMatches: (jobs, degraded) => dispatch({ type: "matches", jobs, degraded }),
    acceptNotification: (item) => {
      dispatch({ type: "notification-add", item });
      const userId = sessionRef.current?.id;
      if (userId) void upsertNotification(userId, item);
    },
    patchNotification: (id, patch) => {
      dispatch({ type: "notification-patch", id, ...patch });
      const userId = sessionRef.current?.id;
      const current = latest.current.notifications.find((item) => item.id === id);
      if (!userId || !current) return;
      void upsertNotification(userId, {
        ...current,
        isRead: patch.isRead ?? current.isRead,
        actionPayload: patch.actionPayload ?? current.actionPayload,
      });
    },
    reset: () => dispatch({ type: "reset" }),
    updatePersona: (persona) => dispatch({ type: "persona", persona }),
    signOut: async () => {
      await signOut();
      setSession(null);
      setSync("device");
    },
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const value = useContext(StoreContext);
  if (!value) throw new Error("StoreProvider is missing");
  return value;
}

export type { ExpenseCategory, MemoryCategory, Nutrition };
