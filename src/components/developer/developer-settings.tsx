"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SiteHeader } from "@/components/landing/site-header";
import { useDeveloper } from "@/components/developer/developer-mode";
import { isLockdownActive, writeLocalLockdown, type LockdownRecord } from "@/lib/lockdown";

function hkTime(iso: string) {
  return new Date(iso).toLocaleString("en-HK", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Hong_Kong",
  });
}

function remainingLabel(until: number) {
  const seconds = Math.max(0, Math.ceil((until - Date.now()) / 1000));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}:${rest.toString().padStart(2, "0")}`;
}

export function DeveloperSettings() {
  const developer = useDeveloper();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [record, setRecord] = useState<LockdownRecord | null>(null);
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!developer.ready) return;
    if (!developer.active) router.replace("/");
  }, [developer.active, developer.ready, router]);

  useEffect(() => {
    if (!developer.active) return;
    const id = window.setInterval(() => setTick((value) => value + 1), 1000);
    return () => window.clearInterval(id);
  }, [developer.active]);

  useEffect(() => {
    if (!developer.active) return;
    let cancelled = false;
    void fetch("/api/lockdown", { cache: "no-store" })
      .then((response) => response.json())
      .then((body: { record?: LockdownRecord | null; active?: boolean }) => {
        if (cancelled) return;
        const next = body.record ?? null;
        setRecord(next);
        if (body.active && next) writeLocalLockdown(next);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [developer.active]);

  async function submit(action: "lock" | "unlock") {
    setPending(true);
    setError("");
    setNote("");
    try {
      const response = await fetch("/api/lockdown", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, password }),
      });
      const body = (await response.json()) as {
        ok?: boolean;
        error?: string;
        record?: LockdownRecord | null;
        persisted?: string;
      };
      if (!response.ok || !body.ok) {
        setError(body.error || "That did not go through.");
        return;
      }
      const next = body.record ?? null;
      setRecord(next);
      writeLocalLockdown(isLockdownActive(next) ? next : null);
      setPassword("");
      setNote(
        action === "lock"
          ? body.persisted === "supabase"
            ? "Lockdown is on for 24 hours."
            : "Lockdown is on for 24 hours. Saved on this server until the database is ready."
          : "Lockdown is off.",
      );
    } catch {
      setError("Could not reach the server.");
    } finally {
      setPending(false);
    }
  }

  if (!developer.ready || !developer.active) return null;
  const locked = isLockdownActive(record);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-xl px-4 py-16 md:px-8">
        <Link href="/" className="link-draw text-sm font-medium text-[var(--muted)]">
          Back to the landing page
        </Link>
        <section className="panel motion-in mt-6 rounded-[28px] p-6 md:p-8">
          <p className="text-sm font-medium tracking-[-0.01em] text-[var(--accent)]">Developer</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-[-0.035em]">Developer settings</h1>
          <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
            This tab only. Developer mode ends in <span className="num text-[var(--ink)]">{developer.expiresAt ? remainingLabel(developer.expiresAt) : "0:00"}</span>.
            Closing or reloading the tab turns it off.
          </p>
          <p className="mt-4 text-sm leading-6">
            {locked && record?.endsAt ? (
              <>
                Lockdown is on until <span className="num">{hkTime(record.endsAt)}</span> HK. The landing page stays up. Everything else redirects there, and signed-in sessions are signed out.
              </>
            ) : (
              "The site is open. Lockdown stops every route except the landing page for 24 hours."
            )}
          </p>
          <label className="mt-6 grid gap-1.5 text-sm">
            <span className="font-medium">Password</span>
            <input
              type="password"
              value={password}
              autoComplete="off"
              onChange={(event) => setPassword(event.target.value)}
              className="h-12 rounded-2xl border border-[var(--line)] bg-[var(--surface-strong)] px-4 outline-none"
            />
          </label>
          <div className="mt-4">
            {locked ? (
              <button
                type="button"
                disabled={pending}
                onClick={() => void submit("unlock")}
                className="motion-press h-12 rounded-full bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-60"
              >
                {pending ? "Working…" : "Deactivate immediately"}
              </button>
            ) : (
              <button
                type="button"
                disabled={pending}
                onClick={() => void submit("lock")}
                className="motion-press h-12 rounded-full bg-[var(--danger)] px-5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {pending ? "Working…" : "Lockdown"}
              </button>
            )}
          </div>
          {error ? <p className="mt-4 text-sm text-[var(--danger)]">{error}</p> : null}
          {note ? <p className="mt-4 text-sm font-medium text-[var(--good)]">{note}</p> : null}
        </section>
      </main>
    </>
  );
}
