import { deriveBudget } from "@/lib/budget";
import { atLocal, dayKey } from "@/lib/dates";
import { hkd, roundMoney } from "@/lib/format";
import { careerFromDraft } from "@/lib/job-parse";
import { careerLabel } from "@/lib/profile";
import type {
  AppState,
  CareerStage,
  Expense,
  ExpenseCategory,
  JobStatus,
  MemoryCard,
  MemoryCategory,
  TimelineItem,
  TimelineKind,
} from "@/lib/types";

export type AccountEdit = {
  summary: string[];
  monthlyIncome?: number;
  fixedCosts?: number;
  savingsFloor?: number;
  cycleDaysRemaining?: number;
  dailyCapOverride?: number | null;
  tomorrowCap?: number;
  displayName?: string;
  birthDate?: string;
  education?: string;
  nationality?: string;
  location?: string;
  jobStatus?: JobStatus;
  company?: string;
  jobTitle?: string;
  vibes?: Partial<AppState["vibes"]>;
  addExpense?: Pick<Expense, "title" | "amount" | "category" | "nutrition">;
  removeExpenseId?: string;
  addCareer?: { company: string; role: string };
  careerStage?: { id: string; stage: CareerStage; label: string };
  removeCareerId?: string;
  addMemory?: Pick<MemoryCard, "category" | "rule">;
  memoryPatch?: { id: string; rule?: string; active?: boolean; label: string };
  removeMemoryId?: string;
  addTimeline?: Pick<TimelineItem, "title" | "at" | "kind" | "detail">;
  completeTimelineId?: string;
  moveTimeline?: { id: string; at: string; label: string };
};

const MONEY_SOURCE = String.raw`(?:hk\$|hkd|\$)?\s*(\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)`;

const STAGES: Array<{ stage: CareerStage; pattern: RegExp }> = [
  { stage: "Offer / Done", pattern: /\boffer(?:\s*\/\s*done)?\b/i },
  { stage: "Interview Prep", pattern: /\binterview prep\b/i },
  { stage: "Applied", pattern: /\bapplied\b/i },
  { stage: "Saved", pattern: /\bsaved\b/i },
];

export function interpretAccountEdit(message: string, state: AppState): AccountEdit | null {
  const text = message.replace(/\s+/g, " ").trim();
  if (!text || text.length > 2000) return null;
  if (/\?\s*$/.test(text) && !/\b(set|change|update|make|add|delete|remove|log|spent)\b/i.test(text)) return null;
  const parts = text
    .split(/\s+and\s+(?=(?:my|the|set|change|update|add|log|delete|remove|make|remember|move|check)\b)/i)
    .map((part) => part.trim())
    .filter(Boolean);
  if (!parts.some((part) => directed(part))) return null;

  const lines = new Map<string, string>();
  const edit: AccountEdit = { summary: [] };
  for (const clause of parts) {
    if (!directed(clause) && !/\b(my|the)\b/i.test(clause)) continue;
    absorb(clause, state, edit, lines);
  }
  if (!lines.size) return null;
  edit.summary = [...lines.values()];
  return edit;
}

