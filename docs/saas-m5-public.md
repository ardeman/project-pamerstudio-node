# M5 — Public SaaS door (checklist)

Do **not** flip this until dogfood has used M2 schedule/publish and M3 insights
for 2–4 weeks without Metricool (`docs/saas.md`).

## Enable when ready

1. Set `PUBLIC_SIGNUP = true` in [`web/public/saas.js`](../web/public/saas.js) and
   [`shared/saas.mjs`](../shared/saas.mjs).
2. Add “Create org” on the sign-in card (Google → `orgs/{id}` + owner member).
3. Invite flow: owner adds `members/{uid}` by email (Cloud Function custom token
   or magic link).
4. Midtrans: seats subscription + AI credit top-ups; write purchases into
   `orgs/{id}/credits` with positive `delta`.
5. Tighten Storage rules per `orgs/{orgId}/brands/{brandId}/…` prefixes.
6. Rate-limit AI (Firebase AI Logic / App Check already required).
7. Deploy Hosting + rules only after a dry run on a second Google account.

Until then, only bootstrap owner (`are.theman@gmail.com`) and explicit
`orgs/pamer-owner/members/{uid}` rows may sign in.
