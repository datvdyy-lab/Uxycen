"use client";

import { useEffect, useRef, useState } from "react";
import { Paperclip, Send, X } from "lucide-react";
import { NeptuneMark } from "@/components/brand";
import { JobMatchCard } from "@/components/workspace/job-match-card";
import { useStore } from "@/components/workspace/store";
import { interpretAccountEdit } from "@/lib/account-edit";
import { toSnapshot } from "@/lib/budget";
import { useDeveloper } from "@/components/developer/developer-mode";
import { FREE_DAILY_LIMIT, GUEST_DAILY_LIMIT, QUOTA_NOTE, type AiUsage } from "@/lib/ai-quota";
import { DEVELOPER_ACTIVATED_MESSAGE, DEVELOPER_HEADER, DEVELOPER_PHRASE, isDeveloperPhrase } from "@/lib/developer-phrase";
import { isDeveloperMode } from "@/lib/developer-mode";
import { salaryLabel } from "@/lib/career-profile";
import { hkd } from "@/lib/format";
import { isJobSearchAsk, neptuneContext, type ChatAttachment, type ChatTurn } from "@/lib/neptune";
import { negotiateLocally } from "@/lib/uxycen-engine";
import type { JobMatch } from "@/lib/types";

type PendingFile = ChatAttachment & { id: string };

