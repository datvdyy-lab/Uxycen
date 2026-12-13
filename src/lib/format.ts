export function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

export function hkd(value: number) {
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(roundMoney(value));
  const digits = Number.isInteger(abs) ? 0 : 2;
  const body = abs.toLocaleString("en-HK", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return `${sign}HK$${body}`;
}

export function pct(value: number) {
  return `${Math.round(value)}%`;
}

export function formatWhen(iso: string) {
  return new Date(iso).toLocaleString("en-HK", {
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatClock(date = new Date()) {
  return date.toLocaleTimeString("en-HK", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDayLabel(dayKey: string) {
  const [year, month, day] = dayKey.split("-").map(Number);
  const date = new Date(year, (month ?? 1) - 1, day ?? 1);
  return date.toLocaleDateString("en-HK", { weekday: "short" });
}

export function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

export function savingsGuard(floor: number) {
  return `${hkd(floor)}/mo Savings Floor: INTACT ✓`;
}

export const DEADLINE_GUARD = "Hard Deadlines: SAFE ✓";
