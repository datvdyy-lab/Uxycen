import { clampOffset, formatWall, fromWall, nextWeekdayAt, parseClock, wallNow } from "@/lib/dates";
import { DEADLINE_GUARD, hkd, roundMoney, savingsGuard } from "@/lib/format";
import type {
  ExpenseCategory,
  NegotiateInput,
  NegotiatePatch,
  NegotiateResult,
  Nutrition,
  TimelineOp,
} from "@/lib/types";

function parseSpend(text: string) {
  const match = text.match(
    /HK\$\s*([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)/i,
  );
  if (!match?.[1]) return null;
  const value = Number(match[1].replace(/,/g, ""));
  return Number.isFinite(value) ? value : null;
}

function placeIn(text: string) {
  const match = text.match(
    /\b(quarry bay|central|admiralty|wan chai|tsim sha tsui|kowloon bay|tai koo|sha tin)\b/i,
  );
  if (!match) return "Hong Kong";
  return match[1].replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function sentence(parts: string[]) {
  return parts.filter(Boolean).join(" ");
}

export function negotiateLocally(input: NegotiateInput): NegotiateResult {
  const offset = clampOffset(input.timeZoneOffsetMinutes);
  const when = (iso: string) => formatWall(iso, offset);
  const pitch = input.pitch.trim();
  const { budget } = input;
  const ceilingMatch = pitch.match(/under\s*HK\$\s*([0-9]+(?:\.[0-9]{1,2})?)/i);
  const ceiling = ceilingMatch ? Number(ceilingMatch[1]) : null;
  const namedSpend = ceiling == null ? parseSpend(pitch) : null;
  const social = /sushi|friends|hotpot|drinks|yum cha|dim sum|dinner/i.test(pitch);
  const skipPrep = /skip\s+(?:interview\s+)?prep/i.test(pitch);
  const pushPortfolio = /portfolio/i.test(pitch) && /push|tomorrow|move|shift/i.test(pitch);
  const exhausted = /exhaust|tired|burnt|burned out|wiped/i.test(pitch);
  const newInterview =
    /interview\s+invite|final[-\s]?round/i.test(pitch) ||
    (/interview/i.test(pitch) && !/prep/i.test(pitch) && /\bat\s+\d/i.test(pitch));

  const ops: TimelineOp[] = [];
  let expense: NegotiatePatch["expense"] = null;
  let delta = 0;
  const got: string[] = [];
  const moves: string[] = [];
  let memory: NegotiatePatch["memory"] = null;

  const room = Math.max(0, budget.remainingToday);

  if (ceiling != null && social) {
    const amount = roundMoney(Math.min(42, Math.max(28, ceiling - 8)));
    expense = {
      title: `Dinner under ${hkd(ceiling)}`,
      amount,
      category: "Meal",
      nutrition: input.vibes.grabPrep > 60 ? "Balanced" : "Quick Grab",
    };
    got.push(
      `Dinner stays under ${hkd(ceiling)} — Uxycen locks a ${hkd(amount)} plate instead of guessing.`,
    );
    if (amount <= room) {
      const gift = roundMoney(Math.min(20, room - amount));
      if (gift > 0) {
        delta += gift;
        moves.push(
          `Tonight comes in ${hkd(roundMoney(room - amount))} under today's remaining room, so tomorrow's safe-to-spend rises by ${hkd(gift)}, from ${hkd(budget.tomorrowCap)} to ${hkd(roundMoney(budget.tomorrowCap + gift))}.`,
        );
      }
    }
  } else if (namedSpend != null && (social || namedSpend >= 40)) {
    const category: ExpenseCategory = social ? "Social" : "Meal";
    const nutrition: Nutrition = namedSpend >= 150 ? "Indulgent" : "Balanced";
    const title = /sushi/i.test(pitch)
      ? "Sushi dinner with friends"
      : social
        ? "Dinner out"
        : "Planned spend";
    expense = { title, amount: namedSpend, category, nutrition };
    const overflow = roundMoney(Math.max(0, namedSpend - room));
    got.push(
      `${title} is approved at ${hkd(namedSpend)}${social ? " — the plan bends around the evening you actually want" : ""}.`,
    );
    if (overflow > 0) {
      delta -= overflow;
      moves.push(
        `Today has ${hkd(room)} left inside the ${hkd(budget.dailyCap)} cap, so ${hkd(overflow)} of overshoot moves onto tomorrow. Tomorrow's safe-to-spend drops from ${hkd(budget.tomorrowCap)} to ${hkd(roundMoney(Math.max(0, budget.tomorrowCap - overflow)))}.`,
      );
    } else {
      moves.push(
        `The ${hkd(namedSpend)} fits inside today's remaining ${hkd(room)}. Tomorrow's cap holds at ${hkd(budget.tomorrowCap)} — a HK$0 shift.`,
      );
    }
    memory = {
      category: "Behavioral Patterns",
      rule: `Social dinners around ${hkd(namedSpend)} are acceptable when tomorrow's safe-to-spend absorbs any overshoot and the ${hkd(budget.savingsFloor)} savings floor stays untouched.`,
      source: "Learned from dinner negotiation",
    };
  }

  if (skipPrep || exhausted) {
    const prep = input.timeline.find(
      (item) => !item.done && /prep/i.test(item.title) && !/portfolio/i.test(item.title),
    );
    if (prep) {
      const at = nextMorning(offset);
      ops.push({
        op: "move",
        id: prep.id,
        at,
        detail: "Moved off tonight so the evening can actually recover.",
      });
      got.push("Interview prep is off tonight.");
      moves.push(`That prep block moves to ${when(at)}, while the interview itself stays put.`);
      memory = memory ?? {
        category: "Energy & Schedule",
        rule: "When the evening is spent or overloaded, move interview prep to the next morning and leave the hard interview time alone.",
        source: "Learned from reschedule",
      };
    }
  }

  if (pushPortfolio || (exhausted && /portfolio/i.test(pitch))) {
    const task = input.timeline.find((item) => !item.done && /portfolio/i.test(item.title));
    const at = nextMorning(offset);
    if (task) {
      ops.push({
        op: "move",
        id: task.id,
        at,
        detail: "Shifted to a morning focus window.",
      });
    } else {
      ops.push({
        op: "add",
        title: "Portfolio case study",
        at,
        kind: "focus",
        detail: "Morning focus window after a heavy day.",
      });
    }
    got.push("The portfolio task moves to tomorrow morning.");
    moves.push(`Portfolio work sits at ${when(at)}, when focus is usually higher than late evening.`);
    if (!memory) {
      memory = {
        category: "Energy & Schedule",
        rule: "Heavy portfolio work moves to the next morning after an exhausted day, instead of forcing a late-night session.",
        source: "Learned from reschedule",
      };
    }
  }

  if (newInterview) {
    const clock = parseClock(pitch) ?? { hour: 10, minute: 0 };
    const weekday = pitch.match(
      /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i,
    );
    const interview = weekday
      ? nextWeekdayAt(weekday[1], clock.hour, clock.minute, offset)
      : nextWeekdayAt("thursday", clock.hour, clock.minute, offset);
    const at = (interview ?? new Date()).toISOString();
    const place = placeIn(pitch);
    const prepWall = new Date(new Date(at).getTime() - offset * 60_000);
    prepWall.setUTCDate(prepWall.getUTCDate() - 1);
    prepWall.setUTCHours(20, 0, 0, 0);
    const prepAt = fromWall(offset, prepWall);
    const mealAt = new Date(at);
    mealAt.setMinutes(mealAt.getMinutes() - 80);
    ops.push({
      op: "add",
      title: `Final-round interview · ${place}`,
      at,
      kind: "career",
      detail: "Hard deadline. Do not slide this block.",
    });
    ops.push({
      op: "add",
      title: "Interview prep block",
      at: prepAt.toISOString(),
      kind: "focus",
      detail: "Story bank and one company-specific example.",
    });
    ops.push({
      op: "add",
      title: `Smart meal before ${place}`,
      at: mealAt.toISOString(),
      kind: "meal",
      detail: "Balanced plate around HK$55, plus Island line fare around HK$22.",
    });
    got.push(`The final round is on the timeline at ${when(at)} in ${place}.`);
    moves.push(
      `Tomorrow's cap stays ${hkd(budget.tomorrowCap)} (HK$0 change). The interview day keeps a HK$55 meal and about HK$22 for the MTR inside that day's existing cap, and a prep block lands the evening before.`,
    );
    memory = {
      category: "Energy & Schedule",
      rule: `Final-round mornings, including ${place}, keep a prep block the evening before and a ~HK$55 meal plus transit inside the daily cap.`,
      source: "Learned from interview pitch",
    };
  }

  if (!got.length) {
    got.push(
      "Nothing in that pitch needs a new expense or a moved deadline, so today stays as it is.",
    );
    moves.push(
      `Tomorrow's safe-to-spend holds at ${hkd(budget.tomorrowCap)}. Name a HK$ amount, a meal, or a task to move and Uxycen will re-balance from there.`,
    );
  }

  const patch: NegotiatePatch = {
    tomorrowCapDelta: roundMoney(delta),
    expense,
    timelineOps: ops,
    memory,
  };

  return {
    engine: "Smart Engine",
    whatYouGet: sentence(got),
    howRebalances: sentence(moves),
    guardrails: {
      savings: savingsGuard(budget.savingsFloor),
      deadlines: DEADLINE_GUARD,
    },
    patch,
  };
}

function nextMorning(offset: number) {
  const wall = wallNow(offset);
  wall.setUTCDate(wall.getUTCDate() + 1);
  wall.setUTCHours(9, 0, 0, 0);
  return fromWall(offset, wall).toISOString();
}

export function protectResult(result: NegotiateResult, input: NegotiateInput): NegotiateResult {
  const expense = result.patch.expense;
  const safeExpense =
    expense && expense.amount > input.budget.pool
      ? { ...expense, amount: input.budget.pool }
      : expense;
  const delta = Math.max(-2000, Math.min(800, result.patch.tomorrowCapDelta || 0));
  return {
    ...result,
    whatYouGet: result.whatYouGet.trim(),
    howRebalances: result.howRebalances.trim(),
    guardrails: {
      savings: savingsGuard(input.budget.savingsFloor),
      deadlines: DEADLINE_GUARD,
    },
    patch: {
      ...result.patch,
      tomorrowCapDelta: roundMoney(delta),
      expense: safeExpense ?? null,
      timelineOps: Array.isArray(result.patch.timelineOps) ? result.patch.timelineOps : [],
      memory: result.patch.memory ?? null,
    },
  };
}
