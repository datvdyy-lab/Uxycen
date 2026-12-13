"use client";

import { useState } from "react";
import { hkd } from "@/lib/format";
import { Num } from "@/components/brand";

const STEPS = [
  {
    n: "01",
    title: "Lock in non-negotiable guardrails",
    body: "Set the monthly savings floor, rent and other fixed costs, and the interviews that cannot move. Uxycen does this once. The HK$3,000 savings line is not a suggestion that gets bargained away on a Friday.",
    visual: "Guardrails",
    lines: ["Income HK$14,500", "Fixed costs HK$6,800", "Savings floor HK$3,000", "Discretionary pool HK$4,700"],
  },
  {
    n: "02",
    title: "Pitch any real-life change in plain English",
    body: "Tell Uxycen what you actually want to do. No category codes, no new spreadsheet tab. A sentence is enough.",
    visual: "Pitch",
    lines: ["Grab sushi tonight (~HK$180) and move interview prep to tomorrow morning."],
  },
  {
    n: "03",
    title: "Watch automatic cross-domain re-balancing",
    body: "The same decision touches money, meals, and the calendar. Tomorrow's safe-to-spend cap moves by a specific HK$ amount, the meal suggestion changes, and the task slides into a morning focus window. The interview time stays where it is.",
    visual: "Re-balance",
    lines: ["Tomorrow's cap drops by the overshoot", "Prep moves to 09:00", "Interview stays at 14:00", "Savings floor stays intact"],
  },
  {
    n: "04",
    title: "Inspect and edit what Uxycen learns",
    body: "Locking the plan writes a plain-English rule into the Memory Bank. You can edit the wording, pin it, turn it off, or delete it. Nothing the co-pilot remembers is hidden in a prompt you cannot see.",
    visual: "Memory",
    lines: ["Learned from dinner negotiation", "Social dinners are fine if tomorrow absorbs the difference", "Pin, edit, or delete"],
  },
];

export function HowSteps() {
  const [active, setActive] = useState(0);
  const step = STEPS[active];

  return (
    <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-start">
      <ol className="grid gap-4">
        {STEPS.map((item, index) => (
          <li key={item.n}>
            <button
              type="button"
              onClick={() => setActive(index)}
              className={`w-full rounded-3xl border p-5 text-left transition ${
                index === active
                  ? "border-[var(--accent)] bg-[var(--surface)] shadow-[var(--shadow)]"
                  : "border-[var(--line)] bg-transparent hover:bg-[var(--surface)]"
              }`}
            >
              <p className="num text-xs font-semibold tracking-[0.16em] text-[var(--accent)]">{item.n}</p>
              <h3 className="mt-2 text-xl font-semibold tracking-tight">{item.title}</h3>
              <p className="mt-3 text-sm leading-7 text-[var(--muted)]">{item.body}</p>
            </button>
          </li>
        ))}
      </ol>
      <aside className="panel sticky top-24 rounded-[28px] p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent)]">{step.visual}</p>
        <h3 className="mt-3 text-2xl font-semibold tracking-tight">{step.title}</h3>
        <ul className="mt-5 grid gap-3">
          {step.lines.map((line) => (
            <li key={line} className="rounded-2xl border border-[var(--line)] px-4 py-3 text-sm leading-6">
              {line.includes("HK$") ? <Num>{line}</Num> : line}
            </li>
          ))}
        </ul>
        <p className="mt-5 text-sm leading-6 text-[var(--muted)]">
          Worked with the fresh-grad defaults: <Num>{hkd(14500)}</Num> income, <Num>{hkd(6800)}</Num> fixed,{" "}
          <Num>{hkd(3000)}</Num> protected, <Num>18</Num> days left in the cycle.
        </p>
      </aside>
    </div>
  );
}
