import type { JobStatus, Persona, SurveyAnswer } from "@/lib/types";

export const SIGNUP_KEY = "uxycen-signup-profile";

export function careerLabel(jobStatus: JobStatus, company: string, jobTitle: string) {
  if (jobStatus === "No Job") return "No Job";
  const title = jobTitle.trim();
  const employer = company.trim();
  if (title && employer) return `${title} at ${employer}`;
  return title || employer || "Custom";
}

export function inferCareer(persona: Partial<Persona> | null | undefined): {
  jobStatus: JobStatus;
  company: string;
  jobTitle: string;
} {
  if (persona?.jobStatus === "No Job") return { jobStatus: "No Job", company: "", jobTitle: "" };
  if (persona?.jobStatus === "Custom") {
    return {
      jobStatus: "Custom",
      company: persona.company?.trim() || "",
      jobTitle: persona.jobTitle?.trim() || "",
    };
  }
  const career = persona?.career?.trim() || "";
  if (!career || /^no job$/i.test(career)) return { jobStatus: "No Job", company: "", jobTitle: "" };
  const at = career.match(/^(.*?)\s+at\s+(.+)$/i);
  if (at) return { jobStatus: "Custom", jobTitle: at[1].trim(), company: at[2].trim() };
  return { jobStatus: "Custom", jobTitle: career, company: persona?.company?.trim() || "" };
}

export function completePersona(persona: Partial<Persona> | null | undefined, fallback: Persona): Persona {
  const career = inferCareer(persona);
  const storedCareer = persona?.career?.trim();
  const location = persona?.location || persona?.city || fallback.location;
  return {
    displayName: persona?.displayName || fallback.displayName,
    stage:
      persona?.stage ||
      (career.jobStatus === "No Job" ? "No Job" : career.jobTitle || fallback.stage),
    city: persona?.city || persona?.location || fallback.city,
    birthDate: persona?.birthDate || "",
    jobStatus: career.jobStatus,
    company: career.company,
    jobTitle: career.jobTitle,
    career: storedCareer || careerLabel(career.jobStatus, career.company, career.jobTitle),
    education: persona?.education || "",
    nationality: persona?.nationality || "",
    location,
    surveySkipped: Boolean(persona?.surveySkipped),
    survey: Array.isArray(persona?.survey) ? persona.survey.filter(isAnswer) : [],
  };
}

function isAnswer(value: unknown): value is SurveyAnswer {
  if (!value || typeof value !== "object") return false;
  const record = value as SurveyAnswer;
  return typeof record.question === "string" && typeof record.answer === "string";
}

export function readSignupPersona(): Partial<Persona> | null {
  try {
    const raw = localStorage.getItem(SIGNUP_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<Persona>;
  } catch {
    return null;
  }
}

export function writeSignupPersona(persona: Persona) {
  localStorage.setItem(SIGNUP_KEY, JSON.stringify(persona));
}

export function clearSignupPersona() {
  localStorage.removeItem(SIGNUP_KEY);
}
