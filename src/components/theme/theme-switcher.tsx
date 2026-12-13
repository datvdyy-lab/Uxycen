"use client";

import { Clock, Moon, Sun } from "lucide-react";
import { cn } from "@/lib/format";
import type { ThemeMode } from "@/lib/types";
import { useTheme } from "@/components/theme/theme-provider";

const MODES: Array<{ id: ThemeMode; label: string; icon: typeof Sun }> = [
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
  { id: "system", label: "System", icon: Clock },
];

export function ThemeSwitcher({ compact = false }: { compact?: boolean }) {
  const { mode, phase, setMode } = useTheme();
  const status =
    phase === "day" ? "Day · Light (06:00–18:00)" : "Night · Dark (18:00–06:00)";

  return (
    <div className={cn("flex flex-wrap items-center gap-2", compact && "justify-end")}>
      <div
        role="radiogroup"
        aria-label="Color theme"
        className="panel-strong flex items-center rounded-full p-1"
      >
        {MODES.map((item) => {
          const Icon = item.icon;
          const active = mode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={item.label}
              title={item.label}
              onClick={() => setMode(item.id)}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition",
                active
                  ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                  : "text-[var(--muted)] hover:text-[var(--ink)]",
              )}
            >
              <Icon size={14} strokeWidth={2.2} />
              <span className={compact ? "hidden xl:inline" : "hidden lg:inline"}>{item.label}</span>
            </button>
          );
        })}
      </div>
      {mode === "system" ? (
        <span className="num rounded-full border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium tracking-wide text-[var(--muted)]">
          {status}
        </span>
      ) : null}
    </div>
  );
}
