import Link from "next/link";
import {
  Brain,
  CalendarClock,
  Eye,
  Keyboard,
  Layers,
  Scale,
  ShieldCheck,
  Sparkles,
  Unlink,
  Wallet,
} from "lucide-react";
import { NeptuneMark, Num } from "@/components/brand";
import { HeroPreview } from "@/components/landing/hero-preview";
import { Reveal } from "@/components/motion";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { HowSteps } from "@/components/landing/how-steps";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
import { FeedbackSection } from "@/components/landing/feedback-section";
import { WaitlistForm } from "@/components/landing/waitlist-form";

const PROBLEMS = [
  {
    icon: Unlink,
    title: "Siloed life and career tools",
    scenario:
      "The Cathay interview is in a calendar. Lunch was HK$90 and lives in a photo roll. The savings target sits in a spreadsheet last opened three weeks ago. Nothing in that stack knows the others exist.",
    failure:
      "Your calendar does not know you overspent at lunch, and your budget app does not know you have a final-round interview tomorrow. You become the integration layer, which is a second job you did not apply for.",
  },
  {
    icon: Scale,
    title: "Rigid planners that break when real life happens",
    scenario:
      "The app decided dinner is HK$55 and a study block is 20:00. Then friends text about sushi, or you are too tired to open the portfolio file. The planner still shows a red streak and a missed task.",
    failure:
      "Static rules scold the moment a plan shifts. People do not get more disciplined. They stop opening the app, usually within a few weeks, and the spreadsheet goes quiet with them.",
  },
  {
    icon: Keyboard,
    title: "Manual logging fatigue",
    scenario:
      "After a day of applications you still have to type the 7-Eleven snack, the Octopus ride, and the to-do you already moved twice. The receipt is in your hand. The form wants six fields.",
    failure:
      "High-friction logging lands at the exact hour when attention is gone. Entry-level budgets are tight enough without turning every meal into data entry.",
  },
  {
    icon: Eye,
    title: "Black-box AI assistants",
    scenario:
      "A chatbot says you should save more. It does not show the pool, the floor, or the deadline it thinks you have. Last week it assumed you hate cooking. You cannot find that assumption anywhere to correct it.",
    failure:
      "Opaque suggestions skip the math, skip the savings floor, and hide what was learned. If you cannot inspect it, you cannot trust it with rent week.",
  },
];

const COMPARISON = [
  ["Plan flexibility", "One changed dinner breaks the sheet or the streak.", "Happy to chat, then forgets the plan.", "You pitch the change. The plan re-balances and stays."],
  ["Cross-domain awareness", "Career, money, and meals never share a model.", "Can talk about all three, keeps none of them aligned.", "Deadlines, meals, and the HK$ cap move together."],
  ["Savings protection", "A cell you can overwrite without noticing.", "Advice with no protected floor.", "HK$3,000/mo is checked on every pitch and stays intact."],
  ["Memory transparency", "Formulas you did not write, or no memory at all.", "Hidden context you cannot edit.", "Plain-English cards you can pin, edit, or delete."],
  ["Setup speed", "An evening of categories before it is useful.", "Fast to open, slow to trust.", "Fresh-grad defaults load immediately, including guest demo mode."],
];

const PILLARS = [
  {
    icon: Sparkles,
    title: "Two-way negotiation instead of rigid rules",
    body: "Uxycen does not hand down a command and wait for you to fail it. You propose the evening you want. It answers with what you get, what moves, and which guardrails still hold.",
  },
  {
    icon: Layers,
    title: "Unified career, money, and meal intelligence",
    body: "A final round in Quarry Bay is also a lunch decision and a transport decision. The pipeline, the wallet, and today's timeline read the same state.",
  },
  {
    icon: Brain,
    title: "Transparent, user-editable memory",
    body: "Rules live as cards: financial guardrails, energy, nutrition, and patterns learned from a locked plan. If a rule is wrong, you change it. It does not linger in a hidden prompt.",
  },
  {
    icon: ShieldCheck,
    title: "Zero-friction check-ins and smart defaults",
    body: "The workspace opens on a Hong Kong fresh-grad month: HK$14,500 income, HK$6,800 fixed, HK$3,000 saved, 18 days left. Log a meal, or snap a sample receipt, and the ring moves.",
  },
];

