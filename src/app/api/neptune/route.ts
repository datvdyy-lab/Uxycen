import { consumeAiUsage, jsonWithUsage } from "@/lib/ai-usage";
import { QUOTA_NOTE } from "@/lib/ai-quota";
import { DEVELOPER_ACTIVATED_MESSAGE, isDeveloperPhrase } from "@/lib/developer-phrase";
import { localNeptuneReply, type ChatAttachment, type ChatTurn } from "@/lib/neptune";
import { negotiateLocally } from "@/lib/uxycen-engine";
import type { NegotiateInput } from "@/lib/types";

const WORKERS_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

type ChatBody = {
  messages?: ChatTurn[];
  attachments?: ChatAttachment[];
  context?: string;
  negotiate?: unknown;
};

export async function POST(request: Request) {
  let body: ChatBody;
  try {
    body = (await request.json()) as ChatBody;
  } catch {
    return Response.json({ error: "Neptune could not read that." }, { status: 400 });
  }
  const messages = Array.isArray(body.messages) ? body.messages.filter(isTurn).slice(-16) : [];
  if (!messages.length) return Response.json({ error: "Say something to Neptune." }, { status: 400 });
  const attachments = Array.isArray(body.attachments) ? body.attachments.slice(0, 4) : [];
  const context = typeof body.context === "string" ? body.context.slice(0, 6000) : "";
  const latest = messages[messages.length - 1]?.content ?? "";
  if (isDeveloperPhrase(latest)) {
    return Response.json({ reply: DEVELOPER_ACTIVATED_MESSAGE, engine: "local", limited: false });
  }
  const safeMessages = messages.filter((turn) => !isDeveloperPhrase(turn.content));
  if (!safeMessages.length) return Response.json({ error: "Say something to Neptune." }, { status: 400 });
  const names = attachments.map((file) => file.name).filter(Boolean);
  const quota = await consumeAiUsage(request);
  if (quota.usage.limited) {
    const negotiate = negotiateFrom(body.negotiate);
    const offer = negotiate ? negotiateLocally(negotiate) : null;
    const reply = offer
      ? `${offer.whatYouGet} ${offer.howRebalances} ${QUOTA_NOTE}`
      : `${localNeptuneReply(latest, names)} ${QUOTA_NOTE}`;
    return jsonWithUsage({ reply, engine: "Smart Engine", limited: true, usage: quota.usage }, quota.setCookie);
  }

  const gemini = await tryGemini(safeMessages, attachments, context);
  if (gemini) return jsonWithUsage({ reply: gemini, engine: "Gemini", limited: false, usage: quota.usage }, quota.setCookie);
  const workers = await tryWorkers(safeMessages, attachments, context);
  if (workers) return jsonWithUsage({ reply: workers, engine: "Workers AI", limited: false, usage: quota.usage }, quota.setCookie);
  return jsonWithUsage(
    {
      reply: localNeptuneReply(safeMessages[safeMessages.length - 1]?.content ?? latest, names),
      engine: "Smart Engine",
      limited: false,
      usage: quota.usage,
    },
    quota.setCookie,
  );
}

function negotiateFrom(value: unknown): NegotiateInput | null {
  if (!value || typeof value !== "object") return null;
  const record = value as NegotiateInput;
  if (typeof record.pitch !== "string" || !record.budget) return null;
  return record;
}

function isTurn(value: unknown): value is ChatTurn {
  if (!value || typeof value !== "object") return false;
  const record = value as ChatTurn;
  return (record.role === "user" || record.role === "assistant") && typeof record.content === "string";
}

function fileNotes(attachments: ChatAttachment[]) {
  return attachments
    .map((file) => {
      const text = file.text?.slice(0, 4000);
      return text ? `File ${file.name}:\n${text}` : `File ${file.name} was attached.`;
    })
    .join("\n\n");
}

async function tryGemini(messages: ChatTurn[], attachments: ChatAttachment[], context: string) {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return null;
  const latest = messages[messages.length - 1];
  const parts: Array<Record<string, unknown>> = [
    {
      text: [
        "You are Neptune, the assistant inside Uxycen. Speak warmly, in plain sentences, with no jargon and no hidden rules.",
        "You help with the day: career, money, meals, and memory the person can edit.",
        "Do not invent balances. If you do not know a number, say so.",
        context ? `About this person:\n${context}` : "",
        fileNotes(attachments),
        "Conversation:",
        messages
          .slice(0, -1)
          .map((turn) => `${turn.role === "user" ? "Person" : "Neptune"}: ${turn.content}`)
          .join("\n"),
        `Person: ${latest?.content ?? ""}`,
      ]
        .filter(Boolean)
        .join("\n\n"),
    },
  ];
  for (const file of attachments) {
    if (file.dataBase64 && file.mediaType?.startsWith("image/")) {
      parts.push({ inline_data: { mime_type: file.mediaType, data: file.dataBase64 } });
    }
  }
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${key}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          contents: [{ role: "user", parts }],
          generationConfig: { temperature: 0.6 },
        }),
      },
    );
    if (!response.ok) return null;
    const payload = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("").trim();
    return text || null;
  } catch {
    return null;
  }
}

async function tryWorkers(messages: ChatTurn[], attachments: ChatAttachment[], context: string) {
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
            content: `You are Neptune, the assistant inside Uxycen. Be warm and specific. ${context}`,
          },
          ...messages.map((turn) => ({ role: turn.role, content: turn.content })),
          ...(attachments.length
            ? [{ role: "user", content: fileNotes(attachments) }]
            : []),
        ],
      }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 8000)),
    ]);
    if (!payload || typeof payload !== "object") return null;
    const record = payload as { response?: string };
    return record.response?.trim() || null;
  } catch {
    return null;
  }
}
