import { LOCKDOWN_COOKIE } from "@/lib/lockdown";
import { passwordMatches } from "@/lib/lockdown-password";
import { lockdownCookie, lockdownEndsFromNow, readLockdownState, writeLockdown } from "@/lib/lockdown-server";

function cookieHeader(request: Request) {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    if (part.slice(0, index).trim() !== LOCKDOWN_COOKIE) continue;
    return part.slice(index + 1).trim();
  }
  return null;
}

export async function GET(request: Request) {
  const state = await readLockdownState(cookieHeader(request));
  return Response.json(
    { ok: true, active: state.active, authoritative: state.authoritative, record: state.record },
    { headers: { "Cache-Control": "no-store", "Set-Cookie": lockdownCookie(state.active ? state.record : null) } },
  );
}

export async function POST(request: Request) {
  let body: { action?: string; password?: string };
  try {
    body = (await request.json()) as { action?: string; password?: string };
  } catch {
    return Response.json({ ok: false, error: "Send the lockdown password." }, { status: 400 });
  }
  if (!passwordMatches(body.password ?? "")) {
    return Response.json({ ok: false, error: "That password does not match." }, { status: 401 });
  }
  if (body.action !== "lock" && body.action !== "unlock") {
    return Response.json({ ok: false, error: "Choose lockdown or deactivate." }, { status: 400 });
  }
  const saved = await writeLockdown(body.action === "lock" ? lockdownEndsFromNow() : null);
  const active = body.action === "lock";
  return Response.json(
    { ok: true, active, persisted: saved.persisted, record: saved.record },
    { headers: { "Cache-Control": "no-store", "Set-Cookie": lockdownCookie(active ? saved.record : null) } },
  );
}
