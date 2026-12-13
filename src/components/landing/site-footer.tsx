import Link from "next/link";
import { Logo } from "@/components/brand";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";

const LINKS = [
  { href: "#problems", label: "Problems" },
  { href: "#why-uxycen", label: "Why Uxycen" },
  { href: "#how-it-works", label: "How It Works" },
  { href: "#preview", label: "Live Preview" },
  { href: "#features", label: "Workspace" },
  { href: "#waitlist", label: "Waitlist" },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-[var(--line)]">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-12 md:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-start">
          <div>
            <Logo />
            <p className="mt-3 max-w-sm text-sm leading-6 text-[var(--muted)]">
              An adaptive co-pilot for the season between campus and a first job. Schedules, meals, and the daily HK$ cap stay in one conversation.
            </p>
          </div>
          <nav className="grid grid-cols-2 gap-x-10 gap-y-2 text-sm text-[var(--muted)]" aria-label="Footer">
            {LINKS.map((link) => (
              <a key={link.href} href={link.href} className="hover:text-[var(--ink)]">
                {link.label}
              </a>
            ))}
            <Link href="/auth" className="hover:text-[var(--ink)]">
              Sign In
            </Link>
            <Link href="/app" className="hover:text-[var(--ink)]">
              Launch Workspace
            </Link>
          </nav>
        </div>
        <div className="flex flex-col gap-4 border-t border-[var(--line)] pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-[var(--faint)]">© {new Date().getFullYear()} Uxycen</p>
          <ThemeSwitcher />
        </div>
      </div>
    </footer>
  );
}
