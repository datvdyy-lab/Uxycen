import { isDeveloperPhrase, requestHasDeveloperAccess } from "@/lib/developer-phrase";
import { supabaseAdminAnon, supabaseServiceRole } from "@/lib/supabase/server";
import { WAITLIST_STAGES } from "@/lib/types";
import type { WaitlistEntry } from "@/lib/waitlist";

type Body = {
  email?: string;
  stage?: string;
  goal?: string;
};

function isPhraseBody(body: Body) {
  return [body.email, body.stage, body.goal].some((value) => typeof value === "string" && isDeveloperPhrase(value));
}

export async function GET(request: Request) {
  if (!requestHasDeveloperAccess(request)) {
    return Response.json({ ok: false, error: "Developer mode is required." }, { status: 401 });
  }
  const supabase = supabaseServiceRole();
  if (!supabase) return Response.json({ ok: true, items: [], source: "local" }, { headers: { "Cache-Control": "no-store" } });
  const { data, error } = await supabase
    .from("waitlist")
    .select("id, email, stage, goal, created_at")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error || !data) return Response.json({ ok: true, items: [], source: "local" }, { headers: { "Cache-Control": "no-store" } });
  const items: WaitlistEntry[] = data
    .map((row) => ({
      id: String(row.id),
      email: String(row.email ?? ""),
      stage: String(row.stage ?? ""),
      goal: typeof row.goal === "string" ? row.goal : "",
      createdAt: typeof row.created_at === "string" ? row.created_at : new Date().toISOString(),
    }))
    .filter((item) => item.email.trim() && !isDeveloperPhrase(item.email) && !isDeveloperPhrase(item.goal));
  return Response.json({ ok: true, items, source: "supabase" }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return Response.json({ ok: false, error: "Send an email and a stage." }, { status: 400 });
  }

  if (isPhraseBody(body)) return Response.json({ ok: true, status: "ignored" });

  const email = body.email?.trim().toLowerCase() ?? "";
  const stage = body.stage?.trim() ?? "";
  const goal = body.goal?.trim() ?? "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return Response.json({ ok: false, error: "Enter a valid email." }, { status: 400 });
  }
  if (!WAITLIST_STAGES.includes(stage as (typeof WAITLIST_STAGES)[number])) {
    return Response.json({ ok: false, error: "Choose your current stage." }, { status: 400 });
  }

  const supabase = supabaseAdminAnon();
  if (!supabase) {
    return Response.json({ ok: true, status: "local" });
  }

  const { error } = await supabase.from("waitlist").insert({
    email,
    stage,
    goal: goal || null,
  });

  if (!error) return Response.json({ ok: true, status: "joined" });
  if (error.code === "23505" || /duplicate/i.test(error.message)) {
    return Response.json({ ok: true, status: "duplicate" });
  }
  return Response.json({ ok: true, status: "local" });
}
