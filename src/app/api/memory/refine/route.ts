import { normalizeCareerProfile } from "@/lib/career-profile";
import {
  composeNarrative,
  refineMemoryLocally,
  wordCount,
  type RefineKind,
} from "@/lib/memory-profile";
import type { MemoryCategory } from "@/lib/types";

const WORKERS_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
const CATEGORIES: MemoryCategory[] = [
  "Financial Guardrails",
  "Energy & Schedule",
  "Nutrition & Habits",
  "Behavioral Patterns",
];

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Memory could not be read." }, { status: 400 });
  }
  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const memories = Array.isArray(record.memories)
    ? record.memories.filter((item): item is string => typeof item === "string").slice(0, 12)
    : [];
  const kind: RefineKind = record.kind === "plan" ? "plan" : "chat";
  const signals = Number(record.signalsCount);
  const input = {
    name: text(record.name) || "They",
    location: text(record.location) || "Hong Kong",
    education: text(record.education),
    career: normalizeCareerProfile(record.career),
    memories,
    signal: text(record.signal).slice(0, 400),
    signalsCount: Number.isFinite(signals) ? signals : 0,
    kind,
  };
  const local = refineMemoryLocally(input);
  const ai = await tryWorkers(input, local.narrativeSummary);
  if (!ai) return Response.json(local);
  return Response.json({
    ...local,
    narrativeSummary: ai.narrativeSummary,
    card: ai.card ?? local.card,
  });
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

async function tryWorkers(
  input: Parameters<typeof refineMemoryLocally>[0],
  fallback: string,
): Promise<{ narrativeSummary: string; card: { category: MemoryCategory; rule: string; source: string } | null } | null> {
  try {
    const mod = (await import("cloudflare:workers")) as {
      env?: { AI?: { run: (model: string, body: Record<string, unknown>) => Promise<unknown> } };
    };
    const ai = mod.env?.AI;
    if (!ai || typeof ai.run !== "function") return null;
    const payload = await Promise.race([
      ai.run(WORKERS_MODEL, {
        messages: [
          {
            role: "system",
            content:
              "You write Uxycen's living memory. Reply with JSON only: {\"narrativeSummary\": string, \"card\": null or {\"category\": string, \"rule\": string}}. The summary is 200 to 250 words covering lifestyle, career goals, financial habits, schedule rhythms, and preferences. Do not invent salaries.",
          },
          {
            role: "user",
            content: JSON.stringify({
              name: input.name,
              location: input.location,
              education: input.education,
              career: input.career,
              memories: input.memories,
              signal: input.signal,
              draft: fallback,
            }),
          },
        ],
      }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 6000)),
    ]);
    const raw = textFrom(payload);
    if (!raw) return null;
    const parsed = JSON.parse(extractJson(raw)) as { narrativeSummary?: unknown; card?: unknown };
    const summary = text(parsed.narrativeSummary);
    if (wordCount(summary) < 80) return null;
    const fitted = composeNarrative({ ...input, signal: summary });
    const card = asCard(parsed.card);
    return { narrativeSummary: wordCount(summary) >= 180 && wordCount(summary) <= 270 ? trimWords(summary) : fitted, card };
  } catch {
    return null;
  }
}

function trimWords(summary: string) {
  const words = summary.trim().split(/\s+/);
  if (words.length <= 250) return words.join(" ");
  return words.slice(0, 250).join(" ").replace(/[,:;]$/, "") + ".";
}

function asCard(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const record = value as { category?: unknown; rule?: unknown };
  const rule = text(record.rule).slice(0, 280);
  if (!rule || !CATEGORIES.includes(record.category as MemoryCategory)) return null;
  return {
    category: record.category as MemoryCategory,
    rule,
    source: "Learned from Neptune",
  };
}

function extractJson(text: string) {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("json");
  return text.slice(start, end + 1);
}

function textFrom(payload: unknown) {
  if (typeof payload === "string") return payload;
  if (!payload || typeof payload !== "object") return "";
  const record = payload as { response?: unknown };
  return typeof record.response === "string" ? record.response : "";
}
