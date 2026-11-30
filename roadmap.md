# Roadmap — migrate MY LIFE TRACKER PRO

- [x] Move schema to Lovable Cloud, Google sign-in, imported-account claim on verified email
- [x] Copy app source (home, sign-in, Dashboard, Daily Tracker) and fix type errors
- [x] Build missing pages: Calendar, Statistics, Monthly Report, Yearly, Goals, Habit Management, Settings
- [x] Verify signed-in flows in browser (log, edit habit, goals, settings, export)
- [ ] Import existing records + users — blocked: waiting on user's CSV exports

## Vercel deployment

- [x] Configure Vercel server output instead of SPA fallback rewrites
- [x] Check root routing and add direct-route regression coverage
- [x] Verify signed-in and signed-out route refreshes locally; all 11 routing tests pass

## Vercel root-page investigation

- [x] Verify the public home route and refresh behavior locally with exact root-route regression coverage (12 routing tests pass; direct entry and refresh return 200)
- [x] Check the supplied live deployment at https://screenshot-exact-match-lovat.vercel.app: direct visits and refreshes at `/` and `/auth` return HTTP 200 and render the home and Google sign-in pages, with no browser runtime errors (2026-11-30); the reported 404 was not reproduced, so no routing change is justified
- [x] Audit every current page declaration, shared router, server entry, and sign-in guard; all 12 direct-route regression tests pass
- [x] Check remaining live Vercel links: Dashboard and Tracker correctly lead signed-out visitors to sign-in, but Calendar, Yearly, Statistics, Report, Goals, Habits, and Settings return the app's 404 on direct entry and refresh; no browser runtime errors
- [ ] Resolve the deployed route mismatch — blocked: the external Vercel deployment must be rebuilt from this project's latest source; access to its deployed commit and build settings is unavailable here, and signed-in Vercel behavior has not been tested

## Languages and bulk selection

- [ ] Translate all app UI into six languages, persist selection, and support Thai/Khmer fonts
- [ ] Add select-all weekdays and routine selection with saved bulk schedule/category/archive actions
- [ ] Test language persistence and signed-in bulk editing end to end
