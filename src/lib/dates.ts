export function dayKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function atLocal(dayOffset: number, hour: number, minute = 0) {
  const date = new Date();
  date.setDate(date.getDate() + dayOffset);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

export function shiftDays(dayKeyValue: string, offset: number) {
  const [year, month, day] = dayKeyValue.split("-").map(Number);
  const date = new Date(year, (month ?? 1) - 1, day ?? 1);
  date.setDate(date.getDate() + offset);
  return dayKey(date);
}

const WEEKDAYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const;

export function parseClock(text: string) {
  const match = text.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2] ?? "0");
  const meridiem = match[3].toLowerCase();
  if (meridiem === "pm" && hour < 12) hour += 12;
  if (meridiem === "am" && hour === 12) hour = 0;
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
}

export function nextWeekday(name: string, hour: number, minute: number) {
  const target = WEEKDAYS.indexOf(name.toLowerCase() as (typeof WEEKDAYS)[number]);
  if (target < 0) return null;
  const now = new Date();
  const date = new Date(now);
  let diff = (target - now.getDay() + 7) % 7;
  date.setDate(now.getDate() + diff);
  date.setHours(hour, minute, 0, 0);
  if (date.getTime() <= now.getTime()) {
    diff = diff === 0 ? 7 : diff + 7;
    date.setDate(now.getDate() + diff);
    date.setHours(hour, minute, 0, 0);
  }
  return date;
}

export function clampOffset(offsetMinutes: number | undefined) {
  if (typeof offsetMinutes !== "number" || !Number.isFinite(offsetMinutes)) {
    return new Date().getTimezoneOffset();
  }
  return Math.max(-14 * 60, Math.min(14 * 60, Math.trunc(offsetMinutes)));
}

/** Treat UTC fields on this date as the user's wall clock, then return the real instant. */
export function fromWall(offsetMinutes: number, wall: Date) {
  return new Date(wall.getTime() + offsetMinutes * 60_000);
}

export function wallNow(offsetMinutes: number) {
  return new Date(Date.now() - offsetMinutes * 60_000);
}

export function formatWall(iso: string, offsetMinutes: number) {
  const wall = new Date(new Date(iso).getTime() - offsetMinutes * 60_000);
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const hour24 = wall.getUTCHours();
  const minute = wall.getUTCMinutes();
  const suffix = hour24 >= 12 ? "pm" : "am";
  const hour12 = hour24 % 12 || 12;
  return `${weekdays[wall.getUTCDay()]} ${hour12}:${String(minute).padStart(2, "0")} ${suffix}`;
}

export function nextWeekdayAt(name: string, hour: number, minute: number, offsetMinutes: number) {
  const target = WEEKDAYS.indexOf(name.toLowerCase() as (typeof WEEKDAYS)[number]);
  if (target < 0) return null;
  const nowWall = wallNow(offsetMinutes);
  const diff = (target - nowWall.getUTCDay() + 7) % 7;
  const wall = new Date(nowWall);
  wall.setUTCDate(nowWall.getUTCDate() + diff);
  wall.setUTCHours(hour, minute, 0, 0);
  let instant = fromWall(offsetMinutes, wall);
  if (instant.getTime() <= Date.now()) {
    wall.setUTCDate(wall.getUTCDate() + 7);
    instant = fromWall(offsetMinutes, wall);
  }
  return instant;
}

export function upcoming(dayOffset: number, hour: number, minute = 0) {
  const date = new Date();
  date.setDate(date.getDate() + dayOffset);
  date.setHours(hour, minute, 0, 0);
  if (date.getTime() <= Date.now()) {
    date.setDate(date.getDate() + 1);
  }
  return date.toISOString();
}
