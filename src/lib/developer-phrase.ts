/** Typed exactly, then submitted. Change it only by editing this file. */
const DEVELOPER_PHRASES = [
  "UxycenDeveloperAccess-Testing9092324X",
  "UxycenDeveloperAccessTesting9092324X",
] as const;

export const DEVELOPER_PHRASE = DEVELOPER_PHRASES[0];
export const DEVELOPER_ACTIVATED_MESSAGE =
  "Developer mode is activated. Developer mode will be on for this tab.";

export const DEVELOPER_HEADER = "x-uxycen-developer";
export const DEVELOPER_SESSION_KEY = "uxycen_developer_until";
export const DEVELOPER_TTL_MS = 5 * 60 * 1000;

export function isDeveloperPhrase(value: string) {
  const text = value.trim();
  return DEVELOPER_PHRASES.some((phrase) => text === phrase);
}

export function requestHasDeveloperAccess(request: Request) {
  return request.headers.get(DEVELOPER_HEADER) === DEVELOPER_PHRASE;
}
