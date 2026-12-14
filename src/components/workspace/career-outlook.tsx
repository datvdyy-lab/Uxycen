"use client";

import { useState } from "react";
import { Num } from "@/components/brand";
import { JobMatchCard } from "@/components/workspace/job-match-card";
import { useStore } from "@/components/workspace/store";
import { Field, fieldClass, PrimaryButton } from "@/components/workspace/ui";
import { salaryLabel, upliftMonthly, upliftText } from "@/lib/career-profile";
import { hkd } from "@/lib/format";
import { CAREER_STAGES, EMPLOYMENT_STATUSES, SALARY_PERIODS, WORK_MODES, type CareerProfile, type JobMatch, type SalaryPeriod } from "@/lib/types";

export function CareerOutlook({ showMatches = true, matchLimit = 3 }: { showMatches?: boolean; matchLimit?: number }) {
  const { state, addCareer } = useStore();
  const profile = state.careerProfile;
  const counts = CAREER_STAGES.map((stage) => ({
    stage,
    count: state.career.filter((item) => item.stage === stage).length,
  }));

  return (
    <section className="panel motion-card rounded-[28px] p-5">
      <h2 className="text-lg font-semibold tracking-tight">Career snapshot</h2>
      <p className="mt-1 text-sm text-[var(--muted)]">{profile.employmentStatus}</p>
      <dl className="mt-4 grid gap-3 sm:grid-cols-3">
        <Stat label="Current salary" value={salaryLabel(profile.currentSalary, profile.currentSalaryPeriod)} />
        <Stat label="Target salary" value={salaryLabel(profile.targetSalary, profile.targetSalaryPeriod)} />
        <Stat
          label="Uplift"
          value={profile.targetSalary > 0 ? `${upliftMonthly(profile) >= 0 ? "+" : ""}${hkd(upliftMonthly(profile))}/mo` : "Not set"}
          detail={upliftText(profile)}
        />
      </dl>
      <div className="mt-4 flex flex-wrap gap-2">
        {counts.map((item) => (
          <span key={item.stage} className="rounded-full border border-[var(--line)] px-2.5 py-1 text-xs">
            {item.stage} <Num>{item.count}</Num>
          </span>
        ))}
      </div>
      {profile.roleKeywords ? (
        <p className="mt-3 text-sm text-[var(--muted)]">
          Keywords · {profile.roleKeywords} · {profile.workMode}
          {profile.currentJobTitle ? ` · ${profile.currentJobTitle}` : ""}
        </p>
      ) : (
        <p className="mt-3 text-sm text-[var(--muted)]">Add role keywords on Career so matches can score against them. Work mode is {profile.workMode}.</p>
      )}
      {showMatches ? (
        <div className="mt-5">
          <h3 className="text-sm font-semibold">Neptune Job Matches</h3>
            <MatchList
              limit={matchLimit}
              onSave={(job) =>
                addCareer({
                  company: job.company,
                  role: job.title,
                  location: job.location || job.workMode,
                  deadline: null,
                  notes: [job.why, job.url].filter(Boolean).join("\n"),
                  stage: "Saved",
                })
              }
            />
        </div>
      ) : null}
    </section>
  );
}

function MatchList({ limit, onSave }: { limit: number; onSave: (job: JobMatch) => void }) {
  const { state } = useStore();
  if (!state.jobMatchesReady) {
    return <p className="mt-3 text-sm leading-6 text-[var(--muted)]">Neptune has not loaded matches yet.</p>;
  }
  if (!state.jobMatches.length) {
    return <p className="mt-3 text-sm leading-6 text-[var(--muted)]">No listing cleared the score yet. Broaden the role keywords and check again.</p>;
  }
  return (
    <div className="mt-3 grid gap-3">
      {state.jobMatchesDegraded ? (
        <p className="text-sm leading-6 text-[var(--muted)]">
          Live boards were quiet or had no close match, so these curated roles are scored against your profile instead.
        </p>
      ) : null}
      {state.jobMatches.slice(0, limit).map((job) => {
        const saved = state.career.some((item) => item.company === job.company && item.role === job.title);
        return <JobMatchCard key={job.id} job={job} saved={saved} onSave={() => onSave(job)} />;
      })}
    </div>
  );
}

function Stat({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className="rounded-2xl bg-[var(--accent-soft)] px-3 py-3">
      <dt className="text-xs font-medium text-[var(--faint)]">{label}</dt>
      <dd className="num mt-1 text-sm font-semibold">{value}</dd>
      {detail ? <p className="mt-1 text-xs leading-5 text-[var(--muted)]">{detail}</p> : null}
    </div>
  );
}

