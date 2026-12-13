import { negotiateLocally, protectResult } from "@/lib/uxycen-engine";
import type {
  EngineName,
  NegotiateInput,
  NegotiatePatch,
  NegotiateResult,
  TimelineKind,
} from "@/lib/types";

const WORKERS_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

export async function POST(request: Request) {
  let input: NegotiateInput;
  try {
    input = (await request.json()) as NegotiateInput;
  } catch {
    return Response.json({ error: "Pitch could not be read." }, { status: 400 });
  }
  if (!input?.pitch || typeof input.pitch !== "string" || !input.budget) {
    return Response.json({ error: "Add a pitch and the current plan." }, { status: 400 });
  }
  if (input.pitch.length > 2000) {
    return Response.json({ error: "Keep the pitch under 2,000 characters." }, { status: 400 });
  }

  const gemini = await tryGemini(input);
  if (gemini) return Response.json(gemini);
  const workers = await tryWorkers(input);
  if (workers) return Response.json(workers);
  return Response.json(negotiateLocally(input));
}

async function tryGemini(input: NegotiateInput): Promise<NegotiateResult | null> {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return null;
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${key}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(6000),
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: promptFor(input) }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.3,
          },
        }),
      },
    );
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
    return acceptModel(text, "Gemini", input);
  } catch {
    return null;
  }
}

async function tryWorkers(input: NegotiateInput): Promise<NegotiateResult | null> {
  try {
    const mod = (await import("cloudflare:workers")) as {
      env?: {
        AI?: {
          run: (model: string, body: Record<string, unknown>) => Promise<unknown>;
        };
      };
    };
    const ai = mod.env?.AI;
    if (!ai || typeof ai.run !== "function") return null;
    const payload = await withTimeout(
      ai.run(WORKERS_MODEL, {
        messages: [
          {
            role: "system",
            content:
              "You are Neptune, the assistant inside Uxycen. Reply with JSON only. Keep the savings floor intact and hard deadlines safe. Be specific about HK$ amounts.",
          },
          { role: "user", content: promptFor(input) },
        ],
      }),
      8000,
    );
    return acceptModel(textFrom(payload), "Workers AI", input);
  } catch {
    return null;
  }
}

function acceptModel(text: string, engine: EngineName, input: NegotiateInput) {
  if (!text.trim()) return null;
  try {
    const parsed = normalize(JSON.parse(extractJson(text)), engine);
    if (!parsed) return null;
    return protectResult(parsed, input);
  } catch {
    return null;
  }
}

function promptFor(input: NegotiateInput) {
  return `Negotiate this day for a Hong Kong fresh graduate. Return JSON with keys whatYouGet (string), howRebalances (string), and patch.

patch shape:
{
  "tomorrowCapDelta": number,
  "expense": null or { "title": string, "amount": number, "category": "Meal"|"Transport"|"Social"|"Other", "nutrition": "Balanced"|"Quick Grab"|"Indulgent"|null },
  "timelineOps": array of { "op":"move","id":string,"at":ISO } or { "op":"add","title":string,"at":ISO,"kind":"career"|"focus"|"meal"|"social","detail":string } or { "op":"complete","id":string },
  "memory": null or { "category": "Financial Guardrails"|"Energy & Schedule"|"Nutrition & Habits"|"Behavioral Patterns", "rule": string, "source": string }
}

Rules:
- Savings floor stays intact. Never spend the protected savings.
- Hard interview times are not moved. Prep and portfolio tasks may move.
- howRebalances must name tomorrow's safe-to-spend in HK$ before and after.
- Use the numbers in the state. Do not invent a different income.

Pitch: ${input.pitch}

State: ${JSON.stringify({
    budget: input.budget,
    timeline: input.timeline,
    memory: input.memory?.filter((card) => card.active),
    vibes: input.vibes,
  })}`;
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
  const record = payload as Record<string, unknown>;
  if (typeof record.response === "string") return record.response;
  if (record.result && typeof record.result === "object") {
    const nested = record.result as Record<string, unknown>;
    if (typeof nested.response === "string") return nested.response;
  }
  return "";
}

function normalize(raw: unknown, engine: EngineName): NegotiateResult | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const whatYouGet = asString(record.whatYouGet);
  const howRebalances = asString(record.howRebalances);
  if (!whatYouGet || !howRebalances) return null;
  const patchRecord =
    record.patch && typeof record.patch === "object"
      ? (record.patch as Record<string, unknown>)
      : record;
  const patch: NegotiatePatch = {
    tomorrowCapDelta: asNumber(patchRecord.tomorrowCapDelta),
    expense: asExpense(patchRecord.expense),
    timelineOps: asOps(patchRecord.timelineOps),
    memory: asMemory(patchRecord.memory),
  };
  return {
    engine,
    whatYouGet,
    howRebalances,
    guardrails: { savings: "", deadlines: "" },
    patch,
  };
}

function asExpense(value: unknown): NegotiatePatch["expense"] {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const title = asString(record.title);
  const amount = asNumber(record.amount);
  const category = record.category;
  const nutrition = record.nutrition;
  const categories = ["Meal", "Transport", "Social", "Other"] as const;
  const nutritionOptions = ["Balanced", "Quick Grab", "Indulgent"] as const;
  if (!title || amount <= 0) return null;
  if (!categories.includes(category as (typeof categories)[number])) return null;
  return {
    title,
    amount,
    category: category as (typeof categories)[number],
    nutrition:
      nutrition == null
        ? null
        : nutritionOptions.includes(nutrition as (typeof nutritionOptions)[number])
          ? (nutrition as (typeof nutritionOptions)[number])
          : null,
  };
}

function asOps(value: unknown): NegotiatePatch["timelineOps"] {
  if (!Array.isArray(value)) return [];
  const kinds: TimelineKind[] = ["career", "focus", "meal", "social"];
  const ops: NegotiatePatch["timelineOps"] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    if (record.op === "complete" && typeof record.id === "string") {
      ops.push({ op: "complete", id: record.id });
    } else if (record.op === "move" && typeof record.id === "string" && typeof record.at === "string") {
      ops.push({ op: "move", id: record.id, at: record.at, detail: asString(record.detail) || undefined });
    } else if (
      record.op === "add" &&
      typeof record.title === "string" &&
      typeof record.at === "string" &&
      kinds.includes(record.kind as TimelineKind)
    ) {
      ops.push({
        op: "add",
        title: record.title,
        at: record.at,
        kind: record.kind as TimelineKind,
        detail: asString(record.detail) || undefined,
      });
    }
  }
  return ops;
}

function asMemory(value: unknown): NegotiatePatch["memory"] {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const categories = [
    "Financial Guardrails",
    "Energy & Schedule",
    "Nutrition & Habits",
    "Behavioral Patterns",
  ] as const;
  const rule = asString(record.rule);
  if (!rule || !categories.includes(record.category as (typeof categories)[number])) return null;
  return {
    category: record.category as (typeof categories)[number],
    rule,
    source: asString(record.source) || "Learned from negotiation",
  };
}

function asString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function asNumber(value: unknown) {
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : 0;
}

function withTimeout<T>(promise: Promise<T>, ms: number) {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("timeout")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}
