"use client";

import { useState } from "react";
import { Pin, PinOff, Trash2 } from "lucide-react";
import { Field, fieldClass, GhostButton, Modal, PrimaryButton } from "@/components/workspace/ui";
import { useStore } from "@/components/workspace/store";
import { MEMORY_CATEGORIES, type MemoryCategory } from "@/lib/types";

export function MemoryView() {
  const { state, impact, updateMemory, deleteMemory, addMemory } = useStore();
  const [open, setOpen] = useState(false);

  return (
    <div className="grid gap-5">
      <div className="rounded-3xl border border-[var(--accent)] bg-[var(--accent-soft)] px-5 py-4">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">Live memory impact</p>
        <p className="mt-2 text-sm leading-6">{impact}</p>
      </div>
      <div className="flex justify-end">
        <PrimaryButton onClick={() => setOpen(true)}>+ Add custom rule</PrimaryButton>
      </div>
      <div className="grid gap-6">
        {MEMORY_CATEGORIES.map((category) => {
          const cards = state.memories.filter((card) => card.category === category);
          return (
            <section key={category}>
              <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--faint)]">{category}</h2>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                {cards.map((card) => (
                  <MemoryCardView
                    key={card.id}
                    card={card}
                    onChange={(patch) => updateMemory(card.id, patch)}
                    onDelete={() => deleteMemory(card.id)}
                  />
                ))}
                {cards.length === 0 ? (
                  <p className="text-sm text-[var(--muted)]">No rules in this category.</p>
                ) : null}
              </div>
            </section>
          );
        })}
      </div>
      {open ? (
        <AddMemoryModal
          onClose={() => setOpen(false)}
          onSave={(category, rule) => {
            addMemory({ category, rule });
            setOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}

function MemoryCardView({
  card,
  onChange,
  onDelete,
}: {
  card: {
    id: string;
    rule: string;
    source: string;
    active: boolean;
    pinned: boolean;
    category: MemoryCategory;
  };
  onChange: (patch: Partial<Pick<typeof card, "rule" | "active" | "pinned">>) => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(card.rule);

  return (
    <article className={`panel rounded-[24px] p-4 ${card.active ? "" : "opacity-60"}`}>
      {editing ? (
        <textarea
          className={`${fieldClass} h-28 py-2`}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
      ) : (
        <p className="text-sm leading-6">{card.rule}</p>
      )}
      <p className="mt-3 text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--faint)]">{card.source}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <GhostButton onClick={() => onChange({ active: !card.active })}>{card.active ? "Active" : "Off"}</GhostButton>
        {editing ? (
          <GhostButton
            onClick={() => {
              onChange({ rule: draft.trim() || card.rule });
              setEditing(false);
            }}
          >
            Save edit
          </GhostButton>
        ) : (
          <GhostButton
            onClick={() => {
              setDraft(card.rule);
              setEditing(true);
            }}
          >
            Inline edit
          </GhostButton>
        )}
        <GhostButton onClick={() => onChange({ pinned: !card.pinned })}>
          {card.pinned ? <PinOff size={14} /> : <Pin size={14} />}
          {card.pinned ? "Unpin" : "Pin"}
        </GhostButton>
        <button type="button" onClick={onDelete} className="inline-flex h-10 items-center gap-1 px-2 text-sm text-[var(--danger)]">
          <Trash2 size={14} /> Delete
        </button>
      </div>
    </article>
  );
}

function AddMemoryModal({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (category: MemoryCategory, rule: string) => void;
}) {
  const [category, setCategory] = useState<MemoryCategory>("Financial Guardrails");
  const [rule, setRule] = useState("");
  return (
    <Modal title="Add custom rule" onClose={onClose}>
      <form
        className="grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!rule.trim()) return;
          onSave(category, rule.trim());
        }}
      >
        <Field label="Category">
          <select className={fieldClass} value={category} onChange={(event) => setCategory(event.target.value as MemoryCategory)}>
            {MEMORY_CATEGORIES.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </Field>
        <Field label="Rule">
          <textarea className={`${fieldClass} h-28 py-2`} value={rule} onChange={(event) => setRule(event.target.value)} required />
        </Field>
        <PrimaryButton type="submit">Add rule</PrimaryButton>
      </form>
    </Modal>
  );
}
