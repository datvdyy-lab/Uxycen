import Image from "next/image";
import { cn } from "@/lib/format";

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold tracking-[-0.03em]", className)}>
      <Image src="/uxycen-mark.png" alt="" width={641} height={628} unoptimized loading="eager" className="h-[22px] w-auto" />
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
