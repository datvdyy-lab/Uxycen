"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { isDeveloperMode } from "@/lib/developer-mode";
import { isLockdownActive, newerLockdown, readLocalLockdown, writeLocalLockdown, type LockdownRecord } from "@/lib/lockdown";
import { signOut } from "@/lib/remote-sync";

type Status = {
  active: boolean;
  authoritative: boolean;
  record: LockdownRecord | null;
};

export function LockdownGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const status = await loadStatus();
      if (cancelled || !status.active) return;
      await signOut();
      const path = window.location.pathname;
      if (path === "/" || (path === "/developer" && isDeveloperMode())) return;
      window.location.replace("/");
    })();
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  return children;
}

async function loadStatus(): Promise<Status> {
  const local = readLocalLockdown();
  try {
    const response = await fetch("/api/lockdown", { cache: "no-store" });
    if (!response.ok) return { active: isLockdownActive(local), authoritative: false, record: local };
    const body = (await response.json()) as { active?: boolean; authoritative?: boolean; record?: LockdownRecord | null };
    const remote = body.record ?? null;
    if (body.active && remote) {
      const chosen = newerLockdown(remote, isLockdownActive(local) ? local : null) ?? remote;
      writeLocalLockdown(chosen);
      return { active: true, authoritative: true, record: chosen };
    }
    if (body.authoritative) {
      const chosen = newerLockdown(remote, local);
      if (chosen === local && isLockdownActive(local)) return { active: true, authoritative: false, record: local };
      writeLocalLockdown(null);
      return { active: false, authoritative: true, record: remote };
    }
  } catch {
    return { active: isLockdownActive(local), authoritative: false, record: local };
  }
  return { active: isLockdownActive(local), authoritative: false, record: local };
}
