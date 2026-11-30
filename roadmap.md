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
- [ ] Reproduce the reported Vercel root 404 — blocked: waiting for the affected Vercel URL
