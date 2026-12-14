"use client";

import { useState } from "react";
import { Num } from "@/components/brand";
import { useStore } from "@/components/workspace/store";
import { GhostButton, PrimaryButton } from "@/components/workspace/ui";
import { curatedListings, scoreInputFromProfile } from "@/lib/jobs";
import { buildNotification } from "@/lib/suggestions";
import type { NeptuneNotification } from "@/lib/types";

export function NotificationsPanel() {
  const store = useStore();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const visible = store.state.notifications.filter((item) => !item.actionPayload.dismissed);
  const unread = visible.filter((item) => !item.isRead).length;

  async function runCheck() {
    setBusy(true);
    setNote("");
    const nextTask = store.state.timeline.find((item) => !item.done)?.title ?? "";
    const knownUrls = store.state.notifications.map((item) => item.actionPayload.key || item.actionPayload.url || "");
    const payload = {
      profile: store.state.careerProfile,
      memories: store.state.memories.filter((card) => card.active).map((card) => card.rule),
      knownUrls,
      existingCount: store.state.notifications.length,
      remainingToday: store.budget.remainingToday,
      nextTask,
    };
    try {
      const response = await fetch("/api/neptune/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify(payload),
      });
      const body = (await response.json()) as { notification?: NeptuneNotification };
      if (!response.ok || !body.notification) throw new Error("check");
      store.acceptNotification(body.notification);
    } catch {
      store.acceptNotification(
        buildNotification({
          score: scoreInputFromProfile(
            store.state.careerProfile,
            store.state.memories.filter((card) => card.active).map((card) => card.rule),
          ),
          listings: curatedListings(),
          existingCount: store.state.notifications.length,
          knownUrls,
          remainingToday: store.budget.remainingToday,
          nextTask,
        }),
      );
      setNote("The check ran on this device because the server was quiet.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel motion-card rounded-[28px] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold tracking-tight">Neptune Suggestions & Notifications</h2>
          {unread ? (
            <Num className="inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] px-1.5 text-xs text-[var(--accent-ink)]">
              {unread}
            </Num>
          ) : null}
        </div>
        <PrimaryButton onClick={() => void runCheck()} disabled={busy}>
          {busy ? "Checking…" : "Run Neptune Check Now"}
        </PrimaryButton>
      </div>
      <p className="mt-1 text-sm text-[var(--muted)]">Neptune looks again every three hours. This button runs the same check now.</p>
      {visible.length === 0 ? (
        <p className="mt-4 text-sm leading-6 text-[var(--muted)]">No suggestions yet. Run a check, or wait for the next three-hour pass.</p>
      ) : (
        <ul className="mt-4 grid gap-3">
          {visible.map((item) => (
            <NotificationRow key={item.id} item={item} />
          ))}
        </ul>
      )}
      {note ? <p className="mt-3 text-sm text-[var(--muted)]">{note}</p> : null}
    </section>
  );
}

function NotificationRow({ item }: { item: NeptuneNotification }) {
  const store = useStore();
  const stamp = new Date(item.createdAt).toLocaleString("en-HK", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  const payload = item.actionPayload;
  const saved =
    item.type === "job_match" &&
    store.state.career.some((entry) => entry.company === (payload.company || "") && entry.role === (payload.role || item.title));

  function saveJob() {
    store.addCareer({
      company: payload.company || "Untitled company",
      role: payload.role || item.title,
      location: payload.location || payload.workMode || "Hong Kong",
      deadline: null,
      notes: [payload.why || item.body, payload.url].filter(Boolean).join("\n"),
      stage: "Saved",
    });
    store.patchNotification(item.id, { isRead: true });
  }

  return (
    <li className={`rounded-2xl border border-[var(--line)] px-4 py-3 ${item.isRead ? "opacity-70" : ""}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-semibold">{item.title}</p>
        <p className="num text-xs text-[var(--faint)]">{stamp}</p>
      </div>
      <p className="mt-1 text-sm leading-6 text-[var(--muted)]">{item.body}</p>
      {item.actionPayload.upgrade ? (
        <p className="mt-2 text-xs font-medium text-[var(--accent)]">
          {item.actionPayload.upgrade === "compensation"
            ? "Higher pay"
            : item.actionPayload.upgrade === "remote flexibility"
              ? "Remote flexibility"
              : "Role fit"}
        </p>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        {item.type === "job_match" ? (
          <PrimaryButton onClick={saveJob} disabled={saved}>
            {saved ? "In pipeline" : "Save Job"}
          </PrimaryButton>
        ) : null}
        {item.type === "question" ? (
          <PrimaryButton
            onClick={() => {
              window.dispatchEvent(
                new CustomEvent("uxycen-open-neptune", { detail: { intro: item.body } }),
              );
              store.patchNotification(item.id, { isRead: true });
            }}
          >
            Reply in Neptune
          </PrimaryButton>
        ) : null}
        {item.type === "reminder" ? (
          <>
            <GhostButton onClick={() => store.patchNotification(item.id, { isRead: true, actionPayload: { ...item.actionPayload, done: true } })}>
              {item.actionPayload.done ? "Done" : "Mark Done"}
            </GhostButton>
            <GhostButton onClick={() => store.patchNotification(item.id, { isRead: true, actionPayload: { ...item.actionPayload, dismissed: true } })}>
              Dismiss
            </GhostButton>
          </>
        ) : null}
      </div>
    </li>
  );
}
