import type { Persona, SurveyAnswer } from "@/lib/types";

export const SIGNUP_KEY = "uxycen-signup-profile";

export function completePersona(persona: Partial<Persona> | null | undefined, fallback: Persona): Persona {
  return {
    displayName: persona?.displayName || fallback.displayName,
    stage: persona?.stage || fallback.stage,
    city: persona?.city || fallback.city,
    birthDate: persona?.birthDate || "",
    career: persona?.career || "",
    education: persona?.education || "",
    nationality: persona?.nationality || "",
    location: persona?.location || persona?.city || fallback.location,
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