export function applyAccountEdit(state: AppState, edit: AccountEdit): AppState {
  const next: AppState = {
    ...state,
    persona: { ...state.persona },
    vibes: { ...state.vibes, ...edit.vibes },
    expenses: state.expenses.map((expense) => ({ ...expense })),
    career: state.career.map((item) => ({ ...item, tasks: item.tasks.map((task) => ({ ...task })) })),
    memories: state.memories.map((card) => ({ ...card })),
    timeline: state.timeline.map((item) => ({ ...item })),
    dayMeta: { ...state.dayMeta },
  };

  if (edit.monthlyIncome != null) next.monthlyIncome = edit.monthlyIncome;
  if (edit.fixedCosts != null) next.fixedCosts = edit.fixedCosts;
  if (edit.savingsFloor != null) next.savingsFloor = edit.savingsFloor;
  if (edit.cycleDaysRemaining != null) next.cycleDaysRemaining = edit.cycleDaysRemaining;
  if (edit.dailyCapOverride !== undefined) next.dailyCapOverride = edit.dailyCapOverride;
  if (edit.tomorrowCap != null) {
    next.tomorrowCapDelta = roundMoney(edit.tomorrowCap - deriveBudget(next).dailyCap);
  }

  const persona = next.persona;
  if (edit.displayName) persona.displayName = edit.displayName;
  if (edit.birthDate) persona.birthDate = edit.birthDate;
  if (edit.education) persona.education = edit.education;
  if (edit.nationality) persona.nationality = edit.nationality;
  if (edit.location) {
    persona.location = edit.location;
    persona.city = edit.location;
  }
  if (edit.jobStatus || edit.company != null || edit.jobTitle != null) {
    if (edit.jobStatus) persona.jobStatus = edit.jobStatus;
    if (edit.company != null) persona.company = edit.company;
    if (edit.jobTitle != null) persona.jobTitle = edit.jobTitle;
    if (persona.jobStatus !== "Custom") {
      persona.jobStatus = "No Job";
      persona.company = "";
      persona.jobTitle = "";
    }
    persona.career = careerLabel(persona.jobStatus, persona.company, persona.jobTitle);
    persona.stage = persona.jobStatus === "No Job" ? "No Job" : persona.jobTitle || persona.stage;
  }

  if (edit.addExpense) {
    next.expenses = [
      ...next.expenses,
      {
        ...edit.addExpense,
        id: crypto.randomUUID(),
        dayKey: dayKey(),
        inPool: true,
        createdAt: new Date().toISOString(),
      },
    ];
  }
  if (edit.removeExpenseId) {
    next.expenses = next.expenses.filter((expense) => expense.id !== edit.removeExpenseId);
  }
  if (edit.addCareer) {
    const created = careerFromDraft({
      company: edit.addCareer.company,
      role: edit.addCareer.role,
      location: persona.location || "Hong Kong",
      deadline: null,
      notes: "Added from Neptune",
      stage: "Saved",
    });
    next.career = [created.item, ...next.career];
    next.timeline = [...next.timeline, ...created.timeline].sort((a, b) => a.at.localeCompare(b.at));
  }
  if (edit.careerStage) {
    next.career = next.career.map((item) =>
      item.id === edit.careerStage?.id ? { ...item, stage: edit.careerStage.stage } : item,
    );
  }
  if (edit.removeCareerId) {
    const item = next.career.find((career) => career.id === edit.removeCareerId);
    const taskIds = new Set(item?.tasks.map((task) => task.id) ?? []);
    next.career = next.career.filter((career) => career.id !== edit.removeCareerId);
    next.timeline = next.timeline.filter((entry) => !taskIds.has(entry.id));
  }
  if (edit.addMemory) {
    next.memories = [
      {
        id: crypto.randomUUID(),
        category: edit.addMemory.category,
        rule: edit.addMemory.rule,
        source: "Told to Neptune",
        active: true,
        pinned: true,
      },
      ...next.memories,
    ];
  }
  if (edit.memoryPatch) {
    next.memories = next.memories.map((card) => {
      if (card.id !== edit.memoryPatch?.id) return card;
      return {
        ...card,
        ...(edit.memoryPatch.rule != null ? { rule: edit.memoryPatch.rule } : {}),
        ...(edit.memoryPatch.active != null ? { active: edit.memoryPatch.active } : {}),
      };
    });
  }
  if (edit.removeMemoryId) {
    next.memories = next.memories.filter((card) => card.id !== edit.removeMemoryId);
  }
  if (edit.addTimeline) {
    next.timeline = [
      ...next.timeline,
      { id: crypto.randomUUID(), done: false, ...edit.addTimeline },
    ].sort((a, b) => a.at.localeCompare(b.at));
  }
  if (edit.completeTimelineId) {
    next.timeline = next.timeline.map((item) =>
      item.id === edit.completeTimelineId ? { ...item, done: true } : item,
    );
    next.career = next.career.map((job) => ({
      ...job,
      tasks: job.tasks.map((task) => (task.id === edit.completeTimelineId ? { ...task, done: true } : task)),
    }));
  }
  if (edit.moveTimeline) {
    next.timeline = next.timeline
      .map((item) => (item.id === edit.moveTimeline?.id ? { ...item, at: edit.moveTimeline.at } : item))
      .sort((a, b) => a.at.localeCompare(b.at));
  }

  const today = dayKey();
  next.dayMeta[today] = { cap: deriveBudget(next).dailyCap, negotiated: state.dayMeta[today]?.negotiated ?? false };
  return next;
}

