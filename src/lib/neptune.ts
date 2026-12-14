import type { JobMatch, Persona } from "@/lib/types";

export type ChatRole = "user" | "assistant";

export type ChatTurn = {
  role: ChatRole;
  content: string;
  jobs?: JobMatch[];
};

export type ChatAttachment = {
  name: string;
  text?: string;
  mediaType?: string;
  dataBase64?: string;
};

export function neptuneContext(input: {
  persona: Persona;
  memories: string[];
  today: string;
}) {
  const survey = input.persona.surveySkipped
    ? "They skipped the onboarding survey."
    : input.persona.survey
        .filter((item) => item.answer.trim())
        .map((item) => `${item.question} ${item.answer.trim()}`)
        .join("\n");
  return [
    `Name: ${input.persona.displayName}`,
    `Birth date: ${input.persona.birthDate || "unknown"}`,
    `Career: ${input.persona.career || input.persona.stage}`,
    `Education: ${input.persona.education || "unknown"}`,
    `Nationality: ${input.persona.nationality || "unknown"}`,
    `Location: ${input.persona.location || input.persona.city}`,
    survey ? `What they told Neptune:\n${survey}` : "",
    input.memories.length ? `Active memory:\n${input.memories.join("\n")}` : "",
    `Today: ${input.today}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export function isJobSearchAsk(message: string) {
  const text = message.trim();
  if (!/\b(jobs?|roles?|listings?|openings?|job matches)\b/i.test(text)) return false;
  return /\b(find|search|look|match|better|higher|upgrade|pay|salary|remote)\b/i.test(text);
}

export function localNeptuneReply(message: string, files: string[]) {
  const clean = message.replace(/\s+/g, " ").trim();
  const quote = clean.slice(0, 220) + (clean.length > 220 ? "…" : "");
  const heard = clean ? `I heard you: “${quote}”${/[.!?…]$/.test(quote) ? "" : "."}` : "I’m here.";
  const attached = files.length
    ? ` I have ${files.join(", ")} with this message, and I’ll keep that in view.`
    : "";
  return `${heard}${attached} Tell me what to change and I’ll update the account: safe to spend, a school, a job, a rule, or an expense. If you want the day re-balanced, you can still pitch it on Today and lock it in.`;
}
