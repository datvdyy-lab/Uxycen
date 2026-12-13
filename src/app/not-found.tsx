import Link from "next/link";
import { Logo } from "@/components/brand";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center px-4">
      <div className="panel max-w-md rounded-[28px] p-8 text-center">
        <Logo className="justify-center" />
        <h1 className="mt-6 text-2xl font-semibold tracking-tight">That page is not in the plan.</h1>
        <p className="mt-2 text-sm leading-6 text-[var(--muted)]">The link does not match a Uxycen screen.</p>
        <Link href="/" className="mt-6 inline-flex h-11 items-center rounded-full bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-ink)]">
          Back home
        </Link>
      </div>
    </main>
  );
}
