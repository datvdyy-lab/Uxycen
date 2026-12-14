/** Typed exactly, then submitted. Change it only by editing this file. */
export const DEVELOPER_PHRASE = "UxycenDeveloperAccess-Testing9092324X";

export const DEVELOPER_HEADER = "x-uxycen-developer";
export const DEVELOPER_SESSION_KEY = "uxycen_developer_until";
export const DEVELOPER_TTL_MS = 5 * 60 * 1000;

export function isDeveloperPhrase(value: string) {
  return value === DEVELOPER_PHRASE;
}

export function requestHasDeveloperAccess(request: Request) {
  return request.headers.get(DEVELOPER_HEADER) === DEVELOPER_PHRASE;
}
