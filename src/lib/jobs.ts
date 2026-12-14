import { monthlyAmount, salaryLabel } from "@/lib/career-profile";
import { hkd, roundMoney } from "@/lib/format";
import type { CareerProfile, JobMatch, JobSource, JobUpgrade, WorkMode } from "@/lib/types";

export type Listing = {
  id: string;
  title: string;
  company: string;
  location: string;
  url: string;
  salaryLabel: string | null;
  salaryMonthly: number | null;
  workMode: WorkMode;
  description: string;
  source: JobSource;
};

export type ScoreInput = {
  keywords: string;
  currentTitle: string;
  memories: string[];
  currentMonthly: number;
  targetMonthly: number;
  workMode: WorkMode;
};

const STOP = new Set(["the", "and", "for", "with", "you", "your", "from", "that", "this", "job", "role", "hong", "kong"]);

export function scoreInputFromProfile(profile: CareerProfile, memories: string[]): ScoreInput {
  return {
    keywords: profile.roleKeywords,
    currentTitle: profile.currentJobTitle,
    memories,
    currentMonthly: monthlyAmount(profile.currentSalary, profile.currentSalaryPeriod),
    targetMonthly: monthlyAmount(profile.targetSalary, profile.targetSalaryPeriod),
    workMode: profile.workMode,
  };
}

export function jobKey(job: { url?: string; company: string; title: string }) {
  const url = job.url?.trim();
  if (url) return url.toLowerCase();
  return `${job.company}|${job.title}`.trim().toLowerCase();
}

