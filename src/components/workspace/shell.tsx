"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Brain, Briefcase, LayoutDashboard, LogIn, LogOut, RotateCcw, Settings, Wallet } from "lucide-react";
import { Logo, NeptuneMark, Num } from "@/components/brand";
import { CommandCenter } from "@/components/workspace/command-center";
import { CareerView } from "@/components/workspace/career-view";
import { MemoryView } from "@/components/workspace/memory-view";
import { NeptuneChat } from "@/components/workspace/neptune-chat";
import { SettingsView } from "@/components/workspace/settings-view";
import { StoreProvider, useStore } from "@/components/workspace/store";
import { WalletView } from "@/components/workspace/wallet-view";
import { formatClock } from "@/lib/format";

type View = "today" | "career" | "wallet" | "memory" | "settings";

const NAV: Array<{ id: View; label: string; icon: typeof LayoutDashboard }> = [
  { id: "today", label: "Today", icon: LayoutDashboard },
  { id: "career", label: "Career", icon: Briefcase },
  { id: "wallet", label: "Wallet", icon: Wallet },
  { id: "memory", label: "Memory", icon: Brain },
];

function readView(): View {
  const value = new URLSearchParams(window.location.search).get("view");
  if (value === "career" || value === "wallet" || value === "memory" || value === "settings") return value;
  return "today";
}

export function WorkspaceShell() {
  return (
    <StoreProvider>
      <WorkspaceFrame />
    </StoreProvider>
  );
}

function WorkspaceFrame() {
  const [view, setView] = useState<View>(readView);
  const [confirmReset, setConfirmReset] = useState(false);
  const [neptuneOpen, setNeptuneOpen] = useState(false);
  const [neptuneIntro, setNeptuneIntro] = useState("");
  const store = useStore();
  const clock = useSyncExternalStore(
    (callback) => {
      const id = window.setInterval(callback, 1000);
      return () => window.clearInterval(id);
    },
    () => formatClock(),
    () => "--:--",
  );
  const persona = store.session
    ? `${store.session.name} · ${store.session.stage || store.state.persona.stage} · ${store.session.city || store.state.persona.city}`
    : `${store.state.persona.displayName} · ${store.state.persona.stage} · ${store.state.persona.city}`;

  useEffect(() => {
    function onOpen(event: Event) {
      const detail = (event as CustomEvent<{ intro?: string }>).detail;
      setNeptuneIntro(detail?.intro ?? "");
      setNeptuneOpen(true);
    }
    window.addEventListener("uxycen-open-neptune", onOpen);
    return () => window.removeEventListener("uxycen-open-neptune", onOpen);
  }, []);

  function open(next: View) {
    setView(next);
    const url = new URL(window.location.href);
    url.searchParams.set("view", next);
    window.history.replaceState(null, "", url);
  }

  return (
    <div className="min-h-screen md:grid md:grid-cols-[240px_1fr]">
      <aside className="sticky top-0 hidden h-screen flex-col border-r border-[var(--line)] bg-[var(--surface)] p-4 md:flex">
        <Link href="/" aria-label="Uxycen home">
          <Logo />
        </Link>
        <nav className="mt-8 grid gap-1" aria-label="Workspace">
          {NAV.map((item) => (
            <NavButton key={item.id} item={item} active={view === item.id} onClick={() => open(item.id)} />
          ))}
          <button
            type="button"
            onClick={() => open("settings")}
            className={`nav-shift mt-4 flex items-center gap-2 rounded-2xl px-3 py-2 text-sm ${
              view === "settings" ? "bg-[var(--accent-soft)] font-semibold text-[var(--ink)]" : "text-[var(--muted)]"
            }`}
          >
            <Settings size={16} />
            Settings
          </button>
        </nav>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex flex-wrap items-center gap-3 border-b border-[var(--line)] bg-[var(--header)] px-4 py-3 backdrop-blur-xl">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{persona}</p>
            <p className="text-[11px] text-[var(--faint)]">
              {store.session ? "Signed in" : "Demo"} · {store.sync === "synced" ? "Synced" : "On this device"} ·{" "}
              <Num>{clock}</Num>
            </p>
          </div>
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setNeptuneOpen(true)}
              className="neptune-launch inline-flex h-10 items-center gap-2 rounded-full bg-[var(--accent-soft)] px-3 text-sm font-semibold text-[var(--accent)]"
            >
              <NeptuneMark size={18} />
              Neptune
            </button>
            <button
              type="button"
              onClick={() => open("settings")}
              className="motion-press inline-flex h-10 items-center gap-1.5 rounded-full border border-[var(--line)] px-3 text-xs font-medium md:hidden"
            >
              <Settings size={14} />
              Settings
            </button>
            <button
              type="button"
              onClick={() => {
                if (!confirmReset) {
                  setConfirmReset(true);
                  return;
                }
                store.reset();
                setConfirmReset(false);
              }}
              className="motion-press inline-flex h-10 items-center gap-1.5 rounded-full border border-[var(--line)] px-3 text-xs font-medium"
            >
              <RotateCcw size={14} />
              {confirmReset ? "Confirm reset" : "Reset Demo Data"}
            </button>
            {store.session ? (
              <button
                type="button"
                onClick={() => void store.signOut()}
                className="motion-press inline-flex h-10 items-center gap-1.5 rounded-full border border-[var(--line)] px-3 text-xs font-medium"
              >
                <LogOut size={14} /> Sign Out
              </button>
            ) : (
              <Link
                href="/auth"
                className="motion-press inline-flex h-10 items-center gap-1.5 rounded-full bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-ink)]"
              >
                <LogIn size={14} /> Sign In
              </Link>
            )}
          </div>
        </header>
        <div key={view} className="view-enter px-4 py-5 pb-28 md:px-6 md:pb-10">
          {view === "today" ? <CommandCenter /> : null}
          {view === "career" ? <CareerView /> : null}
          {view === "wallet" ? <WalletView /> : null}
          {view === "memory" ? <MemoryView /> : null}
          {view === "settings" ? <SettingsView /> : null}
        </div>
      </div>
      {neptuneOpen ? (
        <NeptuneChat
          key={neptuneIntro || "neptune"}
          intro={neptuneIntro}
          onClose={() => {
            setNeptuneOpen(false);
            setNeptuneIntro("");
          }}
        />
      ) : null}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[var(--line)] bg-[var(--header)] backdrop-blur-xl md:hidden" aria-label="Workspace">
        {NAV.map((item) => (
          <NavButton key={item.id} item={item} active={view === item.id} onClick={() => open(item.id)} stacked />
        ))}
      </nav>
    </div>
  );
}

function NavButton({
  item,
  active,
  onClick,
  stacked = false,
}: {
  item: (typeof NAV)[number];
  active: boolean;
  onClick: () => void;
  stacked?: boolean;
}) {
  const Icon = item.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`nav-shift flex items-center gap-2 rounded-2xl px-3 py-2 text-sm hover:bg-[var(--accent-soft)] ${stacked ? "nav-shift-up flex-col justify-center gap-1 py-3 text-[11px]" : ""} ${
        active ? "bg-[var(--accent-soft)] font-semibold text-[var(--ink)]" : "text-[var(--muted)]"
      }`}
    >
      <Icon size={16} />
      {item.label}
    </button>
  );
}
