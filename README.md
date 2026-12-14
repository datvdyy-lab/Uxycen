# Uxycen

Neptune is Uxycen’s adaptive life-and-career assistant for final-year students and fresh graduates. It negotiates schedules, job deadlines, meals, and a Hong Kong spending allowance in one workspace.

## Run

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The marketing page, `/auth`, and `/app` all work without accounts. `/app` loads a guest demo (Alex Chan, fresh grad, Hong Kong) from local storage.

```bash
npm run build
```

Production output is a Cloudflare Worker via vinext. Deploy with:

```bash
npx @vinext/cloudflare deploy
```

## Environment

Copy `.env.example` to `.env`.

- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` turn on email/password auth, waitlist storage, and per-user sync. Without them, the app stays in guest demo mode.
- `SUPABASE_SERVICE_ROLE_KEY` lets the Worker cron insert Neptune notifications for each active user. The app still runs without it. Guests never need it.
- `GEMINI_API_KEY` is the first negotiate provider. If it is missing or times out, the route tries Cloudflare Workers AI (`AI` binding, `@cf/meta/llama-3.3-70b-instruct-fp8-fast`), then the built-in engine in `src/lib/uxycen-engine.ts`.

Free accounts get 15 Neptune cloud messages a day. Guests get 5. After that, later prompts stay in the on-device negotiation engine until 00:00 UTC. Job search, salary fields, and the memory summary keep working.

Run `supabase/schema.sql` in the Supabase SQL editor before expecting remote writes. Until those tables exist, waitlist and workspace changes confirm locally. The Worker cron is `0 */3 * * *` in `cloudflare.config.ts`, with the `scheduled` handler in `worker/index.ts`. Deploy that from your own Cloudflare login when you are ready. This repo does not deploy it for you.

## Theme

Light, dark, and system. System follows local time: light from 06:00–18:00, dark from 18:00–06:00, rechecked every minute. The choice is stored in `localStorage` and, when you are signed in, on `profiles.theme`.
