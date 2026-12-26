/** Typed into Developer settings. Change it only by editing this file. */
export const LOCKDOWN_PASSWORD = "DATVCreativeXtudiosDeepXycenDeveloperAccessRestricted9092324X-6565";

export function passwordMatches(input: string) {
  const value = typeof input === "string" ? input : "";
  let mismatch = value.length === LOCKDOWN_PASSWORD.length ? 0 : 1;
  const length = Math.max(value.length, LOCKDOWN_PASSWORD.length);
  for (let index = 0; index < length; index += 1) {
    const left = value.charCodeAt(index) || 0;
    const right = LOCKDOWN_PASSWORD.charCodeAt(index) || 0;
    mismatch |= left ^ right;
  }
  return mismatch === 0;
}
