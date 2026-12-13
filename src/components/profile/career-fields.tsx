import { fieldClass } from "@/components/workspace/ui";
import type { JobStatus } from "@/lib/types";

export function CareerEducationFields({
  jobStatus,
  company,
  jobTitle,
  education,
  onJobStatus,
  onCompany,
  onJobTitle,
  onEducation,
}: {
  jobStatus: "" | JobStatus;
  company: string;
  jobTitle: string;
  education: string;
  onJobStatus: (value: JobStatus) => void;
  onCompany: (value: string) => void;
  onJobTitle: (value: string) => void;
  onEducation: (value: string) => void;
}) {
  return (
    <>
      <label className="grid content-start gap-1.5 self-start text-sm">
        <span className="font-medium">Career</span>
        <select
          required
          className={`${fieldClass} h-11`}
          value={jobStatus}
          aria-label="Career"
          onChange={(event) => {
            const value = event.target.value;
            if (value === "No Job" || value === "Custom") onJobStatus(value);
          }}
        >
          <option value="" disabled>
            Select
          </option>
          <option value="No Job">No Job</option>
          <option value="Custom">Custom</option>
        </select>
      </label>
      {jobStatus === "Custom" ? (
        <>
          <label className="grid content-start gap-1.5 self-start text-sm">
            <span className="font-medium">Company</span>
            <input required className={`${fieldClass} h-11`} value={company} onChange={(event) => onCompany(event.target.value)} />
          </label>
          <label className="grid content-start gap-1.5 self-start text-sm">
            <span className="font-medium">Job title</span>
            <input required className={`${fieldClass} h-11`} value={jobTitle} onChange={(event) => onJobTitle(event.target.value)} />
          </label>
        </>
      ) : null}
      <label className="grid content-start gap-1.5 self-start text-sm">
        <span className="font-medium">Highest education</span>
        <input
          required
          className={`${fieldClass} h-11`}
          value={education}
          placeholder="Cambridge University"
          onChange={(event) => onEducation(event.target.value)}
        />
        <span className="text-xs leading-5 text-[var(--muted)]">The school, for example Cambridge University.</span>
      </label>
    </>
  );
}