const FEATURES = [
  {
    href: "/app?view=today",
    icon: CalendarClock,
    title: "Command Center",
    body: "Safe-to-spend ring, vibe sliders, the negotiation box, and the next 48 hours of deadlines, focus blocks, and meals.",
  },
  {
    href: "/app?view=career",
    icon: Layers,
    title: "Career Pipeline",
    body: "Saved, applied, interview prep, and offer. Paste a job blurb and Uxycen pulls company, role, deadline, and prep tasks onto the timeline.",
  },
  {
    href: "/app?view=wallet",
    icon: Wallet,
    title: "Smart Wallet & Nutrition Ledger",
    body: "Savings floor, cost per meal, balanced versus quick-grab, and a 7-day chart against each day's cap — including days a negotiation re-balanced.",
  },
  {
    href: "/app?view=memory",
    icon: Brain,
    title: "Editable Memory Bank",
    body: "Every active rule in plain English, with the source, an on/off switch, and inline edit. A banner shows how those rules are shaping today.",
  },
];

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main>
        <section className="mx-auto grid w-full max-w-6xl gap-12 px-4 py-16 md:px-8 md:py-24 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <div className="motion-in">
            <p className="text-sm font-medium tracking-[-0.01em] text-[var(--accent)]">
              For final-year students and fresh graduates
            </p>
            <h1 className="mt-4 max-w-xl text-4xl font-semibold tracking-[-0.04em] leading-[1.12] md:text-6xl">
              Negotiate the day you actually have.
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-8 text-[var(--muted)]">
              Neptune is Uxycen’s adaptive life-and-career assistant. It holds interview deadlines, meals, and your Hong Kong spending allowance in one conversation, then re-balances when real life changes — without a rigid streak and without another spreadsheet.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a
                href="#waitlist"
                className="motion-press inline-flex h-12 items-center justify-center rounded-full bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-ink)]"
              >
                Join Early Access Waitlist
              </a>
              <Link
                href="/app"
                className="motion-press inline-flex h-12 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] px-5 text-sm font-semibold"
              >
                Try Interactive Workspace
              </Link>
            </div>
            <dl className="motion-stagger mt-8 grid gap-3 sm:grid-cols-3">
              {["Zero-spreadsheet setup", "Real-time HK$ guardrails", "100% editable AI memory"].map((item) => (
                <div key={item} className="motion-card rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3 py-3">
                  <dt className="text-sm font-medium leading-5">{item}</dt>
                </div>
              ))}
            </dl>
          </div>
          <div className="motion-in" style={{ animationDelay: "120ms" }}>
            <HeroPreview />
          </div>
        </section>

        <Reveal>
        <section id="problems" className="scroll-mt-24 mx-auto w-full max-w-6xl px-4 py-20 md:px-8">
          <p className="text-sm font-medium tracking-[-0.01em] text-[var(--accent)]">What gets in the way</p>
          <h2 className="mt-3 max-w-3xl text-3xl font-semibold tracking-[-0.035em] leading-[1.16] md:text-5xl">
            Four problems that show up in the same week.
          </h2>
          <p className="mt-4 max-w-2xl text-lg leading-8 text-[var(--muted)]">
            Final year and the first job hunt are not a productivity aesthetic. They are a calendar, a tight month, and a lot of small decisions that currently live in apps that refuse to speak to each other.
          </p>
          <div className="motion-stagger mt-12 grid gap-5">
            {PROBLEMS.map((problem, index) => {
              const Icon = problem.icon;
              return (
                <article key={problem.title} className="panel motion-card grid gap-4 rounded-[28px] p-6 md:grid-cols-[auto_1fr] md:p-8">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
                    <Icon size={20} />
                  </div>
                  <div>
                    <p className="num text-sm font-medium tracking-[-0.02em] text-[var(--faint)]">0{index + 1}</p>
                    <h3 className="mt-1 text-2xl font-semibold tracking-tight">{problem.title}</h3>
                    <p className="mt-3 max-w-3xl text-base leading-7">{problem.scenario}</p>
                    <p className="mt-3 max-w-3xl text-sm leading-7 text-[var(--muted)]">
                      <span className="font-semibold text-[var(--ink)]">Why current apps fail. </span>
                      {problem.failure}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
        </Reveal>

        <Reveal>
        <section id="why-uxycen" className="scroll-mt-24 mx-auto w-full max-w-6xl px-4 py-20 md:px-8">
          <p className="text-sm font-medium tracking-[-0.01em] text-[var(--accent)]">Why Uxycen</p>
          <h2 className="mt-3 max-w-3xl text-3xl font-semibold tracking-[-0.035em] leading-[1.16] md:text-5xl">
            Neptune negotiates, instead of a tracker that scolds.
          </h2>
          <p className="mt-4 max-w-2xl text-lg leading-8 text-[var(--muted)]">
            Spreadsheets remember numbers and forget your Thursday. Chatbots remember the last sentence and forget the savings floor. Uxycen keeps both, and shows its working.
          </p>
          <div className="mt-10 overflow-x-auto rounded-[28px] border border-[var(--line)] bg-[var(--surface)]">
            <table className="num w-full min-w-[760px] text-left text-sm">
              <caption className="sr-only">
                Comparison of spreadsheets, generic chatbots, and Uxycen
              </caption>
              <thead className="text-[var(--faint)]">
                <tr className="border-b border-[var(--line)]">
                  <th className="px-4 py-4 font-medium"> </th>
                  <th className="px-4 py-4 font-medium">Spreadsheets and static apps</th>
                  <th className="px-4 py-4 font-medium">Generic chatbots</th>
                  <th className="px-4 py-4 font-medium text-[var(--ink)]">Uxycen</th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON.map((row) => (
                  <tr key={row[0]} className="border-b border-[var(--line)] last:border-0">
                    <th className="px-4 py-4 font-semibold">{row[0]}</th>
                    <td className="px-4 py-4 text-[var(--muted)]">{row[1]}</td>
                    <td className="px-4 py-4 text-[var(--muted)]">{row[2]}</td>
                    <td className="px-4 py-4">{row[3]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="motion-stagger mt-8 grid gap-4 md:grid-cols-2">
            {PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <article key={pillar.title} className="panel motion-card rounded-[28px] p-6">
                  <Icon className="text-[var(--accent)]" size={20} />
                  <h3 className="mt-4 text-xl font-semibold tracking-tight">{pillar.title}</h3>
                  <p className="num mt-2 text-sm leading-7 text-[var(--muted)]">{pillar.body}</p>
                </article>
              );
            })}
          </div>
        </section>
        </Reveal>

        <Reveal>
        <section id="how-it-works" className="scroll-mt-24 mx-auto w-full max-w-6xl px-4 py-20 md:px-8">
          <p className="text-sm font-medium tracking-[-0.01em] text-[var(--accent)]">How negotiated co-planning works</p>
          <h2 className="mt-3 max-w-3xl text-3xl font-semibold tracking-[-0.035em] leading-[1.16] md:text-5xl">
            Each problem maps to a move Uxycen can actually make.
          </h2>
          <p className="mt-4 max-w-2xl text-lg leading-8 text-[var(--muted)]">
            Guardrails are set once. Everything else is a conversation. Select a step to see the mechanism, or read straight down — nothing important is hidden behind the highlight.
          </p>
          <div className="mt-12">
            <HowSteps />
          </div>
        </section>
        </Reveal>

        <Reveal>
        <section id="neptune" className="scroll-mt-24 mx-auto w-full max-w-6xl px-4 py-20 md:px-8">
          <div className="flex items-center gap-3 text-[var(--accent)]">
            <NeptuneMark size={28} />
            <p className="text-sm font-medium tracking-[-0.01em]">Neptune</p>
          </div>
          <h2 className="mt-4 max-w-3xl text-3xl font-semibold tracking-[-0.035em] leading-[1.16] md:text-5xl">
            A person to talk to, not a black box.
          </h2>
          <p className="mt-4 max-w-2xl text-lg leading-8 text-[var(--muted)]">
            Neptune is Uxycen’s assistant. You open it from the workspace and talk the way you would to someone who already knows your day. It can read a file you attach, and every rule it keeps is sitting in a memory bank you can edit.
          </p>
          <div className="motion-stagger mt-10 grid gap-4 md:grid-cols-3">
            {[
              {
                title: "Talk it through",
                body: "Open Neptune from the top bar and say what changed. The reply stays in plain language, with your savings floor and deadlines in view.",
              },
              {
                title: "Show a file",
                body: "Attach a note, a CV line, or a photo of a receipt. Neptune reads it with the conversation instead of asking you to retype the day.",
              },
              {
                title: "Memory you can see",
                body: "What Neptune learns becomes a card: your words, a locked plan, or the survey you chose to answer. Pin it, rewrite it, or delete it.",
              },
            ].map((item) => (
              <article key={item.title} className="panel motion-card rounded-[28px] p-6">
                <h3 className="text-xl font-semibold">{item.title}</h3>
                <p className="mt-3 text-sm leading-7 text-[var(--muted)]">{item.body}</p>
              </article>
            ))}
          </div>
        </section>
        </Reveal>

        <Reveal>
        <section id="preview" className="scroll-mt-24 mx-auto w-full max-w-6xl px-4 py-8 md:px-8">
          <div className="mb-8 max-w-2xl">
            <p className="text-sm font-medium tracking-[-0.01em] text-[var(--accent)]">Live preview</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.035em] leading-[1.16] md:text-5xl">Try a pitch before you open the workspace.</h2>
            <p className="mt-4 text-lg leading-8 text-[var(--muted)]">
              These three lines are the ones a fresh grad actually sends. The preview runs on the same local engine as the workspace when no model key is configured, using a <Num>HK$14,500</Num> month with <Num>HK$148</Num> already spent today.
            </p>
          </div>
          <HeroPreview studio />
        </section>
        </Reveal>

        <Reveal>
        <section id="features" className="scroll-mt-24 mx-auto w-full max-w-6xl px-4 py-20 md:px-8">
          <p className="text-sm font-medium tracking-[-0.01em] text-[var(--accent)]">Workspace</p>
          <h2 className="mt-3 max-w-3xl text-3xl font-semibold tracking-[-0.035em] leading-[1.16] md:text-5xl">Four views, one plan.</h2>
          <p className="mt-4 max-w-2xl text-lg leading-8 text-[var(--muted)]">
            Open any of them in guest demo mode. The data is a realistic Hong Kong month, and reset is one button if you want the seed back.
          </p>
          <div className="motion-stagger mt-10 grid gap-4 md:grid-cols-2">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <Link key={feature.href} href={feature.href} className="panel motion-card group rounded-[28px] p-6">
                  <Icon className="text-[var(--accent)]" size={20} />
                  <h3 className="mt-4 text-xl font-semibold tracking-tight">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-7 text-[var(--muted)]">{feature.body}</p>
                  <p className="mt-4 text-sm font-semibold text-[var(--accent)]">Open in workspace</p>
                </Link>
              );
            })}
          </div>
        </section>
        </Reveal>

        <Reveal>
        <section id="waitlist" className="scroll-mt-24 mx-auto w-full max-w-6xl px-4 py-20 md:px-8">
          <div className="panel motion-card grid gap-10 rounded-[32px] p-6 md:grid-cols-[1.1fr_0.9fr] md:p-10">
            <div>
              <p className="text-sm font-medium tracking-[-0.01em] text-[var(--accent)]">Early access</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.035em] leading-[1.16] md:text-5xl">Get the workspace when it opens wider.</h2>
              <p className="mt-4 text-base leading-7 text-[var(--muted)]">
                Tell us where you are — final year, job hunting, or the first role — and the one outcome you want Neptune to protect. You can also skip the list and use the interactive workspace now.
              </p>
              <Link href="/app" className="mt-6 inline-flex text-sm font-semibold text-[var(--accent)]">
                Or try the workspace as a guest
              </Link>
            </div>
            <WaitlistForm />
          </div>
        </section>
        </Reveal>

        <Reveal>
          <FeedbackSection />
        </Reveal>

        <Reveal>
        <section className="mx-auto w-full max-w-6xl px-4 pb-20 md:px-8">
          <div className="motion-card rounded-[28px] border border-[var(--line)] bg-[var(--surface)] px-6 py-6 md:px-8">
            <h2 className="text-2xl font-semibold tracking-[-0.03em]">Theme</h2>
            <p className="mt-2 max-w-xl text-sm leading-7 text-[var(--muted)]">
              System is the default. Light from 6:00 to 18:00, and dark from 18:00 to 6:00.
            </p>
            <div className="mt-5">
              <ThemeSwitcher />
            </div>
          </div>
        </section>
        </Reveal>
      </main>
      <SiteFooter />
    </>
  );
}
