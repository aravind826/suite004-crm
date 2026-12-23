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

## Editors list

The Editor dropdown reads the `editors` table (staff first, then freelancers). In Supabase → SQL editor:

```sql
insert into editors (name, freelancer) values ('Name', false);    -- add (true = freelancer)
update editors set active = false where name = 'Name';            -- hide from the dropdown
update editors set freelancer = true where name = 'Name';         -- mark as freelancer
```

Hiding an editor keeps their name on past projects. A project whose editor isn't on the list (for example
an older "Abhilash, Aryan") keeps that value until someone picks a new one.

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

## Delivered work, Editors and the Premium clients tracker (22 Dec 2026)
- **/work**: every delivered project grouped by month. Under each project: editor, Frame.io link(s), and the delivery date (or just the month when the tracker only had a month). Filter by client, editor or text.
- **/editors**: one lane per editor for the next 7 days (by client deadline), plus what's with the client. Green = free (nothing on our side). Unassigned work and editors not on the roster are listed at the bottom.
- **My day**: "Recently visited" (per person, table `project_visits`) replaces saved views. "Chase today" lists work with the client for 2+ days, each with a drafted nudge to copy. Project pages show the same nudge. Nothing is ever sent from the app.
- **Status board**: the Delivered column shows the last 14 days only, with a link to /work.
- The Premium clients tracker was imported on 22 Dec: 327 new projects (312 delivered), 27 rows matched to live projects, all recorded in `tracker_rows`. PAM AI's tab (links only) was not imported.
- A cloud scheduled task, "Suite004 sheets sync" (9:20, 11:20, 13:20, 15:20, 17:20 IST, Mon–Sat), brings in new or changed tracker rows and sets editors from the Task Assignment Sheet, in both Supabase and the old board. The WhatsApp board task, ten minutes later, sets editors from the editor groups (old board only).
- `supabase/pending/delivered_on_auto.sql` is an optional trigger that stamps `delivered_on` whenever any project becomes Delivered. It is not applied yet; the app already stamps it for its own changes.
- **Clients waiting on us** (top of My day): reply drafts from the hourly WhatsApp check, longest wait first, each editable with Copy reply / Mark replied. Table `reply_drafts`. The check writes them to the old board; the cloud task "Suite004 reply drafts to the new app" (hourly at :14, 10:14–20:14 IST) copies them here and keeps "replied" in step both ways. Nothing is ever sent from the app.

## Edit brief PDF (23 Dec 2026)
- Every project page has **⤓ Brief PDF** (downloads `Suite004 - <project> Edit Brief.pdf`) and **Write brief / Edit brief**.
- The PDF follows the Suite004 edit-brief format (maroon masthead with the wordmark, three-colour stripe, Overview · Footage & Assets · Structure & Script · Style, Music & References · Deliverables & Timeline, page footer). Empty sections are left out.
- Until a PM writes the brief, the PDF is built from the client's Tally answers (raw files, brand guidelines, references, notes, target date) and the project (deadline, latest Frame.io link, next step).
- The brief is stored in `projects.brief_doc` (jsonb). Text fields take `**bold**` and `[text](https://link)`.
- Rendered on the server with `@react-pdf/renderer` (fonts in `assets/fonts`: Inter and Oswald, both SIL OFL); page numbers are stamped with `pdf-lib`.

## Suite004 look (option D, 23 Dec 2026)

- Dark Suite004 theme across every page: oxblood/maroon background, cream text, purple for actions, olive and pale green accents, Fraunces headings and Inter for the rest. Colours live in `app/globals.css`.
- Header has the Suite004 arch mark (`components/logo-mark.tsx`) and pill-style navigation.
- My day: greeting with today's counts, KPI cards, "Clients waiting on us" reply drafts, then **Up next**, a numbered queue (overdue, due today, with client, next) with the selected project in a panel on the right (Frame.io, ⤓ Brief PDF, Edit, drafted nudge). On phones each queue card opens the project page.
- The Brief PDF button is in that panel and at the top of every project page.

## Sign-in: Google + email link (23 Dec 2026)

- **Continue with Google** is the main way in. Anyone can pick a Google account, but `/auth/callback` checks `team_allowlist` (via `is_team()`): accounts not on it are signed out, removed from Supabase Auth, and shown a plain "isn't on the access list" message. If the check itself fails, nothing is removed.
- The **email link** stays as a backup, with the last email remembered on the device, a countdown before another can be sent (Supabase allows one per address per 60s), and plain messages for an address not on the list or a link that failed.
- The app trims any trailing `/` from `NEXT_PUBLIC_SITE_URL`.

### Switch on Google (one time, ~10 minutes)
1. Google Cloud Console → create a project (or reuse one) → **APIs & Services → OAuth consent screen**: user type **Internal** if suite004.com and editlobby.team are in one Google Workspace, otherwise **External**; app name "Suite004 Projects".
2. **Credentials → Create credentials → OAuth client ID → Web application.** Authorised redirect URI: `https://kkknczklgkddljbolqcr.supabase.co/auth/v1/callback`.
3. Copy the client ID and secret into Supabase → **Authentication → Sign In / Providers → Google**, and turn it on.
4. Supabase → **Authentication → URL Configuration**: Site URL `https://suite004-crm.vercel.app`, and `https://suite004-crm.vercel.app/auth/callback` under Redirect URLs (already set if email links work).

Until step 3 is done the Google button shows "Google sign-in isn't available right now"; the email link keeps working.

### Branded sign-in email (optional)
- Supabase → Authentication → Emails → Templates: paste `supabase/email-templates/magic-link.html` into **Magic link** and `confirm-signup.html` into **Confirm sign up**, with the subject at the top of each file.
- To send from a Suite004 address (Authentication → Emails → SMTP settings), e.g. with Resend: verify suite004.com there (it gives DNS records to add), create an API key, then set host `smtp.resend.com`, port `465`, username `resend`, password = the API key, sender `signin@suite004.com`, name `Suite004`. Then raise the email limit under Authentication → Rate limits.
