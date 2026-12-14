"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { CareerOutlook, CareerProfileForm } from "@/components/workspace/career-outlook";
import { Field, fieldClass, GhostButton, Modal, PrimaryButton } from "@/components/workspace/ui";
import { useStore } from "@/components/workspace/store";
import { formatWhen } from "@/lib/format";
import { parseJobBlurb, type JobDraft } from "@/lib/job-parse";
import { CAREER_STAGES, type CareerStage } from "@/lib/types";

const EMPTY: JobDraft = {
  company: "",
  role: "",
  location: "Hong Kong",
  deadline: "",
  notes: "",
  stage: "Saved",
};

export function CareerView() {
  const { state, setCareerStage, deleteCareer, toggleDone, addCareer } = useStore();
  const [open, setOpen] = useState(false);

  return (
    <div className="grid gap-4">
      <CareerProfileForm />
      <CareerOutlook matchLimit={6} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Career and deadline pipeline</h2>
          <p className="text-sm text-[var(--muted)]">Roles, deadlines, and the prep that lands on the timeline.</p>
        </div>
        <PrimaryButton onClick={() => setOpen(true)}>+ Add role / paste job blurb</PrimaryButton>
      </div>
      <div className="grid gap-3 xl:grid-cols-4">
        {CAREER_STAGES.map((stage) => (
          <section key={stage} className="panel motion-card rounded-[24px] p-3">
            <h3 className="px-2 py-2 text-sm font-semibold">
              {stage}
              <span className="num ml-2 text-[var(--faint)]">
                {state.career.filter((item) => item.stage === stage).length}
              </span>
            </h3>
            <div className="grid gap-3">
              {state.career
                .filter((item) => item.stage === stage)
                .map((item) => (
                  <article key={item.id} className="rounded-2xl border border-[var(--line)] bg-[var(--surface-strong)] p-3">
                    <p className="text-sm font-semibold leading-5">{item.role}</p>
                    <p className="text-sm text-[var(--muted)]">{item.company}</p>
                    <p className="mt-2 text-xs text-[var(--faint)]">
                      {item.location}
                      {item.deadline ? ` · ${item.deadline.includes("T") ? formatWhen(item.deadline) : item.deadline}` : ""}
                    </p>
                    <ul className="mt-3 grid gap-1.5">
                      {item.tasks.map((task) => (
                        <li key={task.id}>
                          <button
                            type="button"
                            onClick={() => toggleDone(task.id)}
                            className={`text-left text-xs leading-5 ${task.done ? "text-[var(--faint)] line-through" : ""}`}
                          >
                            {task.done ? "✓ " : "○ "}
                            {task.title}
                          </button>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-3 flex items-center gap-2">
                      <select
                        aria-label={`Move ${item.role}`}
                        className="h-9 flex-1 rounded-xl border border-[var(--line)] bg-transparent px-2 text-xs"
                        value={item.stage}
                        onChange={(event) => setCareerStage(item.id, event.target.value as CareerStage)}
                      >
                        {CAREER_STAGES.map((option) => (
                          <option key={option}>{option}</option>
                        ))}
                      </select>
                      <button type="button" aria-label={`Delete ${item.role}`} onClick={() => deleteCareer(item.id)} className="text-[var(--danger)]">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </article>
                ))}
            </div>
          </section>
        ))}
      </div>
      {open ? <AddRoleModal onClose={() => setOpen(false)} onSave={addCareer} /> : null}
    </div>
  );
}

function AddRoleModal({ onClose, onSave }: { onClose: () => void; onSave: (draft: JobDraft) => void }) {
  const [draft, setDraft] = useState<JobDraft>(EMPTY);
  const [blurb, setBlurb] = useState("");

  return (
    <Modal title="Add role / paste job blurb" onClose={onClose}>
      <form
        className="grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          onSave({ ...draft, company: draft.company || "Untitled company", role: draft.role || "Untitled role" });
          onClose();
        }}
      >
        <Field label="Paste a job blurb">
          <textarea
            className={`${fieldClass} h-28 py-2`}
            value={blurb}
            onChange={(event) => setBlurb(event.target.value)}
            placeholder={"Graduate Software Engineer\nCathay Digital\nQuarry Bay\nApply by 20 Dec 2026"}
          />
        </Field>
        <GhostButton
          onClick={() => {
            if (!blurb.trim()) return;
            setDraft(parseJobBlurb(blurb));
          }}
        >
          Extract details
        </GhostButton>
        <Field label="Role">
          <input className={fieldClass} value={draft.role} onChange={(event) => setDraft({ ...draft, role: event.target.value })} />
        </Field>
        <Field label="Company">
          <input className={fieldClass} value={draft.company} onChange={(event) => setDraft({ ...draft, company: event.target.value })} />
        </Field>
        <Field label="Location">
          <input className={fieldClass} value={draft.location} onChange={(event) => setDraft({ ...draft, location: event.target.value })} />
        </Field>
        <Field label="Deadline">
          <input className={fieldClass} value={draft.deadline ?? ""} onChange={(event) => setDraft({ ...draft, deadline: event.target.value })} />
        </Field>
        <Field label="Stage">
          <select
            className={fieldClass}
            value={draft.stage}
            onChange={(event) => setDraft({ ...draft, stage: event.target.value as CareerStage })}
          >
            {CAREER_STAGES.map((stage) => (
              <option key={stage}>{stage}</option>
            ))}
          </select>
        </Field>
        <PrimaryButton type="submit">Add to pipeline</PrimaryButton>
      </form>
    </Modal>
  );
}
