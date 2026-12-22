# Deployment · MYTHRA homepage v2

## Where it lives

- Files: `public/v2/` (`index.html`, `style.css`, `app.js`, `shaders.js`, `poster-eye.jpg`, `poster-universe.jpg`). No new npm packages.
- Route: `/v2`, added as a rewrite in `next.config.ts`. The page has `noindex`.
- The live homepage `/` is **not changed**.

## Preview

Any push to a branch makes a Vercel preview deployment. Open `<preview-url>/v2`.

Local: `npm run dev` then http://localhost:3000/v2, or serve `public/` with any static server and open `/v2/index.html`.

Debug switches (query string): `?q=lite|standard|full` forces a quality tier; `?poster=eye|universe` renders a single still (used to make the poster images).

## Making it the homepage (only after approval)

1. In `next.config.ts`, change the `/` rewrite destination from `/home/index.html` to `/v2/index.html`.
2. Remove `<meta name="robots" content="noindex,nofollow">` from `public/v2/index.html`.
3. Merge to `master`; Vercel deploys production.
Rollback = revert that one line.

## Environment variables

None needed for the homepage. Forms on later pages use the existing GHL variables (see `ghl-integration.md` and `.env.example`).
