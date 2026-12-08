# Pamer Studio → multi-brand SaaS

Dogfood first (owner brands), then public signup. Product target: full suite —
**generate AI + schedule/publish + analytics + inbox** — built as ordered
milestones on Firebase + Cloud Run. Differentiator vs Metricool: **create**
pipeline (plan → AI → render → media) then publish with per-network captions.

## Locked decisions

- First customer: dogfood. Brands (Krida, Catat Saja, Bedug, …) live as brands
  under one org. Public signup only after M2–M3 are used daily without Metricool.
- Suite is full, but **sequential**: M0 → M1 → M2 → M3 → M4 → M5.
- Human approve before auto-publish (existing `approved` flow). AI drafts never
  publish raw.
- Default public billing later (M5): Midtrans seats + AI credits.

## Data model

| Path | Role |
| --- | --- |
| `users/{uid}` | `email`, `orgIds[]`, `defaultOrgId` |
| `orgs/{orgId}` | `name`, `plan`, `creditBalance`, `createdBy` |
| `orgs/{orgId}/members/{uid}` | `role`: `owner` \| `editor` \| `viewer`, `email` |
| `orgs/{orgId}/credits/{entryId}` | ledger: `delta`, `reason`, `brandId`, `at` |
| `orgs/{orgId}/brands/{brandId}` | mirror of a marketing brand; `projectId` points at legacy `projects/{id}` content during dogfood |
| `orgs/{orgId}/brands/{brandId}/connections/{network}` | OAuth status only (tokens in Secret Manager) |
| `orgs/{orgId}/brands/{brandId}/scheduledPosts/{id}` | media + per-network caption + providers status |
| `orgs/{orgId}/brands/{brandId}/insights/{day}` | daily aggregates from platform APIs |
| `orgs/{orgId}/brands/{brandId}/inbox/{threadId}` | synced comments / replies |

Dogfood org id: **`pamer-owner`**. Brand content (plan, media, calendar posts,
versions) stays in `projects/{brandId}` until a later cutover; brands docs are
the tenancy + SaaS surface (connections, schedule, insights, inbox).

## Milestones

### M0 — Tenancy + auth

- Membership via `orgs/.../members` + `users/{uid}.orgIds` (no single-email gate).
- Bootstrap: owner Google account seeds `pamer-owner` and membership.
- UI brand list from org brands; shared Studio nav unchanged.
- Migration: `node cloud/migrate-tenancy.mjs`

### M1 — Generate AI + org credits

- AI tab and cloud renders stay approve-priced.
- Usage appended to `orgs/{orgId}/credits`; Dashboard shows org balance.
- Media on the brand/project remains the source for scheduling.

### M2 — Schedule + publish

- `cloud/posting-worker.mjs` Cloud Job: due `scheduledPosts` + approved calendar
  captions → platform APIs when tokens exist.
- Connections UI per brand (YouTube, Meta IG/FB/Threads, TikTok).
- Per-network caption overrides on each scheduled post.

### M3 — Analytics

- `cloud/insights-worker.mjs` pulls official metrics into `insights/{day}`.
- Insights view: compare networks for one brand / campaign window (48h / 7d).

### M4 — Inbox

- `cloud/inbox-worker.mjs` syncs comments; reply from Pamer when API allows.
- Optional `firstCommentText` on publish (TikTok / Facebook).

### M5 — Public SaaS door

- Google signup → create org → invite members.
- Billing: seats + AI credits (Midtrans).
- App Check, rate limits, Storage isolation. Feature flag
  `PUBLIC_SIGNUP=false` until dogfood is stable 2–4 weeks after M2–M3.
- Checklist when flipping the flag: [`docs/saas-m5-public.md`](saas-m5-public.md).

## Non-goals (M0–M4)

- Competitor tracking, white-label agencies, ads manager.
- LinkedIn-first (add later; dogfood short networks first).
- Pixel-perfect Metricool UI clone — Pamer stays create-first.

## Risks

- Platform OAuth app review — dogfood with test users / dev mode first.
- AI cost without metering — M1 ledger is mandatory before public.
- Inbox scope creep — do not start M4 until M2 is stable on every dogfood brand.

## Commands

```sh
node cloud/migrate-tenancy.mjs [--dry-run]   # seed org + brands from projects/
node cloud/posting-worker.mjs [--dry-run]    # publish due scheduled + approved posts
node cloud/insights-worker.mjs [--dry-run]   # pull metrics shells / API when wired
node cloud/inbox-worker.mjs [--dry-run]      # sync inbox shells / API when wired
```

Agents: see `AGENTS.md` § SaaS / multi-user.
