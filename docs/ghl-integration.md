# GoHighLevel integration plan · MYTHRA homepage v2

## What the preview does today

The v2 homepage has **no forms**. Every call to action is a link: `/join` (Academy / Become a Filmmaker / Become a Creator), the YouTube film, or a `mailto:partner@mythrafilm.com` with a subject line (Licensing, Commission a Film, Brand partnership, Network interest, Distribution, Partner). So no lead can be "sent" and silently lost, and no success message is shown for anything that wasn't delivered.

The existing site already has a server-side GHL path that the next phase should reuse rather than duplicate:
- `app/api/inquiries/route.ts` (studio leads → GHL, with `lib/studio/lead-guard.ts` junk screening)
- `app/api/join/apply/route.ts` (cohort applications)
- `lib/egg/ghl.js` `syncContact()` (upsert with retry, used by /join)
- Keys come from Vercel env vars (`GHL_API_KEY` / `GHL_TOKEN`, `GHL_LOCATION_ID`). Keys are never in frontend code.

## Mapping for the full site (when the other pages are built)

| Intent (form `kind`) | GHL pipeline | Tags | Source page |
|---|---|---|---|
| academy_inquiry, masterclass_registration, student_registration | MYTHRA Academy | `academy`, `masterclass` | /academy, /academy/masterclass, /academy/pricing |
| production_brief | MYTHRA Studios | `studios`, `brief` | /studios, /brands, /contact |
| brand_partnership | MYTHRA Partnerships | `partnership` | /partners, /brands |
| licensing_inquiry | MYTHRA Licensing | `licensing` | /licensing, /originals |
| creator_interest | MYTHRA Network | `network`, `waitlist` | /network, /label |
| fan_pass_interest | MYTHRA Fan Pass | `fanpass`, `waitlist` | /fan-pass |
| meeting | book.mythrafilm.com (GHL calendar link) | — | /contact |

Pipeline and stage IDs go in env vars (`GHL_PIPELINE_<NAME>`, `GHL_STAGE_<NAME>`), not code. They must be created in the existing GHL location by the account owner; this build changes nothing in GHL.

## Subdomains (planned, not configured)

academy., learn., go., book., mail., network. on mythrafilm.com. No DNS records were touched. Each needs a CNAME set by the owner in the DNS provider and the matching domain added inside GHL.

## Rules

- Show success only after the API returns 2xx from GHL (or a stored fallback). On failure show the email address.
- Keep existing contacts; always upsert by email/phone.
- Consent checkbox for marketing email on every form.
