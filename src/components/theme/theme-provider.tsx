"use client";

import { createContext, useContext, useLayoutEffect, useSyncExternalStore } from "react";
import { syncTheme } from "@/lib/remote-sync";
import type { ThemeMode } from "@/lib/types";

type Phase = "day" | "night";

type ThemeValue = {
  mode: ThemeMode;
  phase: Phase;
  resolved: "light" | "dark";
  setMode: (mode: ThemeMode) => void;
};

const ThemeContext = createContext<ThemeValue | null>(null);
const STORAGE_KEY = "uxycen-theme";

function readMode(): ThemeMode {
  const value = localStorage.getItem(STORAGE_KEY);
  if (value === "light" || value === "dark" || value === "system") return value;
  return "system";
}

function phaseOf(date = new Date()): Phase {
  const hour = date.getHours();
  return hour >= 6 && hour < 18 ? "day" : "night";
}

function bucket() {
  return Math.floor(Date.now() / 60000);
}

function subscribe(onStoreChange: () => void) {
  const notify = () => onStoreChange();
  window.addEventListener("storage", notify);
  window.addEventListener("uxycen-theme", notify);
  const id = window.setInterval(notify, 60000);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener("uxycen-theme", notify);
    window.clearInterval(id);
  };
}

function snapshot() {
  const mode = readMode();
  const phase = phaseOf();
  const tick = mode === "system" ? bucket() : 0;
  return `${mode}|${phase}|${tick}`;
}

function serverSnapshot() {
  return "system|day|0";
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const snap = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const [mode, phase] = snap.split("|") as [ThemeMode, Phase];
  const resolved = mode === "system" ? (phase === "day" ? "light" : "dark") : mode;

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = resolved;
    document.documentElement.dataset.themeMode = mode;
    document.documentElement.style.colorScheme = resolved;
  }, [mode, resolved]);

  const value: ThemeValue = {
    mode,
    phase,
    resolved,
    setMode(next) {
      localStorage.setItem(STORAGE_KEY, next);
      window.dispatchEvent(new Event("uxycen-theme"));
      void syncTheme(next);
    },
  };

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("ThemeProvider is missing");
  return value;
}
