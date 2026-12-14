import { normalizeCareerProfile } from "@/lib/career-profile";
import { curatedListings, collectListings, scoreInputFromProfile } from "@/lib/jobs";
import { buildNotification } from "@/lib/suggestions";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const profile = normalizeCareerProfile(record.profile);
  const memories = Array.isArray(record.memories)
    ? record.memories.filter((item): item is string => typeof item === "string").slice(0, 12)
    : [];
  const knownUrls = Array.isArray(record.knownUrls)
    ? record.knownUrls.filter((item): item is string => typeof item === "string").slice(0, 40)
    : [];
  const existingCount = Number(record.existingCount);
  const remaining = Number(record.remainingToday);
  const nextTask = typeof record.nextTask === "string" ? record.nextTask.slice(0, 160) : "";
  const score = scoreInputFromProfile(profile, memories);
  const query = profile.roleKeywords.split(",")[0]?.trim() || "software engineer";
  let listings = curatedListings();
  try {
    const live = await collectListings(query);
    if (live.listings.length) listings = live.listings;
  } catch {
    listings = curatedListings();
  }
  const notification = buildNotification({
    score,
    listings,
    existingCount: Number.isFinite(existingCount) ? existingCount : 0,
    knownUrls,
    remainingToday: Number.isFinite(remaining) ? remaining : null,
    nextTask,
  });
  return Response.json({ notification });
}
