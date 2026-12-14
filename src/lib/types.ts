export type ThemeMode = "light" | "dark" | "system";

export type ExpenseCategory = "Meal" | "Transport" | "Social" | "Other";

export type Nutrition = "Balanced" | "Quick Grab" | "Indulgent";

export type MemoryCategory =
  | "Financial Guardrails"
  | "Energy & Schedule"
  | "Nutrition & Habits"
  | "Behavioral Patterns";

export type CareerStage = "Saved" | "Applied" | "Interview Prep" | "Offer / Done";

export type TimelineKind = "career" | "focus" | "meal" | "social";

export type EngineName = "Gemini" | "Workers AI" | "Smart Engine";

export type SurveyAnswer = {
  question: string;
  answer: string;
};

export type JobStatus = "No Job" | "Custom";

export type EmploymentStatus = "Final-Year Student / Job Seeker" | "Currently Employed";

export type SalaryPeriod = "month" | "year";

export type WorkMode = "Hong Kong" | "Hybrid" | "Remote";

export type JobUpgrade = "compensation" | "role fit" | "remote flexibility";

export type JobSource = "remotive" | "arbeitnow" | "curated";

export type NotificationType = "job_match" | "question" | "reminder";

export type Persona = {
  displayName: string;
  stage: string;
  city: string;
  birthDate: string;
  career: string;
  jobStatus: JobStatus;
  company: string;
  jobTitle: string;
  education: string;
  nationality: string;
  location: string;
  surveySkipped: boolean;
  survey: SurveyAnswer[];
};

export type Vibes = {
  chillGrind: number;
  saveTreat: number;
  grabPrep: number;
};

export type Expense = {
  id: string;
  title: string;
  amount: number;
  category: ExpenseCategory;
  nutrition: Nutrition | null;
  dayKey: string;
  inPool: boolean;
  createdAt: string;
};

export type CareerTask = {
  id: string;
  title: string;
  done: boolean;
};

export type CareerItem = {
  id: string;
  company: string;
  role: string;
  stage: CareerStage;
  location: string;
  deadline: string | null;
  notes: string;
  tasks: CareerTask[];
};

export type MemoryCard = {
  id: string;
  category: MemoryCategory;
  rule: string;
  source: string;
  active: boolean;
  pinned: boolean;
};

export type TimelineItem = {
  id: string;
  title: string;
  detail: string;
  at: string;
  kind: TimelineKind;
  done: boolean;
};

export type DayMeta = {
  cap: number;
  negotiated: boolean;
};

export type CareerProfile = {
  employmentStatus: EmploymentStatus;
  currentJobTitle: string;
  currentSalary: number;
  currentSalaryPeriod: SalaryPeriod;
  targetSalary: number;
  targetSalaryPeriod: SalaryPeriod;
  roleKeywords: string;
  workMode: WorkMode;
};

export type MemoryProfile = {
  narrativeSummary: string;
  calibrationScore: number;
  signalsCount: number;
};

export type JobMatch = {
  id: string;
  title: string;
  company: string;
  location: string;
  url: string;
  salaryLabel: string | null;
  salaryMonthly: number | null;
  workMode: WorkMode;
  score: number;
  upgrade: JobUpgrade;
  why: string;
  source: JobSource;
};

export type NotificationPayload = {
  url?: string;
  company?: string;
  role?: string;
  location?: string;
  salaryLabel?: string | null;
  why?: string;
  upgrade?: JobUpgrade;
  workMode?: WorkMode;
  prompt?: string;
  kind?: "budget" | "schedule";
  done?: boolean;
  dismissed?: boolean;
  key?: string;
};

export type NeptuneNotification = {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  actionPayload: NotificationPayload;
  isRead: boolean;
  createdAt: string;
};

export type AppState = {
  version: 1;
  persona: Persona;
  monthlyIncome: number;
  fixedCosts: number;
  savingsFloor: number;
  cycleDaysRemaining: number;
  tomorrowCapDelta: number;
  /** When set, Neptune replaced the calculated daily cap. Null uses the pool formula. */
  dailyCapOverride: number | null;
  vibes: Vibes;
  expenses: Expense[];
  career: CareerItem[];
  careerProfile: CareerProfile;
  memories: MemoryCard[];
  memoryProfile: MemoryProfile;
  timeline: TimelineItem[];
  dayMeta: Record<string, DayMeta>;
  negotiatedToday: boolean;
  jobMatches: JobMatch[];
  jobMatchesDegraded: boolean;
  jobMatchesReady: boolean;
  notifications: NeptuneNotification[];
};

export type BudgetSnapshot = {
  monthlyIncome: number;
  fixedCosts: number;
  savingsFloor: number;
  pool: number;
  cycleDaysRemaining: number;
  dailyCap: number;
  spentToday: number;
  remainingToday: number;
  tomorrowCap: number;
};

export type TimelineOp =
  | { op: "complete"; id: string }
  | { op: "move"; id: string; at: string; title?: string; detail?: string }
  | {
      op: "add";
      title: string;
      at: string;
      kind: TimelineKind;
      detail?: string;
    };

export type NegotiatePatch = {
  tomorrowCapDelta: number;
  expense?: {
    title: string;
    amount: number;
    category: ExpenseCategory;
    nutrition: Nutrition | null;
  } | null;
  timelineOps: TimelineOp[];
  memory?: {
    category: MemoryCategory;
    rule: string;
    source: string;
  } | null;
};

export type NegotiateResult = {
  engine: EngineName;
  whatYouGet: string;
  howRebalances: string;
  guardrails: {
    savings: string;
    deadlines: string;
  };
  patch: NegotiatePatch;
};

export type NegotiateInput = {
  pitch: string;
  budget: BudgetSnapshot;
  timeline: Array<Pick<TimelineItem, "id" | "title" | "at" | "kind" | "done">>;
  memory: Array<Pick<MemoryCard, "id" | "rule" | "active" | "category">>;
  vibes: Vibes;
  /** `Date.getTimezoneOffset()` from the browser, so 09:00 means the user's morning. */
  timeZoneOffsetMinutes?: number;
};

export const CAREER_STAGES: CareerStage[] = [
  "Saved",
  "Applied",
  "Interview Prep",
  "Offer / Done",
];

export const MEMORY_CATEGORIES: MemoryCategory[] = [
  "Financial Guardrails",
  "Energy & Schedule",
  "Nutrition & Habits",
  "Behavioral Patterns",
];

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  "Meal",
  "Transport",
  "Social",
  "Other",
];

export const NUTRITION_OPTIONS: Nutrition[] = [
  "Balanced",
  "Quick Grab",
  "Indulgent",
];

export const WAITLIST_STAGES = [
  "Final-Year Student",
  "Fresh Grad / Job Hunting",
  "Early Career / First Job",
] as const;

export const EMPLOYMENT_STATUSES: EmploymentStatus[] = [
  "Final-Year Student / Job Seeker",
  "Currently Employed",
];

export const WORK_MODES: WorkMode[] = ["Hong Kong", "Hybrid", "Remote"];

export const SALARY_PERIODS: SalaryPeriod[] = ["month", "year"];

export const QUICK_PITCHES = [
  "I want to grab sushi with friends tonight (~HK$180) and skip interview prep tonight.",
  "I'm exhausted today—push my portfolio task to tomorrow morning and suggest a dinner under HK$50.",
  "I just got a final-round interview invite for Thursday at 10:00 AM in Quarry Bay.",
] as const;
