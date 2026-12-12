# India trip · 16 Dec 2026 – 11 Jan 2027

A small one-page trip planner. It is plain HTML, CSS and JavaScript with no build step, made to be hosted on GitHub Pages.

- **Overview: heatmap.** A Sunday-first week grid. Each day has 3 bars (morning, afternoon, evening) that get darker as you add plans. The coloured line and code (e.g. `KOC`) show the city. Today is outlined in orange.
- **Day: sun dial.** Tap a day to open it. The sun (or moon) follows the time in India. The page colours change through the day, and the slots are tagged *Now / Next / Done*.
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
2. Under **Repository access**, choose **Only select repositories** → `indiatrip`.
3. Under **Permissions → Contents**, choose **Read and write**.
4. On the trip page, tap the status button (top right) and paste the token. Owner, repository and branch are filled in for you on GitHub Pages.

The token stays in that browser's local storage only. Don't share it, and give only trusted people their own tokens.

Viewers without a token see the published `trip.json`. It may take a minute or so for GitHub Pages to show new edits.

## Hosting on GitHub Pages

Repository **Settings → Pages → Build and deployment → Deploy from a branch**, then choose `main` / `(root)`.
The site will be at `https://alohapanic.github.io/indiatrip/`.

## Run locally

```sh
python3 -m http.server 8000   # then open http://localhost:8000
```
