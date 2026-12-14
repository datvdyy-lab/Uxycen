export const LOCKDOWN_LOCAL_KEY = "uxycen_lockdown_until";
export const LOCKDOWN_COOKIE = "uxycen_lockdown";
export const LOCKDOWN_MS = 24 * 60 * 60 * 1000;

export type LockdownRecord = {
  endsAt: string | null;
  updatedAt: string;
};

export function newerLockdown(left: LockdownRecord | null, right: LockdownRecord | null) {
  if (!left) return right;
  if (!right) return left;
  const leftTime = Date.parse(left.updatedAt);
  const rightTime = Date.parse(right.updatedAt);
  if (!Number.isFinite(leftTime)) return right;
  if (!Number.isFinite(rightTime)) return left;
  return leftTime >= rightTime ? left : right;
}

export function isLockdownActive(record: LockdownRecord | null, now = Date.now()) {
  if (!record?.endsAt) return false;
  const time = Date.parse(record.endsAt);
  return Number.isFinite(time) && time > now;
}

export function parseLockdownCookie(value: string | undefined | null): LockdownRecord | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as Partial<LockdownRecord>;
    if (typeof parsed.updatedAt !== "string") return null;
    return {
      endsAt: typeof parsed.endsAt === "string" ? parsed.endsAt : null,
      updatedAt: parsed.updatedAt,
    };
  } catch {
    return null;
  }
}

export function readLocalLockdown(): LockdownRecord | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(LOCKDOWN_LOCAL_KEY);
  if (!raw) return null;
  if (raw.startsWith("{")) return parseLockdownCookie(raw);
  const time = Date.parse(raw);
  if (!Number.isFinite(time)) return null;
  return { endsAt: new Date(time).toISOString(), updatedAt: new Date(0).toISOString() };
}

export function writeLocalLockdown(record: LockdownRecord | null) {
  if (!record || !isLockdownActive(record)) {
    localStorage.removeItem(LOCKDOWN_LOCAL_KEY);
    return;
  }
  localStorage.setItem(LOCKDOWN_LOCAL_KEY, JSON.stringify(record));
}

export const lockdownBoot = `(function(){try{var nav=performance.getEntriesByType("navigation")[0];if(nav&&nav.type==="reload")sessionStorage.removeItem("uxycen_developer_until");var raw=localStorage.getItem("uxycen_lockdown_until");if(!raw)return;var until=raw;if(raw.charAt(0)==="{"){try{until=JSON.parse(raw).endsAt||""}catch(e){return}}var time=Date.parse(until);if(!time||time<=Date.now()){localStorage.removeItem("uxycen_lockdown_until");return}var path=location.pathname;if(path==="/")return;if(path==="/developer"){var exp=Number(sessionStorage.getItem("uxycen_developer_until"));if(exp>Date.now())return}location.replace("/")}catch(e){}})();`;
