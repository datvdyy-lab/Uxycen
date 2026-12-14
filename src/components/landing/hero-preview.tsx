"use client";

import { useState } from "react";
import { SpendRing } from "@/components/spend-ring";
import { negotiateLocally } from "@/lib/uxycen-engine";
import { hkd } from "@/lib/format";
import { QUICK_PITCHES, type NegotiateInput, type NegotiateResult } from "@/lib/types";
import { Num } from "@/components/brand";

const DEMO_BUDGET = {
  monthlyIncome: 14500,
  fixedCosts: 6800,
  savingsFloor: 3000,
  pool: 4700,
  cycleDaysRemaining: 18,
  dailyCap: 261.11,
  spentToday: 148,
  remainingToday: 113.11,
  tomorrowCap: 261.11,
};

function demoInput(pitch: string): NegotiateInput {
  const tonight = new Date();
  tonight.setHours(20, 30, 0, 0);
  const morning = new Date();
  morning.setDate(morning.getDate() + 1);
  morning.setHours(9, 30, 0, 0);
  const interview = new Date();
  interview.setHours(14, 0, 0, 0);
  if (interview.getTime() < Date.now()) interview.setDate(interview.getDate() + 1);
  return {
    pitch,
    budget: DEMO_BUDGET,
    timeline: [
      {
        id: "prep-cathay",
        title: "Interview prep: Cathay story bank",
        at: tonight.toISOString(),
        kind: "focus",
        done: false,
      },
      {
        id: "portfolio",
        title: "Portfolio case study",
        at: morning.toISOString(),
        kind: "focus",
        done: false,
      },
      {
        id: "cathay-interview",
        title: "Cathay Digital interview",
        at: interview.toISOString(),
        kind: "career",
        done: false,
      },
    ],
    memory: [],
    vibes: { chillGrind: 62, saveTreat: 40, grabPrep: 55 },
  };
}

const SAMPLE: Pick<NegotiateResult, "whatYouGet" | "howRebalances" | "guardrails"> = {
  whatYouGet:
    "Sushi with friends is approved at HK$180, and interview prep comes off tonight.",
  howRebalances:
    "Today has HK$113.11 left inside the HK$261.11 cap, so the overshoot lands on tomorrow and the prep block moves to 09:00.",
  guardrails: {
    savings: "HK$3,000/mo Savings Floor: INTACT ✓",
    deadlines: "Hard Deadlines: SAFE ✓",
  },
};

export function HeroPreview({ studio = false }: { studio?: boolean }) {
  const [pitch, setPitch] = useState<string>(QUICK_PITCHES[0]);
  const [result, setResult] = useState<typeof SAMPLE | null>(null);
  const offer = result ?? SAMPLE;

  function run(next: string) {
    setPitch(next);
    setResult(negotiateLocally(demoInput(next)));
  }

  return (
    <div className={studio ? "panel motion-card rounded-[28px] p-5 md:p-7" : "panel motion-card rounded-[28px] p-5"}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium tracking-[-0.01em] text-[var(--accent)]">
          Negotiated co-planning
        </p>
        <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent)]">
          Live preview
        </span>
      </div>
      <div className={`mt-5 grid items-center gap-5 ${studio ? "md:grid-cols-[auto_1fr]" : ""}`}>
        <SpendRing spent={DEMO_BUDGET.spentToday} cap={DEMO_BUDGET.dailyCap} />
        <div>
          <p className="text-sm text-[var(--muted)]">Spent today against the daily cap</p>
          <p className="mt-1 text-sm leading-6 text-[var(--ink)]">
            <Num>{hkd(DEMO_BUDGET.monthlyIncome)}</Num> income − <Num>{hkd(DEMO_BUDGET.fixedCosts)}</Num> fixed −{" "}
            <Num>{hkd(DEMO_BUDGET.savingsFloor)}</Num> savings = <Num>{hkd(DEMO_BUDGET.pool)}</Num> over{" "}
            <Num>{DEMO_BUDGET.cycleDaysRemaining}</Num> days.
          </p>
          <p className="mt-2 text-sm text-[var(--muted)]">
            <Num>{hkd(DEMO_BUDGET.remainingToday)}</Num> left today before a plan has to move.
          </p>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        {QUICK_PITCHES.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => run(item)}
            className={`motion-press rounded-full border px-3 py-1.5 text-left text-xs leading-5 ${
              pitch === item
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--ink)]"
                : "border-[var(--line)] text-[var(--muted)] hover:text-[var(--ink)]"
            }`}
          >
            {item}
          </button>
        ))}
      </div>
      <div className="mt-4 rounded-2xl border border-[var(--line)] bg-[var(--accent-soft)] p-4">
        <p className="text-xs font-medium tracking-[-0.01em] text-[var(--faint)]">Counter-offer</p>
        <p className="mt-2 text-sm font-medium leading-6">{offer.whatYouGet}</p>
        <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{offer.howRebalances}</p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs font-medium text-[var(--good)]">
          <span className="num rounded-full bg-[var(--good-soft)] px-2.5 py-1">{offer.guardrails.savings}</span>
          <span className="rounded-full bg-[var(--good-soft)] px-2.5 py-1">{offer.guardrails.deadlines}</span>
        </div>
      </div>
    </div>
  );
}
