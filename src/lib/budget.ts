import { dayKey } from "@/lib/dates";
import { hkd, roundMoney } from "@/lib/format";
import type { AppState, BudgetSnapshot } from "@/lib/types";

export function poolOf(state: Pick<AppState, "monthlyIncome" | "fixedCosts" | "savingsFloor">) {
  return roundMoney(state.monthlyIncome - state.fixedCosts - state.savingsFloor);
}

export function spentOn(state: AppState, key = dayKey()) {
  return roundMoney(
    state.expenses
      .filter((expense) => expense.inPool && expense.dayKey === key)
      .reduce((sum, expense) => sum + expense.amount, 0),
  );
}

export function deriveBudget(state: AppState) {
  const pool = poolOf(state);
  const days = state.cycleDaysRemaining > 0 ? state.cycleDaysRemaining : 1;
  const calculated = roundMoney(pool / days);
  const dailyCap = state.dailyCapOverride == null ? calculated : roundMoney(state.dailyCapOverride);
  const spent = spentOn(state);
  const remainingToday = roundMoney(dailyCap - spent);
  const tomorrowCap = roundMoney(Math.max(0, dailyCap + state.tomorrowCapDelta));
  const factor = 0.72 + (state.vibes.saveTreat / 100) * 0.46;
  const recommended = roundMoney(dailyCap * factor);
  return { pool, dailyCap, spent, remainingToday, tomorrowCap, recommended };
}

export function toSnapshot(state: AppState): BudgetSnapshot {
  const budget = deriveBudget(state);
  return {
    monthlyIncome: state.monthlyIncome,
    fixedCosts: state.fixedCosts,
    savingsFloor: state.savingsFloor,
    pool: budget.pool,
    cycleDaysRemaining: state.cycleDaysRemaining,
    dailyCap: budget.dailyCap,
    spentToday: budget.spent,
    remainingToday: budget.remainingToday,
    tomorrowCap: budget.tomorrowCap,
  };
}

export function pacingLabel(chillGrind: number) {
  if (chillGrind < 34) return "Lighter pace — one focus block, then stop.";
  if (chillGrind > 66) return "Grind pace — two deep-work blocks before dinner.";
  return "Steady pace — protect the next deadline and leave an evening buffer.";
}

export function mealBanner(state: AppState, recommended: number) {
  const interviewToday = state.timeline.some((item) => {
    if (item.done || item.kind !== "career") return false;
    return dayKey(new Date(item.at)) === dayKey();
  });
  const prep = state.vibes.grabPrep;
  if (prep < 34) {
    return interviewToday
      ? `Quick grab before the interview. Hold the line near ${hkd(Math.min(65, recommended))}.`
      : "Quick grab day — a cafe set or a convenience-store meal, then back to applications.";
  }
  if (prep > 66) {
    return "Home prep day — rice, greens, and something already in the fridge. Aim under HK$40.";
  }
  return interviewToday
    ? "Balanced interview-day lunch near the MTR, around HK$55, before you need to be sharp."
    : "Balanced plate today — a proper lunch inside the daily cap, not a string of snacks.";
}

export function memoryImpact(state: AppState, dailyCap: number, tomorrowCap: number) {
  const active = state.memories.filter((card) => card.active);
  const pinned = active.filter((card) => card.pinned).length;
  const learned = active.length - pinned;
  const shift = roundMoney(tomorrowCap - dailyCap);
  const shiftText =
    Math.abs(shift) < 0.5
      ? "tomorrow's cap matches today's base"
      : shift < 0
        ? `tomorrow's cap is ${hkd(Math.abs(shift))} tighter`
        : `tomorrow's cap is ${hkd(shift)} looser`;
  return `${active.length} active rules are shaping today (${pinned} pinned, ${learned} learned). The savings floor stays ${hkd(state.savingsFloor)} and ${shiftText}.`;
}
