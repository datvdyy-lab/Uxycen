"use client";

import { useState } from "react";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { MemoryView } from "@/components/workspace/memory-view";
import { useStore } from "@/components/workspace/store";
import { fieldClass, PrimaryButton } from "@/components/workspace/ui";
import type { Persona } from "@/lib/types";

export function SettingsView() {
  const store = useStore();
  const [form, setForm] = useState<Persona>(store.state.persona);
  const [saved, setSaved] = useState(false);

  function set<K extends keyof Persona>(key: K, value: Persona[K]) {
    setSaved(false);
    setForm((current) => ({ ...current, [key]: value }));
  }

  return (
    <div className="grid gap-6">
      <section className="panel rounded-[28px] p-6">
        <h2 className="text-2xl font-semibold">Your details</h2>
        <p className="mt-2 max-w-2xl text-sm leading-7 text-[var(--muted)]">
          Neptune uses this when you talk. You can change any of it later. Nothing here is locked.
        </p>
        <form
          className="mt-6 grid gap-4 md:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            store.updatePersona({
              ...form,
              city: form.location || form.city,
              stage: form.career || form.stage,
            });
            setSaved(true);
          }}
        >
          <Field label="Name" value={form.displayName} onChange={(value) => set("displayName", value)} required />
          <Field label="Birth date" type="date" value={form.birthDate} onChange={(value) => set("birthDate", value)} required />
          <Field label="Career" value={form.career} onChange={(value) => set("career", value)} required />
          <Field label="Education" value={form.education} onChange={(value) => set("education", value)} required />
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

      <section className="panel rounded-[28px] p-6">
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
        className={fieldClass}
      />
    </label>
  );
}
