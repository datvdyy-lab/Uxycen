import { hkd, roundMoney } from "@/lib/format";
import type { CareerProfile, SalaryPeriod } from "@/lib/types";

export function defaultCareerProfile(): CareerProfile {
  return {
    employmentStatus: "Final-Year Student / Job Seeker",
    currentJobTitle: "",
    currentSalary: 0,
    currentSalaryPeriod: "month",
    targetSalary: 0,
    targetSalaryPeriod: "month",
    roleKeywords: "",
    workMode: "Hong Kong",
  };
}

export function demoCareerProfile(): CareerProfile {
  return {
    employmentStatus: "Final-Year Student / Job Seeker",
    currentJobTitle: "",
    currentSalary: 8000,
    currentSalaryPeriod: "month",
    targetSalary: 28000,
    targetSalaryPeriod: "month",
    roleKeywords: "software engineer, full-stack, product analyst",
    workMode: "Hybrid",
  };
}

function periodOf(value: unknown, fallback: SalaryPeriod): SalaryPeriod {
  return value === "year" || value === "month" ? value : fallback;
}

function moneyOf(value: unknown) {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number) || number < 0) return 0;
  return roundMoney(number);
}

export function normalizeCareerProfile(value: unknown, fallback = defaultCareerProfile()): CareerProfile {
  if (!value || typeof value !== "object") return fallback;
  const record = value as Partial<CareerProfile>;
  const employmentStatus =
    record.employmentStatus === "Currently Employed" || record.employmentStatus === "Final-Year Student / Job Seeker"
      ? record.employmentStatus
      : fallback.employmentStatus;
  const workMode =
    record.workMode === "Hong Kong" || record.workMode === "Hybrid" || record.workMode === "Remote"
      ? record.workMode
      : fallback.workMode;
  return {
    employmentStatus,
    currentJobTitle: typeof record.currentJobTitle === "string" ? record.currentJobTitle : fallback.currentJobTitle,
    currentSalary: moneyOf(record.currentSalary ?? fallback.currentSalary),
    currentSalaryPeriod: periodOf(record.currentSalaryPeriod, fallback.currentSalaryPeriod),
    targetSalary: moneyOf(record.targetSalary ?? fallback.targetSalary),
    targetSalaryPeriod: periodOf(record.targetSalaryPeriod, fallback.targetSalaryPeriod),
    roleKeywords: typeof record.roleKeywords === "string" ? record.roleKeywords : fallback.roleKeywords,
    workMode,
  };
}

export function monthlyAmount(amount: number, period: SalaryPeriod) {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return period === "year" ? amount / 12 : amount;
}

export function salaryLabel(amount: number, period: SalaryPeriod) {
  if (!amount) return "Not set";
  return period === "year" ? `${hkd(amount)}/year` : `${hkd(amount)}/mo`;
}

export function upliftMonthly(profile: CareerProfile) {
  return roundMoney(
    monthlyAmount(profile.targetSalary, profile.targetSalaryPeriod) -
      monthlyAmount(profile.currentSalary, profile.currentSalaryPeriod),
  );
}

export function upliftText(profile: CareerProfile) {
  if (profile.targetSalary <= 0) return "Set a target salary to see the uplift.";
  const uplift = upliftMonthly(profile);
  if (Math.abs(uplift) < 1) return "Target matches current pay.";
  if (uplift > 0) return `${hkd(uplift)}/mo to reach the target.`;
  return `Current pay is already ${hkd(Math.abs(uplift))}/mo above the target.`;
}

export function careerUnset(profile: CareerProfile) {
  return (
    profile.targetSalary <= 0 &&
    profile.currentSalary <= 0 &&
    !profile.roleKeywords.trim() &&
    !profile.currentJobTitle.trim()
  );
}