function directed(clause: string) {
  return /\b(set|change|update|make|rename|edit|switch|raise|lower|increase|decrease|add|log|record|spent|delete|remove|clear|move|reschedule|complete|check off|mark|remember|call me|should be|i want)\b/i.test(
    clause,
  );
}

function absorb(clause: string, state: AppState, edit: AccountEdit, lines: Map<string, string>) {
  if (takeSafeToSpend(clause, edit, lines)) return;
  if (takeMoneyField(clause, edit, lines, "income", /\b(?:monthly income|income)\b/i, "monthlyIncome", "Monthly income")) return;
  if (takeMoneyField(clause, edit, lines, "fixed", /\b(?:fixed costs|fixed cost|rent)\b/i, "fixedCosts", "Fixed costs")) return;
  if (takeMoneyField(clause, edit, lines, "savings", /\b(?:savings floor|protected savings|monthly savings|savings guardrail)\b/i, "savingsFloor", "Savings floor")) return;
  if (takeDays(clause, edit, lines)) return;
  if (takeVibe(clause, edit, lines)) return;
  if (takeExpense(clause, state, edit, lines)) return;
  if (takeMemory(clause, state, edit, lines)) return;
  if (takeCareer(clause, state, edit, lines)) return;
  if (takeSchedule(clause, state, edit, lines)) return;
  takeProfile(clause, edit, lines);
}

function takeSafeToSpend(clause: string, edit: AccountEdit, lines: Map<string, string>) {
  if (!/\b(safe[-\s]to[-\s]spend|daily cap|spending cap|spending allowance|daily allowance)\b/i.test(clause)) return false;
  if (/\b(reset|clear|remove)\b/i.test(clause) && /\b(override|formula|calculated|default)\b/i.test(clause)) {
    edit.dailyCapOverride = null;
    lines.set("cap", "Safe to spend is back on the calculated daily cap.");
    return true;
  }
  const amount = amountAfter(clause, /\b(?:safe[-\s]to[-\s]spend(?:\s+cap)?|daily cap|spending cap|spending allowance|daily allowance)\b/i);
  if (amount == null) return false;
  if (/\btomorrow\b/i.test(clause)) {
    edit.tomorrowCap = amount;
    lines.set("tomorrow", `Tomorrow’s safe to spend is now ${hkd(amount)}.`);
    return true;
  }
  edit.dailyCapOverride = amount;
  lines.set("cap", `Safe to spend is now ${hkd(amount)}.`);
  return true;
}

function takeMoneyField(
  clause: string,
  edit: AccountEdit,
  lines: Map<string, string>,
  key: string,
  pattern: RegExp,
  field: "monthlyIncome" | "fixedCosts" | "savingsFloor",
  label: string,
) {
  if (!pattern.test(clause)) return false;
  const amount = amountAfter(clause, pattern);
  if (amount == null) return false;
  edit[field] = amount;
  lines.set(key, `${label} is now ${hkd(amount)}.`);
  return true;
}

function takeDays(clause: string, edit: AccountEdit, lines: Map<string, string>) {
  if (!/\b(?:days remaining|days left|cycle days|remaining cycle)\b/i.test(clause)) return false;
  const amount = amountAfter(clause, /\b(?:days remaining|days left|cycle days|remaining cycle)\b/i);
  if (amount == null) return false;
  const days = Math.max(1, Math.min(366, Math.round(amount)));
  edit.cycleDaysRemaining = days;
  lines.set("days", `The cycle has ${days} days remaining.`);
  return true;
}

