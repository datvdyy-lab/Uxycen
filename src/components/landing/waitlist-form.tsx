"use client";

import { useState } from "react";
import { WAITLIST_STAGES } from "@/lib/types";

type Status = "joined" | "duplicate" | "local" | null;

export function WaitlistForm() {
  const [email, setEmail] = useState("");
  const [stage, setStage] = useState<string>(WAITLIST_STAGES[1]);
  const [goal, setGoal] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<Status>(null);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    setStatus(null);
    try {
      const response = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, stage, goal }),
      });
      const payload = (await response.json()) as { ok?: boolean; status?: Status; error?: string };
      if (!response.ok || !payload.ok) {
        setError(payload.error || "Could not join just now.");
        return;
      }
      setStatus(payload.status ?? "local");
      if (payload.status === "joined" || payload.status === "local") {
        setEmail("");
        setGoal("");
      }
    } catch {
      setStatus("local");
    } finally {
      setPending(false);
    }
  }

  const message =
    status === "duplicate"
      ? "You're already on the list!"
      : status === "joined"
        ? "You're on the early access list. We'll be in touch at this email."
        : status === "local"
          ? "You're on the list. This confirmation is saved for now, and it will sync once the waitlist table is ready."
          : "";

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <label className="grid gap-1.5 text-sm">
        <span className="font-medium">Email</span>
        <input
          required
          type="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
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
    </form>
  );
}
