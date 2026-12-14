"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { SpendRing } from "@/components/spend-ring";
import { Num } from "@/components/brand";
import { CareerOutlook } from "@/components/workspace/career-outlook";
import { NotificationsPanel } from "@/components/workspace/notifications-panel";
import { Field, fieldClass, GhostButton, Modal, PrimaryButton } from "@/components/workspace/ui";
import { useStore } from "@/components/workspace/store";
import { toSnapshot } from "@/lib/budget";
import { formatWhen, hkd } from "@/lib/format";
import { negotiateLocally } from "@/lib/uxycen-engine";
import {
  EXPENSE_CATEGORIES,
  NUTRITION_OPTIONS,
  QUICK_PITCHES,
  type ExpenseCategory,
  type NegotiateResult,
  type Nutrition,
} from "@/lib/types";

let clockMs = Date.now();

function subscribeClock(onChange: () => void) {
  const id = window.setInterval(() => {
    clockMs = Date.now();
    onChange();
  }, 30000);
  return () => window.clearInterval(id);
}

function readClock() {
  return clockMs;
}

const PRESETS: Array<{
  title: string;
  amount: number;
  category: ExpenseCategory;
  nutrition: Nutrition;
}> = [
  { title: "Sushi Dinner with Friends", amount: 180, category: "Social", nutrition: "Indulgent" },
  { title: "Cafe Lunch Set", amount: 65, category: "Meal", nutrition: "Balanced" },
  { title: "7-Eleven Snack", amount: 22, category: "Meal", nutrition: "Quick Grab" },
];

