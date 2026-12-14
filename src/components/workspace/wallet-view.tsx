"use client";

import { useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import { Num } from "@/components/brand";
import { useStore } from "@/components/workspace/store";
import { dayKey, shiftDays } from "@/lib/dates";
import { formatDayLabel, hkd, pct } from "@/lib/format";
import { EXPENSE_CATEGORIES, type ExpenseCategory } from "@/lib/types";

export function WalletView() {
  const { state, budget, deleteExpense } = useStore();
  const [filter, setFilter] = useState<"All" | ExpenseCategory>("All");
  const meals = state.expenses.filter((expense) => expense.category === "Meal" || expense.category === "Social");
  const average = meals.length ? meals.reduce((sum, expense) => sum + expense.amount, 0) / meals.length : 0;
  const balanced = meals.filter((expense) => expense.nutrition === "Balanced").length;
  const quick = meals.filter((expense) => expense.nutrition === "Quick Grab").length;
  const ratioBase = balanced + quick;
  const today = dayKey();
  const days = useMemo(() => {
    return Array.from({ length: 7 }, (_, index) => {
      const key = shiftDays(today, index - 6);
      const spent = state.expenses
        .filter((expense) => expense.dayKey === key)
        .reduce((sum, expense) => sum + expense.amount, 0);
      const cap = key === today ? budget.dailyCap : (state.dayMeta[key]?.cap ?? budget.dailyCap);
      const negotiated = key === today ? state.negotiatedToday : Boolean(state.dayMeta[key]?.negotiated);
      return { key, spent, cap, negotiated, label: formatDayLabel(key) };
    });
  }, [budget.dailyCap, state.dayMeta, state.expenses, state.negotiatedToday, today]);
  const peak = Math.max(...days.map((day) => Math.max(day.spent, day.cap)), 1);
  const rows = state.expenses
    .filter((expense) => filter === "All" || expense.category === filter)
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="grid gap-5">
      <div className="grid gap-3 md:grid-cols-3">
        <Kpi label="Monthly savings guardrail" value={hkd(state.savingsFloor)} note="Intact on every negotiation" />
        <Kpi label="Average cost per meal" value={hkd(average)} note={`${meals.length} meals and social plates`} />
        <Kpi
          label="Balanced vs quick-grab"
          value={ratioBase ? pct((balanced / ratioBase) * 100) : "—"}
          note={`${balanced} balanced · ${quick} quick grab`}
        />
      </div>
      <section className="panel motion-card rounded-[28px] p-5">
        <h2 className="text-lg font-semibold tracking-tight">Seven days against the cap</h2>
        <p className="text-sm text-[var(--muted)]">Highlighted days were re-balanced by negotiated co-planning.</p>
        <div className="mt-6 flex h-52 items-end gap-3">
          {days.map((day) => (
            <div key={day.key} className="flex flex-1 flex-col items-center gap-2">
              <div className="relative flex h-40 w-full items-end justify-center">
                <div
                  className="absolute bottom-0 w-5 rounded-full bg-[var(--ring-track)]"
                  style={{ height: `${(day.cap / peak) * 100}%` }}
                />
                <div
                  className="relative w-5 rounded-full"
                  style={{
                    height: `${Math.max(4, (day.spent / peak) * 100)}%`,
                    background: day.negotiated ? "var(--accent-2)" : "var(--accent)",
                  }}
                />
              </div>
              <span className="text-[11px] text-[var(--faint)]">{day.label}</span>
              <span className="num text-[11px]">{hkd(day.spent)}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="panel motion-card rounded-[28px] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold tracking-tight">Ledger</h2>
          <div className="flex flex-wrap gap-2">
            {(["All", ...EXPENSE_CATEGORIES] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setFilter(item)}
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  filter === item ? "bg-[var(--accent)] text-[var(--accent-ink)]" : "border border-[var(--line)]"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
        <ul className="mt-4 divide-y divide-[var(--line)]">
          {rows.map((expense) => (
            <li key={expense.id} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{expense.title}</p>
                <p className="mt-1 flex flex-wrap gap-2 text-[11px]">
                  <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5">{expense.category}</span>
                  {expense.nutrition ? (
                    <span className="rounded-full bg-[var(--accent-2-soft)] px-2 py-0.5">{expense.nutrition}</span>
                  ) : null}
                  <span className="num text-[var(--faint)]">{expense.dayKey}</span>
                </p>
              </div>
              <span className="num text-sm font-semibold">{hkd(expense.amount)}</span>
              <button type="button" aria-label={`Delete ${expense.title}`} onClick={() => deleteExpense(expense.id)} className="text-[var(--danger)]">
                <Trash2 size={16} />
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Kpi({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <article className="panel motion-card rounded-[24px] p-5">
      <p className="text-sm text-[var(--muted)]">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight">
        <Num>{value}</Num>
      </p>
      <p className="mt-1 text-xs text-[var(--faint)]">{note}</p>
    </article>
  );
}
