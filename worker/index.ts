import vinextEntry from "vinext/server/fetch-handler";
import { runNeptuneSweep } from "../src/lib/neptune-sweep";

type WaitUntil = { waitUntil(promise: Promise<unknown>): void };

function forwardFetch(request: Request, env: unknown, ctx: WaitUntil) {
  const entry = vinextEntry as unknown;
  if (typeof entry === "function") {
    return (entry as (request: Request, ctx: WaitUntil, env: unknown) => Promise<Response> | Response)(request, ctx, env);
  }
  if (entry && typeof entry === "object" && "fetch" in entry) {
    const fetch = (entry as { fetch?: unknown }).fetch;
    if (typeof fetch === "function") {
      return (fetch as (this: unknown, request: Request, env: unknown, ctx: WaitUntil) => Promise<Response> | Response).call(
        entry,
        request,
        env,
        ctx,
      );
    }
  }
  return new Response("Uxycen is missing a fetch handler.", { status: 500 });
}

const worker = {
  fetch(request: Request, env: unknown, ctx: WaitUntil) {
    return forwardFetch(request, env, ctx);
  },
  scheduled(_event: { cron: string; scheduledTime: number }, env: unknown, ctx: WaitUntil) {
    ctx.waitUntil(runNeptuneSweep(env));
  },
};

export default worker;
