"use client";

import { useState } from "react";
import { useDeveloper } from "@/components/developer/developer-mode";
import { DEVELOPER_ACTIVATED_MESSAGE, DEVELOPER_HEADER, DEVELOPER_PHRASE, isDeveloperPhrase } from "@/lib/developer-phrase";
import { isDeveloperMode } from "@/lib/developer-mode";
import { WAITLIST_STAGES } from "@/lib/types";
import { mergeWaitlist, readLocalWaitlist, saveLocalWaitlist, type WaitlistEntry } from "@/lib/waitlist";

type Status = "joined" | "duplicate" | "local" | "developer" | null;

function stamp(iso: string) {
  return new Date(iso).toLocaleString("en-HK", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Hong_Kong",
  });
}

export function WaitlistForm() {
  const developer = useDeveloper();
  const [email, setEmail] = useState("");
  const [stage, setStage] = useState<string>(WAITLIST_STAGES[1]);
  const [goal, setGoal] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<Status>(null);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<WaitlistEntry[]>([]);

  function phraseInForm() {
    return isDeveloperPhrase(email) || isDeveloperPhrase(stage) || isDeveloperPhrase(goal);
  }

  function activateFromForm() {
    developer.activate();
    setEmail("");
    setGoal("");
    setError("");
    setStatus("developer");
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (phraseInForm()) {
      activateFromForm();
      return;
    }
    setPending(true);
    setError("");
    setStatus(null);
    const trimmedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Enter a valid email.");
      setPending(false);
      return;
    }
    try {
      const response = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmedEmail, stage, goal }),
      });
      const payload = (await response.json()) as { ok?: boolean; status?: Status | "ignored"; error?: string };
      if (!response.ok || !payload.ok) {
        setError(payload.error || "Could not join just now.");
        return;
      }
      if (payload.status === "ignored") {
        activateFromForm();
        return;
      }
      const nextStatus = payload.status ?? "local";
      setStatus(nextStatus);
      if (nextStatus === "joined" || nextStatus === "local" || nextStatus === "duplicate") {
        saveLocalWaitlist({
          id: crypto.randomUUID(),
          email: trimmedEmail,
          stage,
          goal: goal.trim(),
          createdAt: new Date().toISOString(),
        });
      }
      if (nextStatus === "joined" || nextStatus === "local") {
        setEmail("");
        setGoal("");
      }
    } catch {
      saveLocalWaitlist({
        id: crypto.randomUUID(),
        email: trimmedEmail,
        stage,
        goal: goal.trim(),
        createdAt: new Date().toISOString(),
      });
      setStatus("local");
    } finally {
      setPending(false);
    }
  }

  async function toggleList() {
    const next = !open;
    setOpen(next);
    if (!next) return;
    setItems(readLocalWaitlist());
    try {
      const response = await fetch("/api/waitlist", {
        cache: "no-store",
        headers: isDeveloperMode() ? { [DEVELOPER_HEADER]: DEVELOPER_PHRASE } : {},
      });
      if (!response.ok) {
        setItems(readLocalWaitlist());
        return;
      }
      const payload = (await response.json()) as { items?: WaitlistEntry[] };
      setItems(mergeWaitlist(Array.isArray(payload.items) ? payload.items : [], readLocalWaitlist()));
    } catch {
      setItems(readLocalWaitlist());
    }
  }

  const message =
    status === "developer"
      ? DEVELOPER_ACTIVATED_MESSAGE
      : status === "duplicate"
        ? "You're already on the list!"
        : status === "joined"
          ? "You're on the early access list. We'll be in touch at this email."
          : status === "local"
            ? "You're on the list. This confirmation is saved for now, and it will sync once the waitlist table is ready."
            : "";

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4">
      <label className="grid gap-1.5 text-sm">
        <span className="font-medium">Email</span>
        <input
          required
          type="text"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder="you@university.edu.hk"
          className="h-12 rounded-2xl border border-[var(--line)] bg-[var(--surface-strong)] px-4 outline-none"
        />
      </label>
      <label className="grid gap-1.5 text-sm">
        <span className="font-medium">Current stage</span>
        <select
          value={stage}
          onChange={(event) => setStage(event.target.value)}
          className="h-12 rounded-2xl border border-[var(--line)] bg-[var(--surface-strong)] px-4 outline-none"
        >
          {WAITLIST_STAGES.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      </label>
      <label className="grid gap-1.5 text-sm">
        <span className="font-medium">Top goal <span className="font-normal text-[var(--faint)]">(optional)</span></span>
        <input
          value={goal}
          onChange={(event) => setGoal(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder="Land a graduate role without blowing the savings floor"
          className="h-12 rounded-2xl border border-[var(--line)] bg-[var(--surface-strong)] px-4 outline-none"
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="motion-press h-12 rounded-full bg-[var(--accent)] text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-60"
      >
        {pending ? "Joining…" : "Join the waitlist"}
      </button>
      {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
      {message ? <p className="text-sm font-medium text-[var(--good)]">{message}</p> : null}
      {developer.active ? (
        <div>
          <button
            type="button"
            aria-expanded={open}
            onClick={() => void toggleList()}
            className="motion-press inline-flex h-11 items-center rounded-full border border-[var(--line)] px-4 text-sm font-semibold"
          >
            {open ? "Hide waitlist" : "Show waitlist"}
          </button>
          <div className={`drop-panel ${open ? "open" : ""}`}>
            <div>
              <ul className="grid gap-2 pt-3">
                {items.length ? (
                  items.map((item) => (
                    <li key={item.id} className="rounded-2xl border border-[var(--line)] bg-[var(--surface-strong)] px-4 py-3">
                      <p className="text-sm font-medium leading-6">{item.email}</p>
                      <p className="text-sm leading-6 text-[var(--muted)]">{item.stage}{item.goal ? ` · ${item.goal}` : ""}</p>
                      <p className="num mt-1 text-xs text-[var(--faint)]">{stamp(item.createdAt)} HK</p>
                    </li>
                  ))
                ) : (
                  <li className="text-sm text-[var(--muted)]">No waitlist entries yet.</li>
                )}
              </ul>
            </div>
          </div>
        </div>
      ) : null}
    </form>
  );
}
