"use client";

import { useRef, useState } from "react";
import { Paperclip, Send, X } from "lucide-react";
import { NeptuneMark } from "@/components/brand";
import { useStore } from "@/components/workspace/store";
import { interpretAccountEdit } from "@/lib/account-edit";
import { hkd } from "@/lib/format";
import { neptuneContext, type ChatAttachment, type ChatTurn } from "@/lib/neptune";

type PendingFile = ChatAttachment & { id: string };

export function NeptuneChat({ onClose }: { onClose: () => void }) {
  const store = useStore();
  const [turns, setTurns] = useState<ChatTurn[]>([
    {
      role: "assistant",
      content: "I’m Neptune. Tell me how the day is actually going, or attach something you want me to read.",
    },
  ]);
  const [draft, setDraft] = useState("");
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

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
      setTurns((current) => [
        ...current,
        { role: "assistant", content: `Done. ${edit.summary.join(" ")} That’s saved on this account.` },
      ]);
      setBusy(false);
      return;
    }
    const context = neptuneContext({
      persona: store.state.persona,
      memories: store.state.memories.filter((card) => card.active).map((card) => card.rule),
      today: `Spent ${hkd(store.budget.spent)} of ${hkd(store.budget.dailyCap)}. Tomorrow is ${hkd(store.budget.tomorrowCap)}.`,
    });
    try {
      const response = await fetch("/api/neptune", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: history,
          attachments: sent.map(({ name, text, mediaType, dataBase64 }) => ({ name, text, mediaType, dataBase64 })),
          context,
        }),
      });
      const payload = (await response.json()) as { reply?: string; error?: string };
      setTurns((current) => [
        ...current,
        { role: "assistant", content: payload.reply || payload.error || "Neptune could not answer just now." },
      ]);
    } catch {
      setTurns((current) => [
        ...current,
        { role: "assistant", content: "I lost the connection. Your message is still here. Try sending it once more." },
      ]);
    } finally {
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
          <div>
            <p className="font-semibold tracking-[-0.03em]">Neptune</p>
            <p className="text-sm text-[var(--muted)]">Say what to change. It updates the account.</p>
          </div>
          <button type="button" className="ml-auto rounded-full p-2 text-[var(--muted)]" aria-label="Close" onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        <div className="flex-1 space-y-3 overflow-auto px-5 py-5">
          {turns.map((turn, index) => (
            <p
              key={`${turn.role}-${index}`}
              className={`max-w-[90%] rounded-3xl px-4 py-3 text-sm leading-6 ${
                turn.role === "user"
                  ? "ml-auto bg-[var(--accent)] text-[var(--accent-ink)]"
                  : "bg-[var(--accent-soft)] text-[var(--ink)]"
              }`}
            >
              {turn.content}
            </p>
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
