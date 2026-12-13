"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/brand";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { fieldClass } from "@/components/workspace/ui";
import { supabaseBrowser } from "@/lib/supabase/browser";

type Tab = "in" | "up";

export function AuthCard() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const supabase = supabaseBrowser();
    if (!supabase) {
      setError("Supabase is not configured yet. Continue in guest demo mode.");
      return;
    }
    setPending(true);
    const result =
      tab === "up"
        ? await supabase.auth.signUp({
            email,
            password,
            options: { data: { display_name: name.trim() || undefined } },
          })
        : await supabase.auth.signInWithPassword({ email, password });
    setPending(false);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    router.push("/app");
    router.refresh();
  }

  return (
    <main className="grid min-h-screen place-items-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-between gap-3">
          <Link href="/" aria-label="Uxycen home">
            <Logo />
          </Link>
          <ThemeSwitcher compact />
        </div>
        <div className="panel rounded-[28px] p-6">
          <div className="grid grid-cols-2 rounded-full bg-[var(--accent-soft)] p-1 text-sm">
            <button
              type="button"
              onClick={() => setTab("in")}
              className={`h-10 rounded-full ${tab === "in" ? "bg-[var(--surface-strong)] font-semibold" : "text-[var(--muted)]"}`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setTab("up")}
              className={`h-10 rounded-full ${tab === "up" ? "bg-[var(--surface-strong)] font-semibold" : "text-[var(--muted)]"}`}
            >
              Sign Up
            </button>
          </div>
          <form onSubmit={onSubmit} className="mt-5 grid gap-3">
            {tab === "up" ? (
              <label className="grid gap-1.5 text-sm">
                <span className="font-medium">Display name <span className="font-normal text-[var(--faint)]">(optional)</span></span>
                <input className={fieldClass} value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" />
              </label>
            ) : null}
            <label className="grid gap-1.5 text-sm">
              <span className="font-medium">Email</span>
              <input
                required
                type="email"
                autoComplete="email"
                className={fieldClass}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            <div className="grid gap-1.5 text-sm">
              <span className="flex items-center justify-between gap-3">
                <label htmlFor="password" className="font-medium">
                  Password
                </label>
                {tab === "in" ? (
                  <button type="button" className="text-xs font-medium text-[var(--accent)]" onClick={() => undefined}>
                    Forgot password?
                  </button>
                ) : null}
              </span>
              <input
                id="password"
                required
                type="password"
                minLength={6}
                autoComplete={tab === "in" ? "current-password" : "new-password"}
                className={fieldClass}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
            {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
            <button
              type="submit"
              disabled={pending}
              className="mt-1 h-11 rounded-full bg-[var(--accent)] text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-60"
            >
              {pending ? "Please wait…" : tab === "in" ? "Sign in" : "Create account"}
            </button>
          </form>
        </div>
        <p className="mt-4 text-center text-sm">
          <Link href="/app" className="font-semibold text-[var(--accent)]">
            Continue in Guest Demo Mode
          </Link>
        </p>
      </div>
    </main>
  );
}