export function CommandCenter() {
  const store = useStore();
  const { state, budget } = store;
  const [logOpen, setLogOpen] = useState(false);
  const [pitch, setPitch] = useState("");
  const [offer, setOffer] = useState<NegotiateResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const pitchRef = useRef<HTMLTextAreaElement>(null);
  const now = useSyncExternalStore(subscribeClock, readClock, () => 0);
  const horizon = now + 48 * 60 * 60 * 1000;
  const recent = now - 2 * 60 * 60 * 1000;
  const upcoming = state.timeline.filter((item) => {
    const time = new Date(item.at).getTime();
    return time >= recent && time <= horizon;
  });

  async function negotiate(text: string) {
    const clean = text.trim();
    if (!clean) return;
    setPitch(clean);
    setBusy(true);
    setNote("");
    const body = {
      pitch: clean,
      budget: toSnapshot(state),
      timeline: state.timeline.map(({ id, title, at, kind, done }) => ({ id, title, at, kind, done })),
      memory: state.memories
        .filter((card) => card.active)
        .map(({ id, rule, active, category }) => ({ id, rule, active, category })),
      vibes: state.vibes,
      timeZoneOffsetMinutes: new Date().getTimezoneOffset(),
    };
    try {
      const response = await fetch("/api/negotiate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = (await response.json()) as NegotiateResult & { error?: string };
      if (!response.ok || !payload.whatYouGet) {
        setOffer(negotiateLocally(body));
      } else {
        setOffer(payload);
      }
    } catch {
      setOffer(negotiateLocally(body));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-5">
      <section className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <article className="panel motion-card rounded-[28px] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">Safe to spend</h2>
              <p className="text-sm text-[var(--muted)]">
                Today against the daily cap · <Num>{hkd(budget.dailyCap)}</Num>
              </p>
            </div>
            <PrimaryButton onClick={() => setLogOpen(true)}>Quick Log Meal / Expense</PrimaryButton>
          </div>
          <div className="mt-4 flex justify-center">
            <SpendRing spent={budget.spent} cap={budget.dailyCap} />
          </div>
          <p className="mt-2 text-center text-sm text-[var(--muted)]">
            Recommended target <Num className="text-[var(--ink)]">{hkd(budget.recommended)}</Num>
            <span className="text-[var(--faint)]"> · moves with Treat Yourself</span>
          </p>
        </article>
        <article className="panel motion-card rounded-[28px] p-5">
          <h2 className="text-lg font-semibold tracking-tight">How the cap is built</h2>
          <dl className="mt-4 grid gap-2 text-sm">
            <Row label="Monthly income" value={hkd(state.monthlyIncome)} />
            <Row label="Fixed costs" value={`− ${hkd(state.fixedCosts)}`} />
            <Row label="Protected monthly savings" value={`− ${hkd(state.savingsFloor)}`} />
            <Row label="Discretionary pool" value={hkd(budget.pool)} strong />
            <Row label="Remaining cycle" value={`${state.cycleDaysRemaining} days`} />
            <Row label="Daily safe-to-spend cap" value={hkd(budget.dailyCap)} strong />
            <Row label="Spent today" value={hkd(budget.spent)} />
            <Row label="Left today" value={hkd(budget.remainingToday)} />
            <Row label="Tomorrow after negotiations" value={hkd(budget.tomorrowCap)} strong />
          </dl>
          <p className="mt-4 text-xs leading-5 text-[var(--faint)]">
            Pool ÷ remaining days is the base cap. Logging fills today. A locked negotiation moves the overflow onto tomorrow without touching the savings floor.
          </p>
        </article>
      </section>

      <CareerOutlook />
      <NotificationsPanel />

      <section className="panel motion-card rounded-[28px] p-5">
        <h2 className="text-lg font-semibold tracking-tight">Vibe</h2>
        <p className="text-sm text-[var(--muted)]">These change the target, the pace, and the meal — immediately.</p>
        <div className="mt-4 grid gap-5 lg:grid-cols-3">
          <Slider
            left="Chill mode"
            right="Grind mode"
            value={state.vibes.chillGrind}
            onChange={(value) => store.setVibe("chillGrind", value)}
          />
          <Slider
            left="Save more"
            right="Treat yourself"
            value={state.vibes.saveTreat}
            onChange={(value) => store.setVibe("saveTreat", value)}
          />
          <Slider
            left="Quick grab"
            right="Home prep"
            value={state.vibes.grabPrep}
            onChange={(value) => store.setVibe("grabPrep", value)}
          />
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <p className="rounded-2xl bg-[var(--accent-soft)] px-4 py-3 text-sm leading-6">{store.pacing}</p>
          <p className="rounded-2xl bg-[var(--accent-2-soft)] px-4 py-3 text-sm leading-6">{store.meal}</p>
        </div>
      </section>

      <section className="panel motion-card rounded-[28px] p-5">
        <h2 className="text-lg font-semibold tracking-tight">Pitch your plan / tweak today</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {QUICK_PITCHES.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => {
                setPitch(item);
                void negotiate(item);
              }}
              className="rounded-full border border-[var(--line)] px-3 py-1.5 text-left text-xs leading-5 text-[var(--muted)] hover:text-[var(--ink)]"
            >
              {item}
            </button>
          ))}
        </div>
        <form
          className="mt-4 flex flex-col gap-3 sm:flex-row"
          onSubmit={(event) => {
            event.preventDefault();
            void negotiate(pitch);
          }}
        >
          <textarea
            ref={pitchRef}
            value={pitch}
            onChange={(event) => setPitch(event.target.value)}
            rows={2}
            placeholder="Pitch your plan / tweak today"
            aria-label="Pitch your plan / tweak today"
            className="min-h-12 flex-1 rounded-2xl border border-[var(--line)] bg-[var(--surface-strong)] px-4 py-3 text-sm outline-none"
          />
          <PrimaryButton type="submit" disabled={busy} className="sm:self-end">
            {busy ? "Negotiating…" : "Negotiate"}
          </PrimaryButton>
        </form>
        {offer ? (
          <div className="mt-4 rounded-3xl border border-[var(--line)] bg-[var(--accent-soft)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium tracking-[-0.01em] text-[var(--faint)]">Neptune counter-offer</p>
              <span className="rounded-full border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium">
                {offer.engine}
              </span>
            </div>
            <h3 className="mt-3 text-sm font-semibold">What you get</h3>
            <p className="mt-1 text-sm leading-6">{offer.whatYouGet}</p>
            <h3 className="mt-3 text-sm font-semibold">How Uxycen re-balances</h3>
            <p className="mt-1 text-sm leading-6 text-[var(--muted)]">{offer.howRebalances}</p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs font-medium text-[var(--good)]">
              <span className="num rounded-full bg-[var(--good-soft)] px-2.5 py-1">{offer.guardrails.savings}</span>
              <span className="rounded-full bg-[var(--good-soft)] px-2.5 py-1">{offer.guardrails.deadlines}</span>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <PrimaryButton
                onClick={() => {
                  store.applyNegotiation(offer);
                  store.refineMemory(offer.whatYouGet, "plan");
                  setOffer(null);
                  setPitch("");
                  setNote("Plan locked in. The memory bank has a new card.");
                }}
              >
                Lock In Plan
              </PrimaryButton>
              <GhostButton
                onClick={() => {
                  setNote("Draft kept open — edit the pitch and send it again.");
                  pitchRef.current?.focus();
                }}
              >
                Adjust Further
              </GhostButton>
            </div>
          </div>
        ) : null}
        {note ? <p className="mt-3 text-sm text-[var(--muted)]">{note}</p> : null}
      </section>

      <section className="panel motion-card rounded-[28px] p-5">
        <h2 className="text-lg font-semibold tracking-tight">Next 48 hours</h2>
        <ol className="mt-4 grid gap-3">
          {upcoming.map((item) => (
            <li key={item.id} className="flex flex-col gap-3 rounded-2xl border border-[var(--line)] px-4 py-3 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="num text-xs font-medium text-[var(--accent)]">{formatWhen(item.at)}</p>
                <p className={`mt-1 text-sm font-medium ${item.done ? "text-[var(--faint)] line-through" : ""}`}>{item.title}</p>
                <p className="text-sm leading-6 text-[var(--muted)]">{item.detail}</p>
              </div>
              <div className="flex gap-2">
                <GhostButton onClick={() => store.toggleDone(item.id)}>{item.done ? "Undo" : "Check off"}</GhostButton>
                <GhostButton onClick={() => store.reschedule(item.id)}>Reschedule</GhostButton>
              </div>
            </li>
          ))}
        </ol>
      </section>
      {logOpen ? <LogModal onClose={() => setLogOpen(false)} /> : null}
    </div>
  );
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 ${strong ? "font-semibold" : ""}`}>
      <dt className="text-[var(--muted)]">{label}</dt>
      <dd className="num">{value}</dd>
    </div>
  );
}

function Slider({
  left,
  right,
  value,
  onChange,
}: {
  left: string;
  right: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="grid gap-2 text-xs font-medium text-[var(--muted)]">
      <span className="flex justify-between gap-3">
        <span>{left}</span>
        <span>{right}</span>
      </span>
      <input
        type="range"
        min={0}
        max={100}
        value={value}
        aria-label={`${left} to ${right}`}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <span className="num text-[var(--ink)]">{value}</span>
    </label>
  );
}

function LogModal({ onClose }: { onClose: () => void }) {
  const { logExpense } = useStore();
  const [tab, setTab] = useState<"manual" | "snap">("manual");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("Meal");
  const [nutrition, setNutrition] = useState<Nutrition>("Balanced");
  const [scanning, setScanning] = useState<string | null>(null);
  const timer = useRef<number | null>(null);

  function finish(entry: { title: string; amount: number; category: ExpenseCategory; nutrition: Nutrition | null }) {
    if (timer.current) window.clearTimeout(timer.current);
    setScanning(entry.title);
    timer.current = window.setTimeout(() => {
      logExpense(entry);
      onClose();
    }, 1000);
  }

  return (
    <Modal title="Quick log meal / expense" onClose={onClose}>
      <div className="mb-4 flex rounded-full bg-[var(--accent-soft)] p-1 text-sm">
        {(["manual", "snap"] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={`h-9 flex-1 rounded-full ${tab === item ? "bg-[var(--surface-strong)] font-semibold" : "text-[var(--muted)]"}`}
          >
            {item === "manual" ? "Manual entry" : "Snap receipt / meal"}
          </button>
        ))}
      </div>
      {tab === "manual" ? (
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            const value = Number(amount);
            if (!title.trim() || !Number.isFinite(value) || value <= 0) return;
            logExpense({
              title: title.trim(),
              amount: value,
              category,
              nutrition: category === "Transport" ? null : nutrition,
            });
            onClose();
          }}
        >
          <Field label="Title">
            <input className={fieldClass} value={title} onChange={(event) => setTitle(event.target.value)} required />
          </Field>
          <Field label="Amount (HK$)">
            <input
              className={`${fieldClass} num`}
              inputMode="decimal"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              required
            />
          </Field>
          <Field label="Category">
            <select className={fieldClass} value={category} onChange={(event) => setCategory(event.target.value as ExpenseCategory)}>
              {EXPENSE_CATEGORIES.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </Field>
          <Field label="Nutrition quality">
            <select className={fieldClass} value={nutrition} onChange={(event) => setNutrition(event.target.value as Nutrition)}>
              {NUTRITION_OPTIONS.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </Field>
          <PrimaryButton type="submit">Log entry</PrimaryButton>
        </form>
      ) : (
        <div className="grid gap-3">
          <p className="text-sm leading-6 text-[var(--muted)]">
            Upload a photo or use a sample. The scan is simulated and takes a second, then the entry is logged.
          </p>
          <label className="grid cursor-pointer place-items-center rounded-2xl border border-dashed border-[var(--line)] px-4 py-6 text-sm">
            Upload an image
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                const amount = 28 + (file.size % 69);
                finish({ title: "Scanned receipt", amount, category: "Meal", nutrition: "Balanced" });
              }}
            />
          </label>
          {PRESETS.map((preset) => (
            <button
              key={preset.title}
              type="button"
              onClick={() => finish(preset)}
              className="rounded-2xl border border-[var(--line)] px-4 py-3 text-left text-sm hover:bg-[var(--accent-soft)]"
            >
              {preset.title} — <span className="num">{hkd(preset.amount)}</span>
            </button>
          ))}
          {scanning ? <p className="text-sm font-medium text-[var(--accent)]">Scanning {scanning}…</p> : null}
        </div>
      )}
    </Modal>
  );
}
