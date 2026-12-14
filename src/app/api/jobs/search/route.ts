import { scoreInputFromProfile, searchJobs, type ScoreInput } from "@/lib/jobs";
import { normalizeCareerProfile } from "@/lib/career-profile";
import type { WorkMode } from "@/lib/types";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Job search could not be read." }, { status: 400 });
  }
  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const memories = Array.isArray(record.memories)
    ? record.memories.filter((item): item is string => typeof item === "string").map((item) => item.slice(0, 300)).slice(0, 12)
    : [];
  const profile = normalizeCareerProfile(record.profile);
  if (typeof record.keywords === "string") profile.roleKeywords = record.keywords.slice(0, 200);
  if (record.workMode === "Hong Kong" || record.workMode === "Hybrid" || record.workMode === "Remote") {
    profile.workMode = record.workMode as WorkMode;
  }
  const score: ScoreInput = scoreInputFromProfile(profile, memories);
  try {
    const result = await searchJobs(score);
    return Response.json(result);
  } catch {
    const fallback = await searchJobs({ ...score, keywords: "" }).catch(() => null);
    if (fallback) return Response.json(fallback);
    return Response.json({ jobs: [], degraded: true });
  }
}
