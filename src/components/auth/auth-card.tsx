"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/brand";
import { CareerEducationFields } from "@/components/profile/career-fields";
import { ThemeSwitcher } from "@/components/theme/theme-switcher";
import { fieldClass } from "@/components/workspace/ui";
import { careerLabel, writeSignupPersona } from "@/lib/profile";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { SURVEY_QUESTIONS } from "@/lib/survey";
import type { JobStatus, Persona, SurveyAnswer } from "@/lib/types";

type Tab = "in" | "up";
type Step = "account" | "survey";

const EMPTY_PERSON = {
  displayName: "",
  birthDate: "",
  jobStatus: "" as "" | JobStatus,
  company: "",
  jobTitle: "",
  education: "",
  nationality: "",
  location: "",
};

export function AuthCard() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("in");
  const [step, setStep] = useState<Step>("account");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [person, setPerson] = useState(EMPTY_PERSON);
  const [answers, setAnswers] = useState<string[]>(() => SURVEY_QUESTIONS.map(() => ""));
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  function persona(survey: SurveyAnswer[], surveySkipped: boolean): Persona {
    const jobStatus: JobStatus = person.jobStatus === "Custom" ? "Custom" : "No Job";
    const company = jobStatus === "Custom" ? person.company.trim() : "";
    const jobTitle = jobStatus === "Custom" ? person.jobTitle.trim() : "";
    const career = careerLabel(jobStatus, company, jobTitle);
    return {
      displayName: person.displayName.trim(),
      stage: jobStatus === "No Job" ? "No Job" : jobTitle || career,
      city: person.location.trim(),
      birthDate: person.birthDate,
      career,
      jobStatus,
      company,
      jobTitle,
      education: person.education.trim(),
      nationality: person.nationality.trim(),
      location: person.location.trim(),
      surveySkipped,
      survey,
    };
  }

  async function finish(surveySkipped: boolean) {
    setError("");
    setPending(true);
    const survey: SurveyAnswer[] = surveySkipped
      ? []
      : SURVEY_QUESTIONS.map((question, index) => ({ question, answer: answers[index]?.trim() ?? "" }));
    const profile = persona(survey, surveySkipped);
    writeSignupPersona(profile);
    const supabase = supabaseBrowser();
    if (!supabase) {
      setPending(false);
      router.push("/app");
      return;
    }
    const result = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          display_name: profile.displayName,
          birth_date: profile.birthDate,
          career: profile.career,
          job_status: profile.jobStatus,
          company: profile.company,
          job_title: profile.jobTitle,
          education: profile.education,
          nationality: profile.nationality,
          location: profile.location,
        },
      },
    });
    if (result.error) {
      setPending(false);
      setError(result.error.message);
      return;
    }
    const userId = result.data.user?.id;
    if (userId) {
      await supabase.from("profiles").update({
        display_name: profile.displayName,
        stage: profile.stage,
        city: profile.city,
        birth_date: profile.birthDate,
        career: profile.career,
        job_status: profile.jobStatus,
        company: profile.company,
        job_title: profile.jobTitle,
        education: profile.education,
        nationality: profile.nationality,
        location: profile.location,
        survey: profile.survey,
        survey_skipped: profile.surveySkipped,
        updated_at: new Date().toISOString(),
      }).eq("id", userId);
    }
    setPending(false);
    router.push("/app");
    router.refresh();
  }

  async function signIn(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const supabase = supabaseBrowser();
    if (!supabase) {
      setError("Supabase is not configured yet. Continue in guest demo mode.");
      return;
    }
    setPending(true);
    const result = await supabase.auth.signInWithPassword({ email, password });
    setPending(false);
    if (result.error) {
      setError(result.error.message);
      return;
    }
    router.push("/app");
    router.refresh();
  }

  return (
    <main className="grid min-h-screen place-items-center px-4 py-12">
      <div className={`w-full ${tab === "up" ? "max-w-2xl" : "max-w-md"}`}>
        <div className="mb-6 flex items-center justify-between gap-3">
          <Link href="/" aria-label="Uxycen home">
            <Logo />
          </Link>
          <ThemeSwitcher compact />
        </div>
        <div className="panel motion-in rounded-[28px] p-6">
          <div className="grid grid-cols-2 rounded-full bg-[var(--accent-soft)] p-1 text-sm">
            <button
              type="button"
              onClick={() => {
                setTab("in");
                setStep("account");
                setError("");
              }}
              className={`h-10 rounded-full ${tab === "in" ? "bg-[var(--surface-strong)] font-semibold" : "text-[var(--muted)]"}`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("up");
                setStep("account");
                setError("");
              }}
              className={`h-10 rounded-full ${tab === "up" ? "bg-[var(--surface-strong)] font-semibold" : "text-[var(--muted)]"}`}
            >
              Sign Up
            </button>
          </div>

          {tab === "in" ? (
            <form onSubmit={signIn} className="mt-5 grid gap-3">
              <Label label="Email">
                <input required type="email" autoComplete="email" className={fieldClass} value={email} onChange={(event) => setEmail(event.target.value)} />
              </Label>
              <PasswordField value={password} onChange={setPassword} showForgot />
              {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
              <button type="submit" disabled={pending} className="motion-press mt-1 h-11 rounded-full bg-[var(--accent)] text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-60">
                {pending ? "Please wait…" : "Sign in"}
              </button>
            </form>
          ) : step === "account" ? (
            <form
              className="mt-5 grid items-start gap-3 sm:grid-cols-2"
              onSubmit={(event) => {
                event.preventDefault();
                setError("");
                setStep("survey");
              }}
            >
              <p className="sm:col-span-2 text-sm leading-6 text-[var(--muted)]">
                These details are required. Neptune uses them to understand you before the workspace opens.
              </p>
              <Label label="Name">
                <input required className={fieldClass} value={person.displayName} onChange={(event) => setPerson({ ...person, displayName: event.target.value })} autoComplete="name" />
              </Label>
              <Label label="Birth date">
                <input required type="date" className={fieldClass} value={person.birthDate} onChange={(event) => setPerson({ ...person, birthDate: event.target.value })} />
              </Label>
              <CareerEducationFields
                jobStatus={person.jobStatus}
                company={person.company}
                jobTitle={person.jobTitle}
                education={person.education}
                onJobStatus={(jobStatus) =>
                  setPerson({
                    ...person,
                    jobStatus,
                    company: jobStatus === "No Job" ? "" : person.company,
                    jobTitle: jobStatus === "No Job" ? "" : person.jobTitle,
                  })
                }
                onCompany={(company) => setPerson({ ...person, company })}
                onJobTitle={(jobTitle) => setPerson({ ...person, jobTitle })}
                onEducation={(education) => setPerson({ ...person, education })}
              />
              <Label label="Nationality">
                <input required className={fieldClass} value={person.nationality} onChange={(event) => setPerson({ ...person, nationality: event.target.value })} />
              </Label>
              <Label label="Location">
                <input required className={fieldClass} value={person.location} onChange={(event) => setPerson({ ...person, location: event.target.value })} />
              </Label>
              <Label label="Email">
                <input required type="email" autoComplete="email" className={fieldClass} value={email} onChange={(event) => setEmail(event.target.value)} />
              </Label>
              <PasswordField value={password} onChange={setPassword} />
              {error ? <p className="text-sm text-[var(--danger)] sm:col-span-2">{error}</p> : null}
              <button type="submit" className="motion-press h-11 rounded-full bg-[var(--accent)] text-sm font-semibold text-[var(--accent-ink)] sm:col-span-2">
                Continue to survey
              </button>
            </form>
          ) : (
            <form
              className="mt-5 grid gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                void finish(false);
              }}
            >
              <div>
                <p className="text-lg font-semibold">Ten questions for Neptune</p>
                <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
                  Answer what you want. You can skip the survey. Your personal details stay.
                </p>
              </div>
              {SURVEY_QUESTIONS.map((question, index) => (
                <label key={question} className="grid gap-1.5 text-sm">
                  <span className="font-medium leading-6">{index + 1}. {question}</span>
                  <textarea
                    rows={2}
                    className={`${fieldClass} py-3 leading-6`}
                    value={answers[index]}
                    onChange={(event) => {
                      const next = [...answers];
                      next[index] = event.target.value;
                      setAnswers(next);
                    }}
                  />
                </label>
              ))}
              {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
              <div className="flex flex-wrap gap-3">
                <button type="submit" disabled={pending} className="motion-press h-11 rounded-full bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-ink)] disabled:opacity-60">
                  {pending ? "Please wait…" : "Finish and open workspace"}
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => void finish(true)}
                  className="motion-press h-11 rounded-full border border-[var(--line)] px-5 text-sm font-medium"
                >
                  Skip survey
                </button>
              </div>
            </form>
          )}
        </div>
        <p className="mt-4 text-center text-sm">
          <Link href="/app" className="font-semibold text-[var(--accent)]">
            Continue in Guest Demo Mode
          </Link>
        </p>
      </div>
    </main>
  );
}

function Label({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="font-medium">{label}</span>
      {children}
    </label>
  );
}

function PasswordField({
  value,
  onChange,
  showForgot = false,
}: {
  value: string;
  onChange: (value: string) => void;
  showForgot?: boolean;
}) {
  return (
    <div className="grid gap-1.5 text-sm">
      <span className="flex items-center justify-between gap-3">
        <label htmlFor="password" className="font-medium">
          Password
        </label>
        {showForgot ? (
          <button type="button" className="text-xs font-medium text-[var(--accent)]" onClick={() => undefined}>
            Forgot password?
          </button>
        ) : null}
      </span>
      <input
        id="password"
        required
        type="password"
        minLength={6}
        autoComplete={showForgot ? "current-password" : "new-password"}
        className={fieldClass}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
