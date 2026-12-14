import { salaryLabel, upliftText } from "@/lib/career-profile";
import type { CareerProfile, MemoryCategory, MemoryProfile } from "@/lib/types";

export type RefineKind = "chat" | "plan";

export type NarrativeInput = {
  name: string;
  location: string;
  education: string;
  career: CareerProfile;
  memories: string[];
  signal?: string;
};

const MIN_WORDS = 200;
const MAX_WORDS = 250;

export function wordCount(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function calibrationFromSignals(signals: number) {
  const safe = Number.isFinite(signals) ? Math.max(0, Math.round(signals)) : 0;
  return Math.max(0, Math.min(100, 15 + Math.round(safe * 2.1)));
}

export function emptyMemoryProfile(): MemoryProfile {
  return { narrativeSummary: "", calibrationScore: 15, signalsCount: 0 };
}

export function normalizeMemoryProfile(value: unknown): MemoryProfile {
  if (!value || typeof value !== "object") return emptyMemoryProfile();
  const record = value as Partial<MemoryProfile>;
  const signals = Number(record.signalsCount);
  const signalsCount = Number.isFinite(signals) && signals >= 0 ? Math.round(signals) : 0;
  const score = Number(record.calibrationScore);
  const calibrationScore = Number.isFinite(score)
    ? Math.max(0, Math.min(100, Math.round(score)))
    : calibrationFromSignals(signalsCount);
  return {
    narrativeSummary: typeof record.narrativeSummary === "string" ? record.narrativeSummary : "",
    calibrationScore,
    signalsCount,
  };
}

function sentencesOf(text: string) {
  return text
    .split(/(?<=[.])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

function fitNarrative(core: string, extras: string[]) {
  const sentences = sentencesOf(core);
  let cursor = 0;
  while (wordCount(sentences.join(" ")) < MIN_WORDS && cursor < extras.length) {
    sentences.push(extras[cursor]);
    cursor += 1;
  }
  while (wordCount(sentences.join(" ")) > MAX_WORDS && sentences.length > 6) {
    sentences.pop();
  }
  let text = sentences.join(" ").replace(/\s+/g, " ").trim();
  if (wordCount(text) < MIN_WORDS) {
    text = `${text} Neptune keeps the savings floor intact, leaves hard interview times where they are, and only moves prep when the person asks.`.replace(
      /\s+/g,
      " ",
    );
  }
  const trimmed = sentencesOf(text);
  while (wordCount(trimmed.join(" ")) > MAX_WORDS && trimmed.length > 6) trimmed.pop();
  return trimmed.join(" ").replace(/\s+/g, " ").trim();
}

function memorySentence(memories: string[]) {
  const useful = memories.map((rule) => rule.trim()).filter((rule) => rule.length > 12).slice(0, 2);
  if (!useful.length) return "No standing rule is pinned yet, so Neptune is still listening for the first durable preference.";
  return useful.join(" ");
}

function employmentPhrase(career: CareerProfile) {
  if (career.employmentStatus === "Currently Employed") {
    return career.currentJobTitle.trim()
      ? `work as ${career.currentJobTitle.trim()}`
      : "a current job they want to grow past";
  }
  return career.currentJobTitle.trim()
    ? `the search for a first role, with ${career.currentJobTitle.trim()} as the shape of the work`
    : "the search for a first role after study";
}

export function composeNarrative(input: NarrativeInput) {
  const name = input.name.trim() || "They";
  const location = input.location.trim() || "Hong Kong";
  const keywords = input.career.roleKeywords.trim() || input.career.currentJobTitle.trim() || "a stronger next role";
  const current = salaryLabel(input.career.currentSalary, input.career.currentSalaryPeriod);
  const target = salaryLabel(input.career.targetSalary, input.career.targetSalaryPeriod);
  const education = input.education.trim();
  const core = [
    `${name} is building a life in ${location} around ${employmentPhrase(input.career)}, a protected savings floor, and a day that still has room for a real meal.`,
    "Mornings are for deep work before 11:00, when focus is cheapest.",
    "Afternoons hold interviews, applications, and one portfolio block rather than a stack of half-finished tasks.",
    "After 20:00, heavy writing moves to the next morning instead of being forced through tired.",
    "Interview days want a balanced meal near the MTR, not a long sit-down that eats the prep window.",
    `The career aim is ${keywords}.`,
    `Work mode is ${input.career.workMode}.`,
    `Current salary is ${current}, and the target minimum is ${target}.`,
    upliftText(input.career),
    "A listing counts as an upgrade when the pay, the role fit, or the remote terms clearly beat that baseline.",
    "Roles already in the pipeline stay visible, a hard interview time does not move, and prep can.",
    "Money habits stay explicit.",
    "Monthly income, fixed costs, and the savings floor come out before any discretionary pool.",
    "Social dinners are welcome when tomorrow's safe-to-spend absorbs the difference.",
    "Quick grabs are for tight transfers only, and cafe lunches get logged so today's cap stays honest.",
    "The savings floor is not a suggestion.",
    `Preferences Neptune should keep: ${memorySentence(input.memories)}`,
    `The weekday rhythm is one deep block, one real meal, and a pipeline that advances only when a task is actually done.`,
    education ? `${education} is the education already on the account.` : "",
    "Notes from chat, a logged expense, a salary change, or a locked plan each add a signal.",
    "Calibration starts cautious for a new account and rises gradually as those signals accumulate.",
    `The summary stays editable, so a correction from ${name} wins until the next refinement.`,
  ]
    .filter(Boolean)
    .join(" ");
  const extras = [
    `${name} wants Hong Kong numbers in HK$, not a vague sense of being careful.`,
    "Schedule changes should name the clock time they land on, so tomorrow is obvious.",
    "A better job is one Neptune can explain in a sentence: more pay, a closer role, or fewer days tied to an office.",
    "Meals on interview days stay simple and near the station so energy is left for the conversation.",
    "The memory bank should stay short enough to edit on a phone, with one rule per card.",
  ];
  return fitNarrative(core, extras);
}

function preferenceRule(signal: string, kind: RefineKind) {
  if (kind === "plan") return null;
  const text = signal.replace(/\s+/g, " ").trim();
  if (text.length < 24 || text.length > 280) return null;
  if (!/\b(prefer|always|never|i want|i need|keep|protect|don't|do not|salary|hk\$|before \d|after \d|remote|hybrid)\b/i.test(text)) {
    return null;
  }
  return text;
}

function categoryFor(rule: string): MemoryCategory {
  if (/\b(hk\$|salary|spend|save|money|budget)\b/i.test(rule)) return "Financial Guardrails";
  if (/\b(morning|evening|before|after|schedule|interview)\b/i.test(rule)) return "Energy & Schedule";
  if (/\b(meal|lunch|dinner|eat|food)\b/i.test(rule)) return "Nutrition & Habits";
  return "Behavioral Patterns";
}

export function refineMemoryLocally(input: NarrativeInput & { signalsCount: number; kind: RefineKind }) {
  const signalsCount = Math.max(0, Math.round(input.signalsCount)) + 1;
  const rule = preferenceRule(input.signal ?? "", input.kind);
  const narrative = composeNarrative({
    ...input,
    memories: rule ? [...input.memories, rule] : input.memories,
    signal: input.signal,
  });
  return {
    narrativeSummary: narrative,
    calibrationScore: calibrationFromSignals(signalsCount),
    signalsCount,
    card: rule
      ? {
          category: categoryFor(rule),
          rule,
          source: input.kind === "plan" ? "Learned from a locked plan" : "Learned from Neptune",
        }
      : null,
  };
}

export function similarRule(existing: string[], rule: string) {
  const key = rule.slice(0, 48).toLowerCase();
  return existing.some((item) => item.slice(0, 48).toLowerCase() === key);
}
