import { upcoming } from "@/lib/dates";
import type { CareerItem, CareerStage, TimelineItem } from "@/lib/types";

const PLACES = [
  "Quarry Bay",
  "Central",
  "Admiralty",
  "Wan Chai",
  "Kwun Tong",
  "Tsim Sha Tsui",
  "Kowloon Bay",
  "Tai Koo",
  "Sha Tin",
  "Hong Kong",
];

export type JobDraft = {
  company: string;
  role: string;
  location: string;
  deadline: string | null;
  notes: string;
  stage: CareerStage;
};

export function parseJobBlurb(text: string): JobDraft {
  const lines = text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  let company = "";
  let role = "";
  let location = "";
  let deadline: string | null = null;

  for (const line of lines) {
    const labeledCompany = line.match(/^(?:company|employer)\s*[:\-]\s*(.+)$/i);
    const labeledRole = line.match(/^(?:role|title|position)\s*[:\-]\s*(.+)$/i);
    const labeledPlace = line.match(/^(?:location|where|office)\s*[:\-]\s*(.+)$/i);
    if (labeledCompany) company = labeledCompany[1].trim();
    if (labeledRole) role = labeledRole[1].trim();
    if (labeledPlace) location = labeledPlace[1].trim();
    const at = line.match(/\bat\s+([A-Z][\w&.'’\- ]{1,48})$/);
    if (at && !company) company = at[1].trim();
    if (!role && /(engineer|developer|analyst|designer|trainee|intern|associate|consultant)/i.test(line) && line.length < 90) {
      role = line.replace(/^[-*•]\s*/, "");
    }
    if (!location) {
      const found = PLACES.find((place) => line.toLowerCase().includes(place.toLowerCase()));
      if (found) location = found;
    }
    if (!deadline && /(deadline|apply|closing|before|by)\b/i.test(line)) {
      const date = line.match(
        /(\d{4}-\d{2}-\d{2})|(\d{1,2}\/\d{1,2}\/\d{4})|(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4})/i,
      );
      if (date) deadline = date[0];
    }
  }

  if (!role && lines[0]) role = lines[0];
  if (!company && lines[1]) company = lines[1];

  return {
    company: company || "Untitled company",
    role: role || "Untitled role",
    location: location || "Hong Kong",
    deadline,
    notes: text.trim().slice(0, 600),
    stage: "Saved",
  };
}

export function tasksForRole(role: string, company: string) {
  return [
    `Pull three proof points for ${role}`,
    `Draft one tailored CV bullet for ${company}`,
    `Block 45 minutes of quiet prep before you apply or interview`,
  ];
}

export function careerFromDraft(draft: JobDraft): { item: CareerItem; timeline: TimelineItem[] } {
  const tasks = tasksForRole(draft.role, draft.company).map((title) => ({
    id: crypto.randomUUID(),
    title,
    done: false,
  }));
  const item: CareerItem = {
    id: crypto.randomUUID(),
    company: draft.company,
    role: draft.role,
    stage: draft.stage,
    location: draft.location,
    deadline: draft.deadline,
    notes: draft.notes,
    tasks,
  };
  const timeline: TimelineItem[] = tasks.map((task, index) => ({
    id: task.id,
    title: task.title,
    detail: `${draft.role} · ${draft.company}`,
    at: upcoming(index + 1, 10 + index, 0),
    kind: index === 2 ? "focus" : "career",
    done: false,
  }));
  return { item, timeline };
}
