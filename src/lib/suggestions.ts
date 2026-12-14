import { hkd } from "@/lib/format";
import { jobKey, rankListings, type Listing, type ScoreInput } from "@/lib/jobs";
import type { NeptuneNotification } from "@/lib/types";

const QUESTIONS = [
  "Is the target salary still the minimum you would move for, or has that number changed?",
  "Which matters more this month: a higher salary, a closer role match, or fewer days in an office?",
  "What should Neptune protect this week: the savings floor, a deadline, or the evening cutoff?",
];

export function buildNotification(input: {
  score: ScoreInput;
  listings: Listing[];
  existingCount: number;
  knownUrls: string[];
  remainingToday?: number | null;
  nextTask?: string;
}): NeptuneNotification {
  const kind = (["job_match", "question", "reminder"] as const)[Math.abs(input.existingCount) % 3];
  const known = new Set(input.knownUrls.map((url) => url.trim().toLowerCase()).filter(Boolean));
  if (kind === "job_match") {
    const fresh = rankListings(input.listings, input.score).find((job) => job.score >= 22 && !known.has(jobKey(job)));
    if (fresh) {
      return {
        id: crypto.randomUUID(),
        type: "job_match",
        title: fresh.title,
        body: `${fresh.company} · ${fresh.why}`,
        actionPayload: {
          url: fresh.url,
          company: fresh.company,
          role: fresh.title,
          location: fresh.location,
          salaryLabel: fresh.salaryLabel,
          why: fresh.why,
          upgrade: fresh.upgrade,
          workMode: fresh.workMode,
          key: jobKey(fresh),
        },
        isRead: false,
        createdAt: new Date().toISOString(),
      };
    }
  }
  if (kind === "reminder") return reminder(input.remainingToday, input.nextTask);
  return question(input.existingCount, input.score);
}

function question(count: number, score: ScoreInput): NeptuneNotification {
  const target = score.targetMonthly > 0 ? ` Your current target is ${hkd(score.targetMonthly)} a month.` : "";
  const prompt = `${QUESTIONS[Math.abs(count) % QUESTIONS.length]}${target}`;
  return {
    id: crypto.randomUUID(),
    type: "question",
    title: "A question from Neptune",
    body: prompt,
    actionPayload: { prompt },
    isRead: false,
    createdAt: new Date().toISOString(),
  };
}

function reminder(remainingToday?: number | null, nextTask?: string): NeptuneNotification {
  const tight = typeof remainingToday === "number" && remainingToday < 40;
  if (tight) {
    return {
      id: crypto.randomUUID(),
      type: "reminder",
      title: "Budget check",
      body: `About ${hkd(remainingToday)} is left in today's safe-to-spend. Log anything still in cash so tomorrow's cap stays honest.`,
      actionPayload: { kind: "budget" },
      isRead: false,
      createdAt: new Date().toISOString(),
    };
  }
  const task = nextTask?.trim();
  return {
    id: crypto.randomUUID(),
    type: "reminder",
    title: task ? "Schedule check" : "Budget check",
    body: task
      ? `${task} is still open on the timeline. Block it before the day fills up.`
      : "No open task is on the timeline. A short focus block tomorrow morning would keep the week from drifting.",
    actionPayload: { kind: task ? "schedule" : "budget" },
    isRead: false,
    createdAt: new Date().toISOString(),
  };
}
