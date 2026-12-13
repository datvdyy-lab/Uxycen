import { hkd, pct } from "@/lib/format";
import { Num } from "@/components/brand";

export function SpendRing({
  spent,
  cap,
  label = "Safe to spend",
  size = 176,
}: {
  spent: number;
  cap: number;
  label?: string;
  size?: number;
}) {
  const radius = 68;
  const circumference = 2 * Math.PI * radius;
  const ratio = cap <= 0 ? 0 : spent / cap;
  const dash = Math.min(Math.max(ratio, 0), 1) * circumference;
  const over = spent > cap + 0.009;

  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 176 176" className="-rotate-90" aria-hidden="true">
        <circle cx="88" cy="88" r={radius} fill="none" stroke="var(--ring-track)" strokeWidth="12" />
        <circle
          cx="88"
          cy="88"
          r={radius}
          fill="none"
          stroke={over ? "var(--warn)" : "var(--ring-spend)"}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference}`}
          className="transition-[stroke-dasharray] duration-500"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--faint)]">{label}</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight">
            <Num>{hkd(spent)}</Num>
          </p>
          <p className="text-xs text-[var(--muted)]">
            of <Num>{hkd(cap)}</Num>
          </p>
          <p className="mt-1 text-xs font-medium text-[var(--accent)]">
            <Num>{pct(Math.max(0, ratio * 100))}</Num>
          </p>
        </div>
      </div>
    </div>
  );
}
