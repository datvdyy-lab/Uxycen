"use client";

import { useState } from "react";
import { CareerEducationFields } from "@/components/profile/career-fields";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { MemoryView } from "@/components/workspace/memory-view";
import { useStore } from "@/components/workspace/store";
import { fieldClass, PrimaryButton } from "@/components/workspace/ui";
import { careerLabel } from "@/lib/profile";
import type { JobStatus, Persona } from "@/lib/types";

export function SettingsView() {
  const store = useStore();
  const [draft, setDraft] = useState<Persona | null>(null);
  const [saved, setSaved] = useState(false);
  const form = draft ?? store.state.persona;

  function set<K extends keyof Persona>(key: K, value: Persona[K]) {
    setSaved(false);
    setDraft((current) => ({ ...(current ?? store.state.persona), [key]: value }));
  }

  function setJobStatus(jobStatus: JobStatus) {
    setSaved(false);
    setDraft((current) => {
      const base = current ?? store.state.persona;
      return {
        ...base,
        jobStatus,
        company: jobStatus === "No Job" ? "" : base.company,
        jobTitle: jobStatus === "No Job" ? "" : base.jobTitle,
      };
    });
  }

  return (
    <div className="grid gap-6">
      <section className="panel motion-card rounded-[28px] p-6">
        <h2 className="text-2xl font-semibold">Your details</h2>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-[var(--muted)]">
          Neptune uses this when you talk. You can change any of it later. Nothing here is locked.
        </p>
        <form
          className="mt-6 grid items-start gap-4 md:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            const jobStatus: JobStatus = form.jobStatus === "Custom" ? "Custom" : "No Job";
            const company = jobStatus === "Custom" ? form.company.trim() : "";
            const jobTitle = jobStatus === "Custom" ? form.jobTitle.trim() : "";
            store.updatePersona({
              ...form,
              jobStatus,
              company,
              jobTitle,
              education: form.education.trim(),
              career: careerLabel(jobStatus, company, jobTitle),
              city: form.location || form.city,
              stage: jobStatus === "No Job" ? "No Job" : jobTitle || form.stage,
            });
            setDraft(null);
            setSaved(true);
          }}
        >
          <Field label="Name" value={form.displayName} onChange={(value) => set("displayName", value)} required />
          <Field label="Birth date" type="date" value={form.birthDate} onChange={(value) => set("birthDate", value)} required />
          <CareerEducationFields
            jobStatus={form.jobStatus}
            company={form.company}
            jobTitle={form.jobTitle}
            education={form.education}
            onJobStatus={setJobStatus}
            onCompany={(value) => set("company", value)}
            onJobTitle={(value) => set("jobTitle", value)}
            onEducation={(value) => set("education", value)}
          />
          <Field label="Nationality" value={form.nationality} onChange={(value) => set("nationality", value)} required />
          <Field label="Location" value={form.location} onChange={(value) => set("location", value)} required />
          <div className="md:col-span-2 flex flex-wrap items-center gap-3">
            <PrimaryButton type="submit">Save details</PrimaryButton>
            {saved ? <p className="text-sm text-[var(--muted)]">Saved.</p> : null}
          </div>
        </form>
        {form.survey.length ? (
          <div className="mt-8 border-t border-[var(--line)] pt-6">
            <h3 className="text-lg font-semibold">What you told Neptune</h3>
            <dl className="mt-4 grid gap-4">
              {form.survey.map((item) => (
                <div key={item.question}>
                  <dt className="text-sm font-medium">{item.question}</dt>
                  <dd className="mt-1 text-sm leading-6 text-[var(--muted)]">{item.answer || "Left blank"}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : (
          <p className="mt-6 text-sm leading-6 text-[var(--muted)]">
            {form.surveySkipped ? "You skipped the survey. Neptune will learn from what you do next." : "No survey answers yet."}
          </p>
        )}
      </section>

      <section className="panel motion-card rounded-[28px] p-6">
        <h2 className="text-2xl font-semibold">Theme</h2>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-[var(--muted)]">
          System is the default. Light from 6:00 to 18:00, dark from 18:00 to 6:00. It checks again every minute.
        </p>
        <div className="mt-5">
          <ThemeSwitcher />
        </div>
      </section>

      <MemoryView />
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  required = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="font-medium">{label}</span>
      <input
        required={required}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`${fieldClass} h-11`}
      />
    </label>
  );
}
