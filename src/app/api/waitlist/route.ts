import { supabaseAdminAnon } from "@/lib/supabase/server";
import { WAITLIST_STAGES } from "@/lib/types";

type Body = {
  email?: string;
  stage?: string;
  goal?: string;
};

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return Response.json({ ok: false, error: "Send an email and a stage." }, { status: 400 });
  }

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
