import { cn } from "@/lib/format";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold tracking-[-0.03em]", className)}>
      <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
        <circle cx="11" cy="11" r="8.25" fill="none" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.6" />
        <path
          d="M11 3.2a7.8 7.8 0 0 1 6.4 11.6"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
      Uxycen
    </span>
  );
}

export function NeptuneMark({ className, size = 22 }: { className?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="7.2" fill="currentColor" fillOpacity="0.16" />
      <circle cx="16" cy="16" r="5.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <ellipse cx="16" cy="16" rx="11" ry="3.4" fill="none" stroke="currentColor" strokeWidth="1.4" transform="rotate(-18 16 16)" />
    </svg>
  );
}

export function Num({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("num", className)}>{children}</span>;
}
