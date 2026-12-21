# Suite004 CRM

The project tracker for EDIT LOBBY's Suite004 premium clients: new briefs, deadlines, who's on what,
what's waiting on the client, and the end-of-day handover. Frontend and backend live in this one repo
and deploy to Vercel; the database is Supabase.

## What it does

| Screen | What's on it |
|---|---|
| **My day** | Overdue · Due today · Waiting on client · Next up. Key numbers, **New briefs** section, **Copy handover** (email + WhatsApp formats) |
| **Board** | Every status as a column (swipe sideways on a phone) |
| **Projects** | Search and filter by client, PM, editor; table on desktop, cards on a phone |
| **Project** | One-tap status, full edit form, the Tally brief behind it, and change history |
| **Briefs** | New briefs, briefs that need a client (assign in one step), Tally check log, **Run Tally sync now** |
| **Clients** | Each client's active work and overdue count |

Responsive from 360 px phones to wide desktops, dark mode, live updates (a change on one screen shows
on everyone's within seconds). Sign-in is by emailed link, for PMs and founders only.

## How briefs come in

```
Client submits the Tally brief form (https://tally.so/r/0VMpOj)
   │
   ├─ instantly ──► Supabase function tally-intake (signed webhook)
   │
   └─ 9:40 AM + 5:30 PM IST ──► Vercel schedule → app/api/schedules/tally-sync
                                    (catches anything the webhook missed, e.g. late-night briefs)
   ▼
ingest_tally()  → brief + project ("Brief" status), client matching, missing items,
                  "needs client" review item. Duplicates from the two routes are skipped.
```

Rules: overdue = the deadline has passed and the next move is ours (Brief, In edit, Internal review,
Revisions). Internal deadline = one day before the client's. Waiting on client turns red after 2 days.
All times are IST.

## Repo layout

| Path | What it is |
|---|---|
| `app/` | Next.js 16 app (App Router): screens, sign-in, server actions, the schedule route |
| `components/` | Cards, day board, forms, navigation, live updates |
| `lib/rules.ts` | Business rules (IST, overdue, day buckets, handover text): covered by tests |
| `lib/tally.ts`, `lib/sync.ts` | Tally API client and the scheduled sync |
| `lib/supabase/` | Browser, server (signed-in user) and admin (service role) clients |
| `proxy.ts` | Keeps sessions fresh; sends signed-out visitors to `/login` |
| `vercel.json` | The two Tally sync schedules (9:40 and 17:30 Asia/Kolkata) |
| `supabase/` | Database migrations, the `tally-intake` webhook function, `config.toml` |
| `tests/` | Vitest tests |
| `legacy/artifact-board/` | The original Claude board, kept for reference |
| `scripts/migrate-board/` | One-off script that copied the old board into Supabase |

## Deploy to Vercel (first time)

1. **Upload this repo to GitHub.** GitHub Desktop or `git push` is best: dragging folders into the
   GitHub website can skip hidden files such as `.gitignore`, `.env.example` and `supabase/config.toml`.
2. **Vercel → Add New → Project → Import** your GitHub repo. Framework: Next.js (auto-detected).
   Leave build settings at their defaults.
3. **Environment variables** (Settings → Environment Variables, for Production and Preview):
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
   `TALLY_API_KEY`, `TALLY_FORM_ID`, and `NEXT_PUBLIC_SITE_URL` once you know the site address.
   See `.env.example` for where each value comes from.
4. **Deploy.** Then copy the site address (e.g. `https://suite004-crm.vercel.app`).
5. **Supabase → Authentication → URL Configuration:** set **Site URL** to the site address and add
   `https://<your-site>/auth/callback` to **Redirect URLs**. Without this, sign-in links won't work.
6. **Check the schedules:** Vercel project → **Schedules** should list `tally-sync-morning` and
   `tally-sync-evening`. Use **Run Schedule** once to test, or the **Run Tally sync now** button on Briefs.

On the Hobby plan, schedules can start up to 15 minutes late (9:40–9:55 and 5:30–5:45 PM).
Every push to `main` then deploys automatically; every pull request gets its own preview link.

## Who can sign in

Only emails in the `team_allowlist` table (PMs and founders). Add someone in Supabase → SQL editor:

```sql
insert into team_allowlist (email, name, role) values ('name@editlobby.team', 'Name', 'pm');
```

Remove access with `delete from team_allowlist where email = '...';`. Row-level security in the
database enforces this for every read and write, so the list is the real gate, not just the login page.

## Local development

```bash
npm install
cp .env.example .env.local   # fill in the server-only values
npm run dev                  # http://localhost:3000
npm test                     # rules + Tally conversion tests
npm run build                # what Vercel runs
```

Sign-in links locally need `http://localhost:3000/auth/callback` in Supabase's Redirect URLs.

## Database changes

Migrations live in `supabase/migrations/` in the order they were applied. With the Supabase CLI:

```bash
supabase link --project-ref kkknczklgkddljbolqcr
supabase db push                         # apply new migrations
supabase functions deploy tally-intake   # reads config.toml, so verify_jwt stays off
```

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| Brief not showing after submitting | Check Briefs → Recent Tally checks, or run **Run Tally sync now** |
| Webhook 401 `UNAUTHORIZED_NO_AUTH_HEADER` | `verify_jwt` got switched on for `tally-intake`; redeploy with `config.toml` |
| Webhook 401 "Bad signature" | Tally's signing secret doesn't match `TALLY_SIGNING_SECRET` in Supabase |
| Sync says "check TALLY_API_KEY" | The Tally key in Vercel is wrong or was rotated |
| "No access yet" after signing in | The email isn't in `team_allowlist` |
| Sign-in link says expired | Link opened in a different browser, or the redirect URL isn't set in Supabase |
