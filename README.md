# India trip · 16 Dec 2026 – 11 Jan 2027

A small one-page trip planner. It is plain HTML, CSS and JavaScript with no build step, made to be hosted on GitHub Pages.

- **Overview: heatmap.** A Sunday-first week grid. Each day has 3 bars (morning, afternoon, evening) that get darker as you add plans. The coloured line and code (e.g. `KOC`) show the city. Today is outlined in orange.
- **Day: timeline.** Tap a day to open it. An *Up next* panel counts down to the next plan (with a boarding pass on flight days), then weather and route tiles, and the day as one timeline (Morning / Afternoon / Evening) ending in *Tonight*. Tap a plan's dot or hold it to make it the day's ★ highlight.

Developer notes for continuing the work are in [`CLAUDE.md`](CLAUDE.md); run `node tests/smoke.js` against a local server before pushing.
- **Location details.** Each day has a **place** (city) and where you are **staying**. Each item can have an optional **where**. They all open in Google Maps. When you set a place, tick *"Use the same place for the following empty days"* to fill it forward.

## Data

Everything is in [`trip.json`](trip.json):

```json
{
  "trip": { "title": "India trip", "start": "2026-12-16", "end": "2027-01-11", "timezone": "Asia/Kolkata" },
  "days": {
    "2026-12-24": {
      "place": "Kochi",
      "stay": "Brunton Boatyard",
      "morning":   [{ "id": "a1", "text": "Backwaters boat", "where": "Alleppey" }],
      "afternoon": [{ "id": "a2", "text": "Lunch with family" }],
      "evening":   ["Plain strings work too"]
    }
  }
}
```

You can edit this file directly on github.com (pencil icon) or from the page.

## Editing from the page

- **Without a token:** edits are saved in this browser only. Use *Download JSON* in settings to back them up.
- **With a token:** every edit is committed to `trip.json`, so everyone sees the same plan. Each change is re-applied to the latest copy before saving, so two people editing at once don't overwrite each other.

To connect a device:

1. On GitHub, go to **Settings → Developer settings → Fine-grained tokens → Generate new token**.
2. Under **Repository access**, choose **Only select repositories** → `Indiatrip`.
3. Under **Permissions → Contents**, choose **Read and write**.
4. On the trip page, tap the status button (top right) and paste the token. Owner, repository and branch are filled in for you on GitHub Pages.

The token stays in that browser's local storage only. Don't share it, and give only trusted people their own tokens.

Viewers without a token see the published `trip.json`. It may take a minute or so for GitHub Pages to show new edits.

## Hosting on GitHub Pages

Repository **Settings → Pages → Build and deployment → Deploy from a branch**, then choose `main` / `(root)`.
The site will be at `https://alohapanic.github.io/Indiatrip/`.

## Run locally

```sh
python3 -m http.server 8000   # then open http://localhost:8000
```

## Expenses (private)

Costs can be added to any item, or as an expense of their own on a day, in **INR, AUD or LKR**, each with a category. Every day shows a spend chip under its date, and the **Spend** page (from the overview) shows the trip total in AUD, totals by category and by day, and the biggest spends.

Expenses are **encrypted** with a family passphrase (AES-GCM, key derived with PBKDF2) and stored in `trip.json` under `vault`. Without the passphrase nobody can read amounts, even though the repository is public. The passphrase is remembered per device; it can't be recovered if lost. Exchange rates come from open.er-api.com (free, no key) and are cached for 12 hours.

### Letterbox (adding costs without the passphrase)

When a device unlocks expenses it publishes a public key (`inboxKey`) and keeps the private half inside the encrypted vault. Anyone with repo access can then post encrypted costs with `node tools/post-costs.js trip.json costs.json`; they land in `inbox`, unreadable to everyone. The next unlocked device opens them, adds them to the expenses and empties the inbox. Posting is one-way: it can't read existing expenses.

## Install as an app

The site is a Progressive Web App: icon files live in `icons/` (master `icon.svg`, PNGs for iPhone and Android, a maskable version), `manifest.webmanifest` names it "India trip", and `sw.js` keeps a copy for offline use (network first, so updates show straight away).

- **iPhone (Safari):** Share → **Add to Home Screen**.
- **Android (Chrome):** menu ⋮ → **Install app** (or **Add to Home screen**).

## Sharing view-only

Send family **https://alohapanic.github.io/Indiatrip/?view**. It shows the plan with all editing, stars and expenses hidden, always loads the latest `trip.json`, and is remembered on that device (an installed app stays view-only). `?edit` switches a device back.
