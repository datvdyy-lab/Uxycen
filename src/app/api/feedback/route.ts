import { supabaseAdminAnon } from "@/lib/supabase/server";
import { isDeveloperPhrase } from "@/lib/developer-phrase";
import type { FeedbackEntry } from "@/lib/feedback";

type Body = { message?: string };

export async function GET() {
  const supabase = supabaseAdminAnon();
  if (!supabase) return Response.json({ ok: true, items: [], source: "local" });
  const { data, error } = await supabase
    .from("feedback")
    .select("id, message, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error || !data) return Response.json({ ok: true, items: [], source: "local" });
  const items: FeedbackEntry[] = data
    .map((row) => ({
      id: String(row.id),
      message: String(row.message ?? ""),
      createdAt: typeof row.created_at === "string" ? row.created_at : new Date().toISOString(),
    }))
    .filter((item) => item.message.trim() && !isDeveloperPhrase(item.message));
  return Response.json({ ok: true, items, source: "supabase" }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return Response.json({ ok: false, error: "Send a feedback message." }, { status: 400 });
  }
  const message = body.message?.trim() ?? "";
  if (!message) return Response.json({ ok: false, error: "Write a short note." }, { status: 400 });
  if (message.length > 2000) return Response.json({ ok: false, error: "Keep feedback under 2,000 characters." }, { status: 400 });
  if (isDeveloperPhrase(message)) return Response.json({ ok: true, status: "ignored" });

  const supabase = supabaseAdminAnon();
  if (!supabase) return Response.json({ ok: true, status: "local" });
  const { data, error } = await supabase.from("feedback").insert({ message }).select("id, message, created_at").maybeSingle();
  if (error || !data) return Response.json({ ok: true, status: "local" });
  const item: FeedbackEntry = {
    id: String(data.id),
    message: String(data.message ?? message),
    createdAt: typeof data.created_at === "string" ? data.created_at : new Date().toISOString(),
  };
  return Response.json({ ok: true, status: "stored", item });
}
