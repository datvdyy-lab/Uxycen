import { deriveBudget } from "@/lib/budget";
import { demoCareerProfile } from "@/lib/career-profile";
import { atLocal, dayKey, shiftDays, upcoming } from "@/lib/dates";
import { calibrationFromSignals, composeNarrative } from "@/lib/memory-profile";
import type { AppState, Expense, ExpenseCategory, Nutrition, TimelineItem } from "@/lib/types";

function id() {
  return crypto.randomUUID();
}

function closed(
  key: string,
  title: string,
  amount: number,
  category: ExpenseCategory,
  nutrition: Nutrition | null,
): Expense {
  return {
    id: id(),
    title,
    amount,
    category,
    nutrition,
    dayKey: key,
    inPool: false,
    createdAt: new Date(`${key}T09:00:00`).toISOString(),
  };
}

function prepSlot(interviewIso: string) {
  const interview = new Date(interviewIso);
  const now = new Date();
  if (dayKey(interview) === dayKey(now)) {
    if (now.getHours() < 11) return atLocal(0, 10, 30);
    const soon = new Date(now.getTime() + 20 * 60 * 1000);
    if (soon.getTime() < interview.getTime() - 30 * 60 * 1000) return soon.toISOString();
  }
  const eveningBefore = new Date(interview);
  eveningBefore.setDate(eveningBefore.getDate() - 1);
  eveningBefore.setHours(20, 0, 0, 0);
  if (eveningBefore.getTime() > now.getTime()) return eveningBefore.toISOString();
  const morningOf = new Date(interview);
  morningOf.setHours(8, 30, 0, 0);
  if (morningOf.getTime() > now.getTime()) return morningOf.toISOString();
  return upcoming(1, 9, 0);
}