export function NeptuneChat({ onClose, intro = "" }: { onClose: () => void; intro?: string }) {
  const store = useStore();
  const developer = useDeveloper();
  const limit = store.session ? FREE_DAILY_LIMIT : GUEST_DAILY_LIMIT;
  const [usage, setUsage] = useState<AiUsage>({ used: 0, limit, remaining: limit, limited: false });
  const [turns, setTurns] = useState<ChatTurn[]>(() => {
    const opening: ChatTurn = {
      role: "assistant",
      content: "I’m Neptune. Tell me how the day is actually going, or attach something you want me to read.",
    };
    return intro ? [opening, { role: "assistant", content: intro }] : [opening];
  });
  const [draft, setDraft] = useState("");
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/neptune/usage", { cache: "no-store" })
      .then((response) => response.json())
      .then((payload: unknown) => {
        if (!cancelled && payload && typeof payload === "object" && typeof (payload as AiUsage).limit === "number") {
          setUsage(payload as AiUsage);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [store.session?.id]);

  async function onFiles(list: FileList | null) {
    if (!list) return;
    const next: PendingFile[] = [];
    for (const file of Array.from(list).slice(0, 4)) {
      const item: PendingFile = { id: crypto.randomUUID(), name: file.name, mediaType: file.type };
      if (file.type.startsWith("text/") || /\.(txt|md|csv|json)$/i.test(file.name)) {
        item.text = (await file.text()).slice(0, 8000);
      } else if (file.type.startsWith("image/") && file.size < 1_200_000) {
        const dataUrl = await readDataUrl(file);
        const comma = dataUrl.indexOf(",");
        item.dataBase64 = comma >= 0 ? dataUrl.slice(comma + 1) : "";
      } else {
        item.text = `${file.name} is attached (${Math.ceil(file.size / 1024)} KB).`;
      }
      next.push(item);
    }
    setFiles((current) => [...current, ...next].slice(0, 4));
  }

  async function send() {
    const text = draft.trim();
    if ((!text && !files.length) || busy) return;
    if (isDeveloperPhrase(text) && files.length === 0) {
      developer.activate();
      setDraft("");
      setTurns((current) => [
        ...current,
        { role: "user", content: text },
        { role: "assistant", content: DEVELOPER_ACTIVATED_MESSAGE },
      ]);
      return;
    }
    const content = [text, files.length ? `Attached: ${files.map((file) => file.name).join(", ")}` : ""]
      .filter(Boolean)
      .join("\n");
    const history = [...turns, { role: "user" as const, content }];
    setTurns(history);
    setDraft("");
    const sent = files;
    setFiles([]);
    setBusy(true);
    const edit = interpretAccountEdit(content, store.state);
    if (edit) {
      store.applyAccountEdit(edit);
      store.refineMemory(content, "chat");
      setTurns((current) => [
        ...current,
        { role: "assistant", content: `Done. ${edit.summary.join(" ")} That’s saved on this account.` },
      ]);
      setBusy(false);
      return;
    }
    if (isJobSearchAsk(content)) {
      await answerWithJobs(content);
      return;
    }
    const context = neptuneContext({
      persona: store.state.persona,
      memories: store.state.memories.filter((card) => card.active).map((card) => card.rule),
      today: [
        `Spent ${hkd(store.budget.spent)} of ${hkd(store.budget.dailyCap)}. Tomorrow is ${hkd(store.budget.tomorrowCap)}.`,
        `Employment: ${store.state.careerProfile.employmentStatus}.`,
        `Current salary ${salaryLabel(store.state.careerProfile.currentSalary, store.state.careerProfile.currentSalaryPeriod)}. Target ${salaryLabel(store.state.careerProfile.targetSalary, store.state.careerProfile.targetSalaryPeriod)}. Work mode ${store.state.careerProfile.workMode}.`,
        store.state.careerProfile.roleKeywords ? `Role keywords: ${store.state.careerProfile.roleKeywords}.` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    });
    const negotiate = {
      pitch: text || content,
      budget: toSnapshot(store.state),
      timeline: store.state.timeline.map(({ id, title, at, kind, done }) => ({ id, title, at, kind, done })),
      memory: store.state.memories.filter((card) => card.active).map(({ id, rule, active, category }) => ({ id, rule, active, category })),
      vibes: store.state.vibes,
      timeZoneOffsetMinutes: new Date().getTimezoneOffset(),
    };
    try {
      const response = await fetch("/api/neptune", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(isDeveloperMode() ? { [DEVELOPER_HEADER]: DEVELOPER_PHRASE } : {}),
        },
        body: JSON.stringify({
          messages: history.filter((turn) => !isDeveloperPhrase(turn.content)),
          attachments: sent.map(({ name, text: fileText, mediaType, dataBase64 }) => ({ name, text: fileText, mediaType, dataBase64 })),
          context,
          negotiate,
        }),
      });
      const payload = (await response.json()) as { reply?: string; error?: string; usage?: AiUsage; limited?: boolean };
      if (payload.usage && !isDeveloperMode()) setUsage(payload.usage);
      const reply = payload.reply || (payload.limited ? QUOTA_NOTE : payload.error) || "Neptune could not answer just now.";
      setTurns((current) => [...current, { role: "assistant", content: reply }]);
      store.refineMemory(content, "chat");
    } catch {
      if (!isDeveloperMode() && (usage.limited || usage.remaining <= 0)) {
        const offer = negotiateLocally(negotiate);
        setTurns((current) => [
          ...current,
          { role: "assistant", content: `${offer.whatYouGet} ${offer.howRebalances} ${QUOTA_NOTE}` },
        ]);
        store.refineMemory(content, "chat");
      } else {
        setTurns((current) => [
          ...current,
          { role: "assistant", content: "I lost the connection. Your message is still here. Try sending it once more." },
        ]);
      }
    } finally {
      setBusy(false);
    }
  }

  async function answerWithJobs(content: string) {
    const memories = store.state.memories.filter((card) => card.active).map((card) => card.rule);
    try {
      const response = await fetch("/api/jobs/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ profile: store.state.careerProfile, memories }),
      });
      const payload = (await response.json()) as { jobs?: JobMatch[]; degraded?: boolean };
      const jobs = Array.isArray(payload.jobs) ? payload.jobs : [];
      if (jobs.length) store.setJobMatches(jobs, Boolean(payload.degraded));
      const lead = jobs.length
        ? payload.degraded
          ? "Live boards were quiet or had no close match, so these curated roles are scored against your salary goal."
          : "These are the stronger matches against your salary goal and the roles you asked for."
        : "Nothing cleared the score yet. Broaden the keywords on Career and ask again.";
      setTurns((current) => [...current, { role: "assistant", content: lead, jobs }]);
    } catch {
      setTurns((current) => [
        ...current,
        { role: "assistant", content: "I could not reach the job boards. Your pipeline is unchanged. Try again in a moment." },
      ]);
    } finally {
      store.refineMemory(content, "chat");
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <button type="button" className="absolute inset-0 bg-slate-950/30" aria-label="Close Neptune" onClick={onClose} />
      <section className="panel-strong sheet-in relative flex h-full w-full max-w-md flex-col rounded-none border-y-0 border-r-0 sm:rounded-l-[28px]">
        <header className="flex items-center gap-3 border-b border-[var(--line)] px-5 py-4">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
            <NeptuneMark size={22} />
          </span>
          <div className="min-w-0">
            <p className="font-semibold tracking-[-0.03em]">Neptune</p>
            <p className="text-sm text-[var(--muted)]">Say what to change. It updates the account.</p>
            <p className={`mt-1 text-[11px] font-medium ${!developer.active && usage.remaining === 0 ? "text-[var(--warn)]" : "text-[var(--faint)]"}`}>
              {developer.active ? "Developer mode · no daily limit" : `${usage.remaining}/${usage.limit} AI messages left today`}
            </p>
          </div>
          <button type="button" className="ml-auto rounded-full p-2 text-[var(--muted)]" aria-label="Close Neptune" title="Close Neptune" onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        <div className="flex-1 space-y-3 overflow-auto px-5 py-5">
          {turns.map((turn, index) => (
            <div key={`${turn.role}-${index}`} className={turn.role === "user" ? "ml-auto max-w-[90%]" : "max-w-[95%]"}>
              <p
                className={`rounded-3xl px-4 py-3 text-sm leading-6 ${
                  turn.role === "user"
                    ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "bg-[var(--accent-soft)] text-[var(--ink)]"
                }`}
              >
                {turn.content}
              </p>
              {turn.jobs?.length ? (
                <div className="mt-2 grid gap-2">
                  {turn.jobs.map((job) => {
                    const saved = store.state.career.some((item) => item.company === job.company && item.role === job.title);
                    return (
                      <JobMatchCard
                        key={job.id}
                        job={job}
                        saved={saved}
                        onSave={() =>
                          store.addCareer({
                            company: job.company,
                            role: job.title,
                            location: job.location || job.workMode,
                            deadline: null,
                            notes: [job.why, job.url].filter(Boolean).join("\n"),
                            stage: "Saved",
                          })
                        }
                      />
                    );
                  })}
                </div>
              ) : null}
            </div>
          ))}
          {busy ? <p className="text-sm text-[var(--muted)]">Neptune is thinking…</p> : null}
        </div>
        <form
          className="border-t border-[var(--line)] p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          {files.length ? (
            <ul className="mb-3 flex flex-wrap gap-2">
              {files.map((file) => (
                <li key={file.id} className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs">
                  {file.name}
                </li>
              ))}
            </ul>
          ) : null}
          <div className="flex items-end gap-2">
            <button
              type="button"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[var(--line)]"
              aria-label="Attach a file"
              onClick={() => fileRef.current?.click()}
            >
              <Paperclip size={16} />
            </button>
            <input
              ref={fileRef}
              type="file"
              multiple
              className="sr-only"
              onChange={(event) => {
                void onFiles(event.target.files);
                event.target.value = "";
              }}
            />
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void send();
                }
              }}
              rows={2}
              placeholder="Talk to Neptune"
              aria-label="Message Neptune"
              className="min-h-11 flex-1 resize-none rounded-3xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3 text-sm leading-6 outline-none"
            />
            <button
              type="submit"
              disabled={busy}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--accent)] text-[var(--accent-ink)] disabled:opacity-60"
              aria-label="Send"
            >
              <Send size={16} />
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function readDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
