"use client";

import { useState } from "react";
import { useDeveloper } from "@/components/developer/developer-mode";
import { DEVELOPER_ACTIVATED_MESSAGE, isDeveloperPhrase } from "@/lib/developer-phrase";
import { mergeFeedback, readLocalFeedback, saveLocalFeedback, type FeedbackEntry } from "@/lib/feedback";

function stamp(iso: string) {
  return new Date(iso).toLocaleString("en-HK", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Hong_Kong",
  });
}

export function FeedbackSection() {
  const developer = useDeveloper();
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<FeedbackEntry[]>([]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const text = message.trim();
    if (!text) return;
    setError("");
    setNote("");
    if (isDeveloperPhrase(text)) {
      developer.activate();
      setMessage("");
      setNote(DEVELOPER_ACTIVATED_MESSAGE);
      return;
    }
    setPending(true);
    const entry: FeedbackEntry = {
      id: crypto.randomUUID(),
      message: text,
      createdAt: new Date().toISOString(),
    };
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      const payload = (await response.json()) as { ok?: boolean; item?: FeedbackEntry; error?: string; status?: string };
      if (!response.ok || !payload.ok) {
        setError(payload.error || "Could not save that feedback.");
        return;
      }
      const saved = payload.item?.id ? { ...entry, id: payload.item.id, createdAt: payload.item.createdAt || entry.createdAt } : entry;
      saveLocalFeedback(saved);
      setMessage("");
      setNote(payload.status === "stored" ? "Feedback saved." : "Feedback saved on this device.");
      if (open) setItems((current) => mergeFeedback([saved], current));
    } catch {
      saveLocalFeedback(entry);
      setMessage("");
      setNote("Feedback saved on this device.");
    } finally {
      setPending(false);
    }
  }

  async function toggleList() {
    const next = !open;
    setOpen(next);
    if (!next) return;
    const local = readLocalFeedback();
    setItems(local);
    try {
      const response = await fetch("/api/feedback", { cache: "no-store" });
      const payload = (await response.json()) as { items?: FeedbackEntry[] };
      setItems(mergeFeedback(Array.isArray(payload.items) ? payload.items : [], readLocalFeedback()));
    } catch {
      setItems(readLocalFeedback());
    }
  }

  return (
    <section id="feedback" className="scroll-mt-24 mx-auto w-full max-w-6xl px-4 py-20 md:px-8">
      <div className="panel motion-card grid gap-8 rounded-[32px] p-6 md:grid-cols-[1.1fr_0.9fr] md:p-10">
        <div>
          <p className="text-sm font-medium tracking-[-0.01em] text-[var(--accent)]">Feedback</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-0.035em] leading-[1.16] md:text-5xl">Tell us what should change.</h2>
          <p className="mt-4 text-base leading-7 text-[var(--muted)]">
            A note about the workspace, a missing guardrail, or something Neptune got wrong. It is stored so it can be read later.
          </p>
        </div>
        <form onSubmit={onSubmit} className="grid gap-4">
          <label className="grid gap-1.5 text-sm">
            <span className="font-medium">Your feedback</span>
            <textarea
              required
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
              rows={5}
              maxLength={2000}
              placeholder="What should Uxycen do differently?"
              className="resize-none rounded-2xl border border-[var(--line)] bg-[var(--surface-strong)] px-4 py-3 outline-none"
            />
          </label>
          <button
            type="submit"
            disabled={pending}
            className="motion-press h-12 rounded-full bg-[var(--accent)] text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-60"
          >
            {pending ? "Sending…" : "Send feedback"}
          </button>
          {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
          {note ? (
            <p className="text-sm font-medium text-[var(--good)]" aria-live="polite">
              {note}
            </p>
          ) : null}
          {developer.active ? (
            <div>
              <button
                type="button"
                aria-expanded={open}
                onClick={() => void toggleList()}
                className="motion-press inline-flex h-11 items-center rounded-full border border-[var(--line)] px-4 text-sm font-semibold"
              >
                {open ? "Hide feedback" : "Show feedback"}
              </button>
              <div className={`drop-panel ${open ? "open" : ""}`}>
                <div>
                  <ul className="grid gap-2 pt-3">
                    {items.length ? (
                      items.map((item) => (
                        <li key={item.id} className="rounded-2xl border border-[var(--line)] bg-[var(--surface-strong)] px-4 py-3">
                          <p className="text-sm leading-6">{item.message}</p>
                          <p className="num mt-1 text-xs text-[var(--faint)]">{stamp(item.createdAt)} HK</p>
                        </li>
                      ))
                    ) : (
                      <li className="text-sm text-[var(--muted)]">No feedback yet.</li>
                    )}
                  </ul>
                </div>
              </div>
            </div>
          ) : null}
        </form>
      </div>
    </section>
  );
}