export function createSeed(): AppState {
  const today = dayKey();
  const interviewAt = upcoming(0, 14, 0);
  const lunchAt = new Date(interviewAt);
  lunchAt.setMinutes(lunchAt.getMinutes() - 90);

  const prepId = id();
  const portfolioId = id();
  const fintechId = id();
  const telecomId = id();
  const interviewId = id();
  const lunchId = id();

  const history: Array<{
    offset: number;
    cap: number;
    negotiated: boolean;
    rows: Array<[string, number, ExpenseCategory, Nutrition | null]>;
  }> = [
    {
      offset: -6,
      cap: 261,
      negotiated: false,
      rows: [
        ["Soy milk and bun", 32, "Meal", "Balanced"],
        ["MTR", 16, "Transport", null],
      ],
    },
    {
      offset: -5,
      cap: 261,
      negotiated: false,
      rows: [
        ["Cafe lunch set", 68, "Meal", "Balanced"],
        ["Iced coffee", 28, "Meal", "Quick Grab"],
      ],
    },
    {
      offset: -4,
      cap: 261,
      negotiated: false,
      rows: [
        ["Rice box near campus", 55, "Meal", "Balanced"],
        ["Cross-harbour bus", 18, "Transport", null],
      ],
    },
    {
      offset: -3,
      cap: 240,
      negotiated: true,
      rows: [
        ["Team lunch", 62, "Meal", "Balanced"],
        ["Dinner with friends", 210, "Social", "Indulgent"],
      ],
    },
    {
      offset: -2,
      cap: 261,
      negotiated: false,
      rows: [
        ["Home-style lunch", 38, "Meal", "Balanced"],
        ["Bus to Kowloon", 14, "Transport", null],
      ],
    },
    {
      offset: -1,
      cap: 261,
      negotiated: false,
      rows: [
        ["Grab-and-go sandwich", 48, "Meal", "Quick Grab"],
        ["Portfolio cafe", 36, "Meal", "Quick Grab"],
      ],
    },
  ];

  const expenses: Expense[] = [];
  const dayMeta: AppState["dayMeta"] = {};
  for (const day of history) {
    const key = shiftDays(today, day.offset);
    dayMeta[key] = { cap: day.cap, negotiated: day.negotiated };
    for (const [title, amount, category, nutrition] of day.rows) {
      expenses.push(closed(key, title, amount, category, nutrition));
    }
  }

  expenses.push(
    {
      id: id(),
      title: "Cafe lunch set",
      amount: 78,
      category: "Meal",
      nutrition: "Balanced",
      dayKey: today,
      inPool: true,
      createdAt: atLocal(0, 12, 40),
    },
    {
      id: id(),
      title: "MTR to Central",
      amount: 18,
      category: "Transport",
      nutrition: null,
      dayKey: today,
      inPool: true,
      createdAt: atLocal(0, 11, 20),
    },
    {
      id: id(),
      title: "Iced coffee",
      amount: 52,
      category: "Meal",
      nutrition: "Quick Grab",
      dayKey: today,
      inPool: true,
      createdAt: atLocal(0, 15, 10),
    },
  );

  const state: AppState = {
    version: 1,
    persona: {
      displayName: "Alex Chan",
      stage: "Fresh Grad",
      city: "Hong Kong",
      birthDate: "2003-04-18",
      career: "Graduate software engineer at Still interviewing",
      jobStatus: "Custom",
      company: "Still interviewing",
      jobTitle: "Graduate software engineer",
      education: "The University of Hong Kong",
      nationality: "Hong Kong",
      location: "Hong Kong",
      surveySkipped: false,
      survey: [],
    },
    monthlyIncome: 14500,
    fixedCosts: 6800,
    savingsFloor: 3000,
    cycleDaysRemaining: 18,
    tomorrowCapDelta: 0,
    dailyCapOverride: null,
    careerProfile: demoCareerProfile(),
    memoryProfile: {
      signalsCount: 8,
      calibrationScore: calibrationFromSignals(8),
      narrativeSummary: composeNarrative({
        name: "Alex Chan",
        location: "Hong Kong",
        education: "The University of Hong Kong",
        career: demoCareerProfile(),
        memories: [
          "Protect HK$3,000 of monthly savings before any discretionary spend.",
          "Deep work belongs before 11:00. If energy is low after 20:00, push heavy portfolio tasks to the next morning.",
          "On interview days, prefer a balanced meal near HK$55 close to the MTR.",
          "A social dinner is fine when tomorrow's safe-to-spend absorbs the difference.",
        ],
      }),
    },
    jobMatches: [],
    jobMatchesDegraded: false,
    jobMatchesReady: false,
    notifications: [],
    vibes: { chillGrind: 62, saveTreat: 40, grabPrep: 55 },
    expenses,
    negotiatedToday: false,
    dayMeta,
    career: [
      {
        id: id(),
        company: "Cathay Digital",
        role: "Graduate Software Engineer",
        stage: "Interview Prep",
        location: "Central",
        deadline: interviewAt,
        notes: "Panel interview. Bring one systems story and one teamwork story.",
        tasks: [{ id: prepId, title: "Interview prep: Cathay story bank", done: false }],
      },
      {
        id: id(),
        company: "FinTech HK",
        role: "Junior Full-Stack Developer",
        stage: "Applied",
        location: "Central",
        deadline: upcoming(5, 18, 0),
        notes: "Application in. Waiting on a recruiter screen.",
        tasks: [{ id: fintechId, title: "Tailor a CV bullet for FinTech HK", done: false }],
      },
      {
        id: id(),
        company: "HK Telecom",
        role: "Product Analyst Trainee",
        stage: "Saved",
        location: "Kwun Tong",
        deadline: upcoming(9, 18, 0),
        notes: "Saved from a careers page. Read the product brief before applying.",
        tasks: [{ id: telecomId, title: "Read the HK Telecom product brief", done: false }],
      },
      {
        id: id(),
        company: "Personal",
        role: "Portfolio Case Study",
        stage: "Interview Prep",
        location: "Home",
        deadline: upcoming(1, 9, 30),
        notes: "One case study that can be walked through in eight minutes.",
        tasks: [{ id: portfolioId, title: "Portfolio case study", done: false }],
      },
    ],
    memories: [
      {
        id: id(),
        category: "Financial Guardrails",
        rule: "Protect HK$3,000 of monthly savings before any discretionary spend. Rent and other fixed costs are already removed from the pool.",
        source: "User Pinned",
        active: true,
        pinned: true,
      },
      {
        id: id(),
        category: "Energy & Schedule",
        rule: "Deep work belongs before 11:00. If energy is low after 20:00, push heavy portfolio tasks to the next morning.",
        source: "User Pinned",
        active: true,
        pinned: true,
      },
      {
        id: id(),
        category: "Nutrition & Habits",
        rule: "On interview days, prefer a balanced meal near HK$55 close to the MTR. Quick grabs are for tight transfers only.",
        source: "User Pinned",
        active: true,
        pinned: true,
      },
      {
        id: id(),
        category: "Behavioral Patterns",
        rule: "A social dinner is fine when tomorrow's safe-to-spend absorbs the difference and the savings floor stays intact.",
        source: "Learned from dinner negotiation",
        active: true,
        pinned: false,
      },
    ],
    timeline: ([
      {
        id: prepId,
        title: "Interview prep: Cathay story bank",
        detail: "One systems example, one teamwork example. Stop when both fit on a card.",
        at: prepSlot(interviewAt),
        kind: "focus",
        done: false,
      },
      {
        id: lunchId,
        title: "Smart lunch window",
        detail: "Balanced ~HK$55 meal near Central MTR before the 2:00 PM Cathay interview.",
        at: lunchAt.toISOString(),
        kind: "meal",
        done: false,
      },
      {
        id: interviewId,
        title: "Cathay Digital interview",
        detail: "Graduate Software Engineer · Central. Hard deadline.",
        at: interviewAt,
        kind: "career",
        done: false,
      },
      {
        id: portfolioId,
        title: "Portfolio case study",
        detail: "Morning focus block. Eight-minute walkthrough, not a rewrite.",
        at: upcoming(1, 9, 30),
        kind: "focus",
        done: false,
      },
      {
        id: fintechId,
        title: "Tailor a CV bullet for FinTech HK",
        detail: "One payments project, quantified, then stop.",
        at: upcoming(2, 11, 0),
        kind: "career",
        done: false,
      },
      {
        id: telecomId,
        title: "Read the HK Telecom product brief",
        detail: "Decide whether the trainee role is worth an application this week.",
        at: upcoming(3, 16, 0),
        kind: "career",
        done: false,
      },
    ] as TimelineItem[]).sort((a, b) => a.at.localeCompare(b.at)),
  };

  state.dayMeta[today] = {
    cap: deriveBudget(state).dailyCap,
    negotiated: false,
  };
  return state;
}
