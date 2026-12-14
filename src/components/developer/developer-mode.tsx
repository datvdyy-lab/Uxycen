"use client";

import { createContext, useContext, useSyncExternalStore } from "react";
import { activateDeveloperMode, clearDeveloperModeIfReloaded, clearExpiredDeveloperMode, readDeveloperExpiry } from "@/lib/developer-mode";

if (typeof window !== "undefined") clearDeveloperModeIfReloaded();

function subscribe(onChange: () => void) {
  const tick = () => {
    clearExpiredDeveloperMode();
    onChange();
  };
  const id = window.setInterval(tick, 1000);
  window.addEventListener("uxycen-developer", onChange);
  return () => {
    window.clearInterval(id);
    window.removeEventListener("uxycen-developer", onChange);
  };
}

function snapshot() {
  return readDeveloperExpiry();
}

function serverSnapshot() {
  return null;
}

function subscribeReady() {
  return () => undefined;
}

function readySnapshot() {
  return true;
}

function readyServerSnapshot() {
  return false;
}

type DeveloperValue = {
  active: boolean;
  ready: boolean;
  expiresAt: number | null;
  activate: () => void;
};

const DeveloperContext = createContext<DeveloperValue | null>(null);

export function DeveloperModeProvider({ children }: { children: React.ReactNode }) {
  const expiresAt = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const ready = useSyncExternalStore(subscribeReady, readySnapshot, readyServerSnapshot);
  return (
    <DeveloperContext.Provider
      value={{
        active: expiresAt !== null,
        ready,
        expiresAt,
        activate: () => {
          activateDeveloperMode();
        },
      }}
    >
      {children}
    </DeveloperContext.Provider>
  );
}

export function useDeveloper() {
  const value = useContext(DeveloperContext);
  if (!value) throw new Error("DeveloperModeProvider is missing");
  return value;
}