function takeVibe(clause: string, edit: AccountEdit, lines: Map<string, string>) {
  const named = clause.match(/\b(chill(?:\s+mode)?|grind(?:\s+mode)?|treat yourself|save more|quick grab|home prep)\b/i);
  if (!named) return false;
  const amount = amountAfter(clause, new RegExp(named[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"));
  if (amount == null) return false;
  const value = Math.max(0, Math.min(100, Math.round(amount)));
  const label = named[1].toLowerCase();
  edit.vibes = { ...edit.vibes };
  if (label.startsWith("chill") || label.startsWith("grind")) {
    edit.vibes.chillGrind = value;
    lines.set("vibe-pace", `Pace is now ${value} on chill to grind.`);
  } else if (label === "treat yourself" || label === "save more") {
    edit.vibes.saveTreat = value;
    lines.set("vibe-treat", `Save to treat is now ${value}.`);
  } else {
    edit.vibes.grabPrep = value;
    lines.set("vibe-meal", `Quick grab to home prep is now ${value}.`);
  }
  return true;
}

function takeExpense(clause: string, state: AppState, edit: AccountEdit, lines: Map<string, string>) {
  if (/\b(delete|remove)\b/i.test(clause) && /\b(expense|transaction|meal|coffee|lunch|dinner)\b/i.test(clause)) {
    const phrase = clause
      .replace(/^.*\b(?:delete|remove)\b\s*/i, "")
      .replace(/\b(the|expense|transaction|meal)\b/gi, "")
      .replace(/[.?!]/g, "")
      .trim();
    const found = [...state.expenses].reverse().find((expense) => expense.title.toLowerCase().includes(phrase.toLowerCase()) && phrase.length > 1);
    if (!found) return false;
    edit.removeExpenseId = found.id;
    lines.set("expense-remove", `Removed ${found.title} (${hkd(found.amount)}).`);
    return true;
  }
  if (!/\b(log|add|record|spent)\b/i.test(clause)) return false;
  const amount = moneyIn(clause);
  if (amount == null) return false;
  if (/\b(safe[-\s]to[-\s]spend|income|savings|fixed)\b/i.test(clause)) return false;
  const title = phraseAfter(clause, /\b(?:for|on|called)\b/i) || "Expense";
  const category = expenseCategory(clause);
  edit.addExpense = {
    title,
    amount,
    category,
    nutrition: category === "Transport" || category === "Other" ? null : "Balanced",
  };
  lines.set("expense-add", `Logged ${title} at ${hkd(amount)}.`);
  return true;
}

function takeMemory(clause: string, state: AppState, edit: AccountEdit, lines: Map<string, string>) {
  if (/\b(delete|remove)\b/i.test(clause) && /\b(rule|memory)\b/i.test(clause)) {
    const phrase = phraseAfter(clause, /\b(?:about|rule|memory)\b/i);
    const card = phrase ? findMemory(state, phrase) : null;
    if (!card) return false;
    edit.removeMemoryId = card.id;
    lines.set("memory-remove", "Removed that memory rule.");
    return true;
  }
  if (/\b(turn off|disable|deactivate)\b/i.test(clause) && /\brule\b/i.test(clause)) {
    const phrase = phraseAfter(clause, /\b(?:about|rule)\b/i);
    const card = phrase ? findMemory(state, phrase) : null;
    if (!card) return false;
    edit.memoryPatch = { id: card.id, active: false, label: card.rule };
    lines.set("memory-off", "That rule is off.");
    return true;
  }
  if (/\b(turn on|enable)\b/i.test(clause) && /\brule\b/i.test(clause)) {
    const phrase = phraseAfter(clause, /\b(?:about|rule)\b/i);
    const card = phrase ? findMemory(state, phrase) : null;
    if (!card) return false;
    edit.memoryPatch = { id: card.id, active: true, label: card.rule };
    lines.set("memory-on", "That rule is on.");
    return true;
  }
  const remembered = clause.match(/\b(?:remember|add (?:a )?(?:rule|memory)|new rule)\b[:,]?\s+(.+)$/i);
  if (!remembered?.[1]) return false;
  const rule = clean(remembered[1]);
  if (!rule) return false;
  edit.addMemory = { category: memoryCategory(rule), rule };
  lines.set("memory-add", "Added that rule to memory.");
  return true;
}

function takeCareer(clause: string, state: AppState, edit: AccountEdit, lines: Map<string, string>) {
  if (/\b(delete|remove)\b/i.test(clause)) {
    const item = mentionedCareer(clause, state);
    if (!item || !/\b(role|job|application|pipeline)\b/i.test(clause)) return false;
    edit.removeCareerId = item.id;
    lines.set("career-remove", `Removed ${item.role} at ${item.company} from the pipeline.`);
    return true;
  }
  const stage = STAGES.find((item) => item.pattern.test(clause));
  if (stage && /\b(move|mark|set|change|update)\b/i.test(clause)) {
    const item = mentionedCareer(clause, state);
    if (item) {
      edit.careerStage = { id: item.id, stage: stage.stage, label: item.role };
      lines.set("career-stage", `${item.company} is now ${stage.stage}.`);
      return true;
    }
  }
  const added = clause.match(/\badd (?:a )?(?:role|job|application)\b[:,]?\s+(.+)$/i);
  if (!added?.[1]) return false;
  const parsed = parseRole(clean(added[1]));
  if (!parsed) return false;
  edit.addCareer = parsed;
  lines.set("career-add", `Added ${parsed.role} at ${parsed.company} to the pipeline.`);
  return true;
}

function takeSchedule(clause: string, state: AppState, edit: AccountEdit, lines: Map<string, string>) {
  if (/\b(check off|complete|mark done)\b/i.test(clause)) {
    const phrase = clean(clause.replace(/^.*\b(?:check off|complete|mark done)\b\s*/i, ""));
    const item = findTimeline(state, phrase);
    if (!item) return false;
    edit.completeTimelineId = item.id;
    lines.set("schedule-done", `Checked off ${item.title}.`);
    return true;
  }
  const moved = clause.match(/\b(?:move|reschedule)\s+(.+?)\s+to\s+tomorrow(?:\s+morning)?\b/i);
  if (moved?.[1]) {
    const item = findTimeline(state, clean(moved[1]));
    if (!item) return false;
    edit.moveTimeline = { id: item.id, at: atLocal(1, 9, 0), label: item.title };
    lines.set("schedule-move", `Moved ${item.title} to tomorrow morning.`);
    return true;
  }
  if (/\badd\b/i.test(clause) && /\b(focus block|task|event)\b/i.test(clause)) {
    const title = phraseAfter(clause, /\b(?:called|named)\b/i) || phraseAfter(clause, /\b(?:focus block|task|event)\b/i);
    if (!title) return false;
    const kind: TimelineKind = /\bmeal\b/i.test(clause) ? "meal" : /\bfocus\b/i.test(clause) ? "focus" : "career";
    edit.addTimeline = { title, at: atLocal(1, 9, 0), kind, detail: "Added from Neptune" };
    lines.set("schedule-add", `Added ${title} tomorrow morning.`);
    return true;
  }
  return false;
}

function takeProfile(clause: string, edit: AccountEdit, lines: Map<string, string>) {
  if (/\b(?:no job|unemployed)\b/i.test(clause) && /\b(career|job|work|set|change|update|make)\b/i.test(clause)) {
    edit.jobStatus = "No Job";
    edit.company = "";
    edit.jobTitle = "";
    lines.set("job", "Career is now No Job.");
    return;
  }
  const company = labeledPhrase(clause, "company|employer");
  if (company) {
    edit.jobStatus = "Custom";
    edit.company = company;
    lines.set("company", `Company is now ${company}.`);
  }
  const title = labeledPhrase(clause, "job title|my title");
  if (title) {
    edit.jobStatus = "Custom";
    edit.jobTitle = title;
    lines.set("title", `Job title is now ${title}.`);
  }
  const job = clause.match(/\b(?:my job|my career|career|job)\b\s*(?:to|as|is|:)\s*(.+)$/i);
  if (job?.[1] && !edit.company && !edit.jobTitle && !/\b(title|company|employer)\b/i.test(clause)) {
    const value = clean(job[1]);
    if (/^no job$/i.test(value)) {
      edit.jobStatus = "No Job";
      edit.company = "";
      edit.jobTitle = "";
      lines.set("job", "Career is now No Job.");
    } else if (value && !/^custom$/i.test(value)) {
      const parsed = parseRole(value);
      edit.jobStatus = "Custom";
      if (parsed) {
        edit.jobTitle = parsed.role;
        edit.company = parsed.company;
        lines.set("job", `Career is now ${parsed.role} at ${parsed.company}.`);
      } else {
        edit.jobTitle = value;
        lines.set("job", `Job title is now ${value}.`);
      }
    }
  }
  const education = labeledPhrase(clause, "highest education|education|school|college|university");
  if (education) {
    edit.education = education;
    lines.set("education", `Highest education is now ${education}.`);
  }
  const called = clause.match(/\bcall me\s+(.+)$/i);
  const name = called?.[1] ? clean(called[1]) : labeledPhrase(clause, "display name|my name");
  if (name) {
    edit.displayName = name;
    lines.set("name", `Name is now ${name}.`);
  }
  const nationality = labeledPhrase(clause, "nationality");
  if (nationality) {
    edit.nationality = nationality;
    lines.set("nationality", `Nationality is now ${nationality}.`);
  }
  const location = labeledPhrase(clause, "location|city");
  if (location) {
    edit.location = location;
    lines.set("location", `Location is now ${location}.`);
  }
  const birth = clause.match(/\b(?:birth date|birthday|date of birth)\b[^0-9]*(\d{4}-\d{2}-\d{2})/i);
  if (birth?.[1]) {
    edit.birthDate = birth[1];
    lines.set("birth", `Birth date is now ${birth[1]}.`);
  }
}

function labeledPhrase(clause: string, field: string) {
  const match = clause.match(new RegExp(`\\b(?:${field})\\b\\s*(?:to|as|is|:|-)\\s+(.+)$`, "i"));
  if (!match?.[1]) return null;
  const value = clean(match[1]);
  if (!value || /^\d/.test(value)) return null;
  return value;
}

function amountAfter(text: string, field: RegExp) {
  const match = text.match(field);
  if (!match || match.index == null) return null;
  const tail = text.slice(match.index + match[0].length);
  const amounts = [...tail.matchAll(new RegExp(MONEY_SOURCE, "gi"))];
  if (!amounts.length) return null;
  return bounded(Number(amounts[amounts.length - 1][1].replace(/,/g, "")));
}

function moneyIn(text: string) {
  const match = text.match(new RegExp(MONEY_SOURCE, "i"));
  if (!match?.[1]) return null;
  return bounded(Number(match[1].replace(/,/g, "")));
}

function bounded(value: number) {
  if (!Number.isFinite(value) || value < 0 || value > 1_000_000) return null;
  return roundMoney(value);
}

function phraseAfter(text: string, field: RegExp) {
  const match = text.match(field);
  if (!match || match.index == null) return null;
  let tail = text.slice(match.index + match[0].length).trim();
  tail = tail.replace(/^(?:to|as|is|:|-)\s+/i, "");
  tail = clean(tail);
  if (!tail || /^\d/.test(tail)) return null;
  return tail;
}

function clean(value: string) {
  return value.replace(/[.?!]+$/g, "").replace(/^(?:a|an)\s+/i, "").trim();
}

function expenseCategory(text: string): ExpenseCategory {
  if (/mtr|bus|taxi|uber|transport|octopus/i.test(text)) return "Transport";
  if (/friend|social|drinks|sushi|hotpot/i.test(text)) return "Social";
  if (/meal|lunch|dinner|coffee|breakfast|food|cafe|snack/i.test(text)) return "Meal";
  return "Other";
}

function memoryCategory(rule: string): MemoryCategory {
  if (/save|spend|hk\$|money|budget|floor/i.test(rule)) return "Financial Guardrails";
  if (/meal|food|eat|lunch|dinner|nutrition|cook/i.test(rule)) return "Nutrition & Habits";
  if (/sleep|tired|schedule|morning|evening|energy|prep/i.test(rule)) return "Energy & Schedule";
  return "Behavioral Patterns";
}

function findMemory(state: AppState, phrase: string) {
  const needle = phrase.toLowerCase();
  return state.memories.find((card) => card.rule.toLowerCase().includes(needle) || needle.includes(card.rule.toLowerCase().slice(0, 24)));
}

function mentionedCareer(clause: string, state: AppState) {
  const lower = clause.toLowerCase();
  return state.career.find(
    (item) => lower.includes(item.company.toLowerCase()) || (item.role.length > 4 && lower.includes(item.role.toLowerCase())),
  );
}

function findTimeline(state: AppState, phrase: string) {
  const needle = phrase.toLowerCase();
  if (needle.length < 2) return undefined;
  return state.timeline.find(
    (item) => item.title.toLowerCase().includes(needle) || needle.includes(item.title.toLowerCase()),
  );
}

function parseRole(value: string) {
  const at = value.match(/^(.*?)\s+at\s+(.+)$/i);
  if (!at) return null;
  const role = at[1].trim();
  const company = at[2].trim();
  if (!role || !company) return null;
  return { role, company };
}
