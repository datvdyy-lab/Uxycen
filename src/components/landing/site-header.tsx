"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { Logo } from "@/components/brand";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";

const LINKS = [
  { href: "#problems", label: "Problems" },
  { href: "#why-uxycen", label: "Why Uxycen" },
  { href: "#how-it-works", label: "How It Works" },
  { href: "#preview", label: "Live Preview" },
  { href: "#waitlist", label: "Waitlist" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--line)] bg-[var(--header)] backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-3 md:px-8">
        <Link href="/" className="shrink-0 text-[var(--ink)]" aria-label="Uxycen home">
          <Logo />
        </Link>
        <nav className="ml-4 hidden items-center gap-4 text-[13px] text-[var(--muted)] lg:flex" aria-label="Page sections">
          {LINKS.map((link) => (
            <a key={link.href} href={link.href} className="whitespace-nowrap hover:text-[var(--ink)]">
              {link.label}
            </a>
          ))}
        </nav>
        <div className="ml-auto hidden items-center gap-2 md:flex">
          <ThemeSwitcher compact />
          <Link href="/auth" className="whitespace-nowrap text-sm font-medium text-[var(--muted)] hover:text-[var(--ink)]">
            Sign In
          </Link>
          <Link
            href="/app"
            className="whitespace-nowrap rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-ink)]"
          >
            Launch Workspace
          </Link>
        </div>
        <button
          type="button"
          className="ml-auto inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--line)] md:hidden"
          aria-expanded={open}
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>
      {open ? (
        <div className="space-y-4 border-t border-[var(--line)] px-4 py-4 md:hidden">
          <nav className="grid gap-3 text-sm" aria-label="Page sections">
            {LINKS.map((link) => (
              <a key={link.href} href={link.href} onClick={() => setOpen(false)} className="text-[var(--ink)]">
                {link.label}
              </a>
            ))}
          </nav>
          <ThemeSwitcher />
          <div className="flex gap-3">
            <Link href="/auth" className="rounded-full border border-[var(--line)] px-4 py-2 text-sm font-medium">
              Sign In
            </Link>
            <Link
              href="/app"
              className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--accent-ink)]"
            >
              Launch Workspace
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}