function tokens(text: string) {
  return text
    .toLowerCase()
    .split(/[^a-z0-9+#]+/)
    .filter((token) => token.length > 2 && !STOP.has(token));
}

function hashId(value: string) {
  let hash = 0;
  for (const char of value) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return `job-${hash.toString(16)}`;
}

function parseSalary(text: string | null | undefined) {
  if (!text?.trim()) return { monthly: null as number | null, label: null as string | null };
  const label = text.replace(/\s+/g, " ").trim().slice(0, 80);
  const numbers = [...label.matchAll(/(\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?/g)].map((match) =>
    Number(match[0].replace(/,/g, "")),
  );
  if (!numbers.length) return { monthly: null, label };
  const low = Math.min(...numbers);
  const high = Math.max(...numbers);
  const mid = numbers.length >= 2 ? (low + high) / 2 : high;
  const yearly = /year|annual|p\.?a\.|\/yr/i.test(label) || mid >= 90000;
  const usd = /(\$|usd)/i.test(label) && !/hk\$|hkd/i.test(label);
  let monthly = yearly ? mid / 12 : mid;
  if (usd) monthly *= 7.8;
  if (monthly < 4000 || monthly > 200000) return { monthly: null, label };
  return { monthly: Math.round(monthly), label };
}

function inferWorkMode(location: string, remote: boolean, title: string): WorkMode | null {
  const blob = `${location} ${title}`;
  if (/hybrid/i.test(blob)) return "Hybrid";
  if (remote || /\bremote\b/i.test(blob)) return "Remote";
  if (/hong kong|\bhk\b|central|kowloon|kwun tong/i.test(blob)) return "Hong Kong";
  return null;
}

function asRecord(value: unknown) {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

function asText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function rowsOf(payload: unknown) {
  if (Array.isArray(payload)) return payload;
  const record = asRecord(payload);
  if (!record) return [];
  if (Array.isArray(record.jobs)) return record.jobs;
  if (Array.isArray(record.data)) return record.data;
  return [];
}

function listingFrom(row: unknown, source: Exclude<JobSource, "curated">): Listing | null {
  const record = asRecord(row);
  if (!record) return null;
  const title = asText(record.title) || asText(record.name);
  const company = asText(record.company_name) || asText(record.company);
  const url = asText(record.url);
  if (!title || !company || !url.startsWith("http")) return null;
  const location =
    asText(record.candidate_required_location) || asText(record.location) || (source === "remotive" ? "Remote" : "");
  const remote = record.remote === true || source === "remotive" || /\bremote\b/i.test(`${location} ${title}`);
  const workMode = inferWorkMode(location, remote, title);
  if (!workMode) return null;
  const salary = parseSalary(asText(record.salary) || null);
  const salaryLabel = salary.monthly ? salary.label : null;
  const tags = Array.isArray(record.tags) ? record.tags.filter((tag) => typeof tag === "string").join(" ") : "";
  const description = `${asText(record.description)} ${asText(record.category)} ${asText(record.job_type)} ${tags}`
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 500);
  return {
    id: hashId(url),
    title: title.slice(0, 120),
    company: company.slice(0, 80),
    location: location.slice(0, 80) || "Remote",
    url,
    salaryLabel,
    salaryMonthly: salary.monthly,
    workMode,
    description,
    source,
  };
}

async function fetchListings(url: string, source: Exclude<JobSource, "curated">) {
  const response = await fetch(url, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(6500),
  });
  if (!response.ok) throw new Error(String(response.status));
  const payload = (await response.json()) as unknown;
  return rowsOf(payload)
    .slice(0, 40)
    .map((row) => listingFrom(row, source))
    .filter((row): row is Listing => Boolean(row));
}

export async function collectListings(query: string): Promise<{ listings: Listing[]; degraded: boolean }> {
  const search = encodeURIComponent(query.trim() || "software");
  const [remotive, arbeitnow] = await Promise.allSettled([
    fetchListings(`https://remotive.com/api/remote-jobs?search=${search}&limit=40`, "remotive"),
    fetchListings("https://www.arbeitnow.com/api/job-board-api", "arbeitnow"),
  ]);
  const listings: Listing[] = [];
  if (remotive.status === "fulfilled") listings.push(...remotive.value);
  if (arbeitnow.status === "fulfilled") listings.push(...arbeitnow.value);
  const seen = new Set<string>();
  const unique = listings.filter((job) => {
    const key = jobKey(job);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { listings: unique, degraded: unique.length === 0 };
}

export function curatedListings(): Listing[] {
  const rows: Array<Omit<Listing, "id" | "salaryMonthly" | "salaryLabel"> & { salary: string }> = [
    {
      title: "Junior Full-Stack Developer",
      company: "North Point Labs",
      location: "Hong Kong",
      url: "",
      workMode: "Hybrid",
      description: "TypeScript, React, and a Hong Kong product team. Hybrid three days in North Point.",
      source: "curated",
      salary: "HK$32,000 per month",
    },
    {
      title: "Graduate Software Engineer",
      company: "Harbour Grid",
      location: "Hong Kong",
      url: "",
      workMode: "Hong Kong",
      description: "Graduate software engineer rotation across payments and internal tools.",
      source: "curated",
      salary: "HK$26,000 per month",
    },
    {
      title: "Product Analyst",
      company: "Lantern Pay",
      location: "Hong Kong",
      url: "",
      workMode: "Hybrid",
      description: "Product analyst for a consumer payments app. SQL and a clear written brief.",
      source: "curated",
      salary: "HK$30,000 per month",
    },
    {
      title: "Backend Engineer",
      company: "Kite Systems",
      location: "Remote",
      url: "",
      workMode: "Remote",
      description: "Remote backend engineer. APIs, Postgres, and overlap with Hong Kong hours.",
      source: "curated",
      salary: "USD $72,000 per year",
    },
    {
      title: "Frontend Engineer",
      company: "Paperplane",
      location: "Remote",
      url: "",
      workMode: "Remote",
      description: "Remote frontend engineer. React, accessible UI, and async collaboration.",
      source: "curated",
      salary: "HK$36,000 per month",
    },
    {
      title: "Data Analyst",
      company: "Kwun Tong Metrics",
      location: "Kwun Tong",
      url: "",
      workMode: "Hong Kong",
      description: "Data analyst on site in Kwun Tong. Dashboards and a weekly stakeholder review.",
      source: "curated",
      salary: "HK$24,000 per month",
    },
    {
      title: "DevOps Trainee",
      company: "Night Ferry",
      location: "Remote",
      url: "",
      workMode: "Remote",
      description: "Remote trainee role covering deploys, logs, and a calm on-call shadow.",
      source: "curated",
      salary: "HK$29,000 per month",
    },
    {
      title: "Associate Consultant",
      company: "Central Bridge",
      location: "Central",
      url: "",
      workMode: "Hong Kong",
      description: "Associate consultant in Central. Client notes, workshops, and long office days.",
      source: "curated",
      salary: "HK$22,000 per month",
    },
  ];
  return rows.map((row) => {
    const salary = parseSalary(row.salary);
    return {
      id: hashId(`${row.company}|${row.title}`),
      title: row.title,
      company: row.company,
      location: row.location,
      url: "",
      salaryLabel: salary.label,
      salaryMonthly: salary.monthly,
      workMode: row.workMode,
      description: row.description,
      source: row.source,
    };
  });
}

function whyFor(upgrade: JobUpgrade, job: Listing, input: ScoreInput, matched: string[]) {
  if (upgrade === "compensation" && job.salaryMonthly) {
    if (input.targetMonthly && job.salaryMonthly >= input.targetMonthly) {
      return `Listed pay is about ${hkd(job.salaryMonthly)} a month, ${hkd(roundMoney(job.salaryMonthly - input.targetMonthly))} above your ${hkd(input.targetMonthly)} target.`;
    }
    if (input.currentMonthly && job.salaryMonthly > input.currentMonthly) {
      return `About ${hkd(job.salaryMonthly)} a month, ${hkd(roundMoney(job.salaryMonthly - input.currentMonthly))} higher than current pay.`;
    }
  }
  if (upgrade === "remote flexibility") {
    return `Remote flexibility beats a fixed ${input.workMode} week and takes the commute off the calendar.`;
  }
  if (matched.length) {
    return `Role fit: the listing overlaps ${matched.slice(0, 3).join(", ")} from your keywords and memory.`;
  }
  if (input.workMode === "Hong Kong" && /hong kong|central|kwun tong/i.test(job.location)) {
    return "Based in Hong Kong, so the office fits the city you want to work in.";
  }
  return "A nearby step up from the roles already in your pipeline.";
}

const GENERIC_ROLE = new Set(["engineer", "developer", "manager", "specialist", "associate"]);

export function rankListings(listings: Listing[], input: ScoreInput): JobMatch[] {
  const roleWords = [...new Set(tokens(`${input.keywords} ${input.currentTitle}`))];
  const memoryWords = [...new Set(tokens(input.memories.join(" ")))].filter((token) => !roleWords.includes(token));
  return listings
    .map((job) => {
      const hay = new Set(tokens(`${job.title} ${job.company} ${job.location} ${job.description}`));
      const matched = roleWords.filter((token) => hay.has(token));
      const titleTokens = tokens(job.title);
      const titleHits = roleWords.filter((token) => titleTokens.includes(token));
      const specificTitle = titleHits.filter((token) => !GENERIC_ROLE.has(token));
      const memoryHits = memoryWords.filter((token) => hay.has(token));
      const relevant = !roleWords.length || specificTitle.length > 0 || titleHits.length >= 2;
      const fit = roleWords.length ? matched.length / Math.min(roleWords.length, 6) : 0.35;
      let score = relevant ? Math.round(fit * 60) + titleHits.length * 12 + Math.min(memoryHits.length, 3) * 3 : 5;
      const senior = /\b(senior|staff|principal|director|head of|tech lead|\blead\b)\b/i.test(job.title);
      const wantsSenior = roleWords.some((token) => ["senior", "staff", "principal", "lead", "director"].includes(token));
      if (relevant && senior && !wantsSenior) score -= 24;
      let upgrade: JobUpgrade = "role fit";
      if (relevant && job.salaryMonthly && input.targetMonthly && job.salaryMonthly >= input.targetMonthly) {
        score += 32;
        upgrade = "compensation";
      } else if (relevant && job.salaryMonthly && input.currentMonthly && job.salaryMonthly > input.currentMonthly + 500) {
        score += 18;
        upgrade = "compensation";
      }
      if (relevant && input.workMode === "Remote" && job.workMode === "Remote") {
        score += 22;
        if (upgrade !== "compensation") upgrade = "remote flexibility";
      } else if (relevant && input.workMode === "Hybrid" && job.workMode === "Hybrid") {
        score += 14;
      } else if (relevant && input.workMode === "Hybrid" && job.workMode === "Remote") {
        score += 8;
        if (upgrade === "role fit") upgrade = "remote flexibility";
      } else if (relevant && input.workMode === "Hong Kong" && job.workMode === "Hong Kong") {
        score += 16;
      }
      if (relevant && /hong kong/i.test(job.location)) score += 8;
      if (relevant && job.source !== "curated") score += 4;
      return {
        id: job.id,
        title: job.title,
        company: job.company,
        location: job.location,
        url: job.url,
        salaryLabel: job.salaryLabel ?? (job.salaryMonthly ? salaryLabel(job.salaryMonthly, "month") : null),
        salaryMonthly: job.salaryMonthly,
        workMode: job.workMode,
        score: Math.max(0, Math.min(100, score)),
        upgrade,
        why: whyFor(upgrade, job, input, matched),
        source: job.source,
      } satisfies JobMatch;
    })
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
}

export async function searchJobs(input: ScoreInput) {
  const query = input.keywords.split(",")[0]?.trim() || input.currentTitle.trim() || "software engineer";
  let collected = await collectListings(query);
  if (!collected.listings.length && query.toLowerCase() !== "software") {
    const broad = await collectListings("software");
    collected = {
      listings: broad.listings,
      degraded: collected.degraded && broad.degraded,
    };
  }
  const live = rankListings(collected.listings, input).filter((job) => job.score >= 22);
  if (live.length) return { jobs: live.slice(0, 6), degraded: false };
  const fallback = rankListings(curatedListings(), input).filter((job) => job.score >= 22);
  return { jobs: fallback.slice(0, 6), degraded: true };
}
