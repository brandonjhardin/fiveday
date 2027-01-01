# Five Day Reading Plan

A mobile-first progressive web app (PWA) for the Five Day Bible Reading
Schedule: read through the Bible in a year, five days a week, with daily
commentary and journaling built in.

**Live app:** https://brandonjhardin.github.io/fiveday/

## Features

- **Today view** — the day's passages with per-passage check-off, a progress
  indicator, pace tracking (ahead/behind schedule), and key story milestone
  notes.
- **Smart Bible tool links** — open readings in your preferred Bible app or
  website, individually or as one combined link, in your chosen translation.
  A paper-Bible mode hides the links entirely.
- **Reader's Companion** — Mark Roberts' daily commentary for the Old
  Testament, Psalms, and New Testament readings, plus the weekly application
  notes, with full-text search across the companion material.
- **P.A.T.H. journal** — daily reflection fields (Praise, Admonish, Trust,
  Hope) or a simple quick note, saved per day.
- **Schedule & progress** — browse all 52 weeks, jump to any day or the next
  unread reading, see year progress and consistency, and use the catch-up
  planner after time away.
- **Personalization** — light/dark/auto themes, start date, reminder time
  with a downloadable calendar (.ics) reminder, and backup/restore of your
  progress as a file.

## How it works

The app is intentionally simple and self-contained:

- `index.html` — the entire app (markup, styles, and logic in one file, no
  build step and no external dependencies or CDNs).
- `companion-data.js` — the Reader's Companion commentary data, loaded
  locally.
- `manifest.json` + `sw.js` — PWA manifest and service worker, so the app can
  be installed to a home screen and works offline after the first load.
- Progress, notes, and settings are stored only in your browser's
  `localStorage` on your device — there is no account and no server. Use the
  in-app backup export if you switch devices or clear browser data.

## Running locally

Serve the folder with any static file server, for example:

```sh
python3 -m http.server 8000
```

then open http://localhost:8000/. (Opening `index.html` directly from disk
also works for reading, but the service worker and install prompt require
http(s).)

## Privacy

- **Anonymous usage counts:** The live site uses [GoatCounter](https://www.goatcounter.com/)
  to count visits, installs, and shares. It sets no cookies and never
  receives reading progress, journal entries, or identity.
- **Optional sync:** Signing in (Settings → Account & Sync) syncs
  checkmarks, settings, notes, and P.A.T.H. journal entries across
  devices through Supabase, protected so each account can only access
  its own data. Without sign-in, everything stays on the device.
  Synced data can be deleted anytime from Settings.
