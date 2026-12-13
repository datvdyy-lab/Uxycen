"use client";

import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { applyAccountEdit, type AccountEdit } from "@/lib/account-edit";
import { deriveBudget, memoryImpact, mealBanner, pacingLabel } from "@/lib/budget";
import { dayKey } from "@/lib/dates";
import { roundMoney } from "@/lib/format";
import { careerFromDraft, type JobDraft } from "@/lib/job-parse";
import { clearSignupPersona, completePersona, readSignupPersona } from "@/lib/profile";
import { pullState, pushState, readSession, signOut, type SessionProfile } from "@/lib/remote-sync";
import { createSeed } from "@/lib/seed";
import type {
  AppState,
  CareerItem,
  CareerStage,
  Expense,
  ExpenseCategory,
  MemoryCard,
  MemoryCategory,
  NegotiateResult,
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
  | { type: "reset" };

function loadState() {
  const seed = createSeed();
  let state = seed;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed.version === 1 && Array.isArray(parsed.expenses) && Array.isArray(parsed.timeline)) {
        state = {
          ...parsed,
          persona: completePersona(parsed.persona, seed.persona),
          dailyCapOverride: typeof parsed.dailyCapOverride === "number" ? parsed.dailyCapOverride : null,
        };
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
      return {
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
      };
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
        skipPush.current = true;
        dispatch({ type: "replace", state: remote });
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