export function CareerProfileForm() {
  const store = useStore();
  const [draft, setDraft] = useState<CareerProfile | null>(null);
  const [saved, setSaved] = useState(false);
  const form = draft ?? store.state.careerProfile;
  const student = form.employmentStatus === "Final-Year Student / Job Seeker";

  function set<K extends keyof CareerProfile>(key: K, value: CareerProfile[K]) {
    setSaved(false);
    setDraft((current) => ({ ...(current ?? store.state.careerProfile), [key]: value }));
  }

  return (
    <section className="panel motion-card rounded-[28px] p-5">
      <h2 className="text-lg font-semibold tracking-tight">Employment and salary</h2>
      <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
        Neptune uses this when it looks for a better-paying job. Title is optional while you are still studying or searching.
      </p>
      <form
        className="mt-4 grid gap-3 md:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          store.updateCareerProfile({
            ...form,
            currentJobTitle: form.currentJobTitle.trim(),
            roleKeywords: form.roleKeywords.trim(),
            currentSalary: Number(form.currentSalary) || 0,
            targetSalary: Number(form.targetSalary) || 0,
          });
          setDraft(null);
          setSaved(true);
        }}
      >
        <Field label="Employment status">
          <select
            className={fieldClass}
            value={form.employmentStatus}
            onChange={(event) => set("employmentStatus", event.target.value as CareerProfile["employmentStatus"])}
          >
            {EMPLOYMENT_STATUSES.map((status) => (
              <option key={status}>{status}</option>
            ))}
          </select>
        </Field>
        <Field label={student ? "Current job title (optional)" : "Current job title"}>
          <input
            className={fieldClass}
            value={form.currentJobTitle}
            required={!student}
            placeholder={student ? "Optional while you're searching" : "Current title"}
            onChange={(event) => set("currentJobTitle", event.target.value)}
          />
        </Field>
        <SalaryField
          label="Current salary"
          amount={form.currentSalary}
          period={form.currentSalaryPeriod}
          onAmount={(value) => set("currentSalary", value)}
          onPeriod={(value) => set("currentSalaryPeriod", value)}
        />
        <SalaryField
          label="Target minimum salary"
          amount={form.targetSalary}
          period={form.targetSalaryPeriod}
          onAmount={(value) => set("targetSalary", value)}
          onPeriod={(value) => set("targetSalaryPeriod", value)}
        />
        <Field label="Preferred role keywords">
          <input
            className={fieldClass}
            value={form.roleKeywords}
            placeholder="software engineer, full-stack"
            onChange={(event) => set("roleKeywords", event.target.value)}
          />
        </Field>
        <Field label="Work mode">
          <select className={fieldClass} value={form.workMode} onChange={(event) => set("workMode", event.target.value as CareerProfile["workMode"])}>
            {WORK_MODES.map((mode) => (
              <option key={mode}>{mode}</option>
            ))}
          </select>
        </Field>
        <div className="flex flex-wrap items-center gap-3 md:col-span-2">
          <PrimaryButton type="submit">Save career profile</PrimaryButton>
          {saved ? <p className="text-sm text-[var(--muted)]">Saved. Matches will rescore against this.</p> : null}
        </div>
      </form>
    </section>
  );
}

function SalaryField({
  label,
  amount,
  period,
  onAmount,
  onPeriod,
}: {
  label: string;
  amount: number;
  period: SalaryPeriod;
  onAmount: (value: number) => void;
  onPeriod: (value: SalaryPeriod) => void;
}) {
  const monthly = period === "year" && amount > 0 ? amount / 12 : 0;
  return (
    <Field label={label}>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[var(--muted)]">HK$</span>
          <input
            className={`${fieldClass} num pl-12`}
            inputMode="decimal"
            aria-label={label}
            value={amount ? String(amount) : ""}
            placeholder="0"
            onChange={(event) => onAmount(Number(event.target.value.replace(/,/g, "")) || 0)}
          />
        </div>
        <select className={`${fieldClass} w-28`} value={period} aria-label={`${label} period`} onChange={(event) => onPeriod(event.target.value as SalaryPeriod)}>
          {SALARY_PERIODS.map((item) => (
            <option key={item} value={item}>
              {item === "month" ? "per month" : "per year"}
            </option>
          ))}
        </select>
      </div>
      {monthly ? <span className="text-xs text-[var(--muted)]">About {hkd(monthly)}/month</span> : null}
    </Field>
  );
}
