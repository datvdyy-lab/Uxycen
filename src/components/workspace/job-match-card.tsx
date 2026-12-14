"use client";

import { PrimaryButton } from "@/components/workspace/ui";
import { hkd } from "@/lib/format";
import type { JobMatch, JobUpgrade } from "@/lib/types";

const UPGRADE: Record<JobUpgrade, string> = {
  compensation: "Higher pay",
  "role fit": "Role fit",
  "remote flexibility": "Remote flexibility",
};

export function JobMatchCard({
  job,
  saved = false,
  actionLabel = "Add to Pipeline",
  onSave,
}: {
  job: JobMatch;
  saved?: boolean;
  actionLabel?: string;
  onSave: () => void;
}) {
  return (
    <article className="motion-card rounded-2xl border border-[var(--line)] bg-[var(--surface-strong)] p-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold leading-5">{job.title}</p>
          <p className="text-sm text-[var(--muted)]">{job.company}</p>
        </div>
        <span className="shrink-0 rounded-full bg-[var(--accent-soft)] px-2 py-1 text-[11px] font-medium text-[var(--accent)]">
          {UPGRADE[job.upgrade]}
        </span>
      </div>
      <p className="mt-2 text-xs text-[var(--faint)]">
        {job.location} · {job.workMode}
        {job.salaryMonthly ? ` · ${hkd(job.salaryMonthly)}/mo` : job.salaryLabel ? ` · ${job.salaryLabel}` : " · Salary not listed"}
      </p>
      <p className="mt-2 text-sm leading-6">{job.why}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <PrimaryButton onClick={onSave} disabled={saved} className="h-10 px-3">
          {saved ? "In pipeline" : actionLabel}
        </PrimaryButton>
        {job.url ? (
          <a
            href={job.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 items-center rounded-full border border-[var(--line)] px-3 text-sm font-medium"
          >
            Listing
          </a>
        ) : null}
      </div>
    </article>
  );
}
