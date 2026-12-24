# India trip planner: notes for Claude

A small family trip planner for **16 Dec 2026 – 11 Jan 2027** (India, then Sri Lanka 4–10 Jan, home to Melbourne 11 Jan). Plain HTML/CSS/JS, **no build step**, hosted on **GitHub Pages** from `main`:

- Live site: https://alohapanic.github.io/Indiatrip/ (repo name is **Indiatrip** with a capital I; the Pages path is case-sensitive)
- View-only link for family: https://alohapanic.github.io/Indiatrip/?view (`?edit` switches a device back)

The owner edits on their phone (installed as a PWA) with a GitHub token, and talks to Claude to add plans and costs. Their phone saves directly to `trip.json` on `main`, so **always `git fetch origin main && git merge --ff-only origin/main` before editing**; their edits land there all the time.

## Files

| File | What it is |
|---|---|
| `index.html` | Shell, PWA meta tags, settings dialog, loading splash. CSS/JS are linked as `styles.css?v=N` / `app.js?v=N` |
| `app.js` | The whole app (one IIFE): routing, rendering, saving, expenses, letterbox, place search, weather |
| `styles.css` | Palette, layout and all animations |
| `trip.json` | The data (plans, places, notes, encrypted expenses) |
| `sw.js` | Service worker: network-first cache of the site and `trip.json` for offline use |
| `manifest.webmanifest`, `icons/` | PWA manifest and app icon (option B: orchid arch, seafoam flower, apricot sun on mint) |
| `tools/post-costs.js` | Posts encrypted costs into the expenses letterbox (see below) |
| `tests/smoke.js` | Playwright smoke test of the main flows (see Testing) |

## Publishing (how every change goes live)

1. Work on branch `claude/<topic>`; commit with a clear message.
2. `git fetch origin main && git merge --no-edit origin/main` (the phone may have pushed edits).
3. Push the branch, then push it to `main`: `git push origin <branch> && git push origin <branch>:main`. The owner approved pushing to `main`, and Pages deploys from it in about a minute.
4. **When `styles.css` or `app.js` changes, bump `?v=N` in `index.html`** for both files (currently `v=36`), or phones keep the cached copy.
5. Deploy status: `gh api "repos/alohapanic/indiatrip/actions/runs?per_page=1"`. The sandbox can't open github.io, so check via the API.

## Data model (`trip.json`)

```jsonc
{
  "trip": { "title": "India trip", "start": "2026-12-16", "end": "2027-01-11", "timezone": "Asia/Kolkata" },
  "days": {
    "2026-12-19": {
      "place": "Edakochi",                     // city/area for the day (calendar code "EDA", colour, weather)
      "placeGeo": { "lat": 9.91, "lon": 76.28, "label": "…" },  // exact pin from place search (optional)
      "placeUrl": "https://goo.gl/maps/…",     // Google Maps link for the place (optional, Navigate when no stay)
      "stay": "Varmayil", "stayGeo": {…}, "stayUrl": "https://maps.app.goo.gl/…",   // where they sleep
      "morning":   [ { "id": "vk19a", "text": "…", "time": "10:00", "where": "Alappuzha", "geo": {…}, "star": true } ],
      "afternoon": [ … ], "evening": [ … ],
      "notes": [ { "id": "…", "text": "Free cancellation ends today" } ]   // info only, never counted as plans
    }
  },
  "vault":    { "v": 1, "salt", "iv", "ct" },  // expenses, AES-GCM encrypted (see below); never write plaintext costs
  "inboxKey": { "kty": "EC", "crv": "P-256", "x", "y" },  // public key of the expenses letterbox
  "inbox":    [ … ]                              // posted, still-encrypted costs; emptied by the owner's phone
}
```

Item extras:
- `time` is optional. If missing, the first `hh:mm` in the text is used.
- `tz` (e.g. `Australia/Melbourne`) marks times not in India time. "Now" and countdowns use the **device** clock and zone, and convert item times.
- `flight` gives the boarding-pass card structured data: `{ no, airline, pnr, bags, from, fromTerm, dep, to, toTerm, arr }`. Keep the item text short, e.g. "Flight UL 609 · Melbourne → Colombo".
- `star: true` marks the day's highlight. There's one per day; it heads the panel on other days.

## Expenses (private: encrypted)

- Stored only in `vault`: AES-GCM with a key from the family passphrase (PBKDF2-SHA256, 200k iterations). The repo is **public**, so **never put amounts in plaintext** in `trip.json`, commit messages or anywhere else in the repo.
- Decrypted shape: `{ items: { "YYYY-MM-DD|itemId": { amt, cur, cat } }, extras: { "YYYY-MM-DD" | "pre": [ { id, text, amt, cur, cat } ] }, inboxPriv }`. `pre` holds purchases made before the trip.
- Currencies: `INR`, `AUD`, `LKR` only (home/totals currency AUD). Convert USD yourself and say which rate you used; the owner's notes imply about 1 USD = A$1.44.
- Categories: `food`, `transport`, `stay`, `activities`, `shopping`, `gifts`, `sweets`, `health`, `other`.
- Claude does not know the passphrase and must not ask for it. **To add costs, use the letterbox:**
  ```sh
  # costs.json: [{ "k": "2026-12-16|fl16b", "amt": 3853.85, "cur": "AUD", "cat": "transport" },
  #              { "day": "2027-01-05", "text": "Dinner", "amt": 4500, "cur": "LKR", "cat": "food" },
  #              { "day": "pre", "text": "Gift at Toymate", "amt": 140, "cur": "AUD", "cat": "gifts" }]
  node tools/post-costs.js trip.json costs.json   # adds an encrypted letter to trip.json "inbox"
  ```
  Then commit and push. The owner's unlocked phone opens the letter on its next load, merges the costs and empties `inbox`. Before the phone has opened it, a letter can be withdrawn by deleting its entry from `inbox`. Keep `costs.json` outside the repo (e.g. in the scratchpad).
- Costs already posted and opened: flights A$8,350 (split by flying time over UL 609/167/168/604); pre-trip gift A$140 and sweets A$100; Sri Lanka hotels A$1,627.58 (per night) and van LKR 276,000 (LKR 46,000 a day, 4–9 Jan). SIM and luggage estimates were withdrawn at the owner's request.

## UI as built (owner-approved decisions)

- **Palette:** Moon Mint `#EFF6F4` (page), Seafoam Mist `#B8D8D0` (cards/bands), Apricot `#E9A178` (main buttons, sun, Now tag), Orchid `#8E3B76` (arch, links), Plum Ink `#3B1F3A` (text, dark bands). Fonts: Bebas Neue for headings, Manrope for body. Frosted-glass cards, drifting colour blobs.
- **Overview:** plum hero band (title, countdown, progress, "Open today", Spend link), a Sunday-first heatmap calendar (3 bars a day for morning/afternoon/evening, city code and colour), a whole-trip strip, and the save badge in the footer.
- **Day page (top to bottom):**
  - header (option 2): grid button on the left, a ‹ | › pill on the right, a large left-aligned date, then "Day N of 27 · place" with the spend chip
  - plum **Up next** panel: countdown to the next timed item, else the current slot; a boarding pass for flights; "Then" and "Later" lines; a ★ highlight line
  - weather tile (Open-Meteo) and route tile (Google Maps directions)
  - info notes
  - **timeline card** (option 3): plans in each slot are shown in time order (a plan without a time stays after the one it followed; the stored order isn't changed), coloured rail and slot nodes, dots per plan, empty slot = one "free +" line, then the **Tonight** line (stay or place, Navigate, + Add stay) and one "+ Add a plan" button with a slot picker (the plan edit form has the same Morning / Afternoon / Evening picker, so a plan can be moved between slots)
  - other spends (tap a row to edit it in the same quick-add sheet, filled in, with "Save … on <day>"; picking another day moves it; × deletes), add expense or note, and the Tomorrow strip
- **Spend page:** a Whole trip / India / Sri Lanka switch (country from each day's place via `curFor`; Melbourne days only count in Whole trip). Whole trip is in A$; a country shows its own currency (₹ or Rs) in the hero, categories and chart. **By day** is a sideways-scrolling line (46 px a day, fixed amount axis, opens on today) (each day only; the owner dropped the running total). Flight items (`flight` set, or text starting "Flight") are kept out of the line and marked with a plane. Under the chart, one card with two tabs: the picked day (total, category split, its spends, Open day) and "<Country> so far" (categories without flights, a separate Flights row, biggest spends). Picking a day switches to the day tab. A floating apricot **+** (bottom right) opens a quick-add sheet: a row of day chips at the top (Before + every trip day, defaults to the day picked in the chart, else today), a big amount, ₹/A$/Rs (follows the day), optional name, category chips (guessed from the name), and an "Add ₹… to <day>" button so the day is always visible. It saves as an other spend on that day. The same sheet (no floating +) opens from the day page's "Add an expense" button and its empty "+ Spend" chip, with that day picked, and from "Add a pre-trip purchase" (day = Before). There is no other add-spend form, and editing a spend (day page or pre-trip) opens the same sheet filled in, so a spend can be moved to another day.
- **Which country a spend counts in** (`spendCountry`): ₹ → India, Rs → Sri Lanka, flights → their own Flights bucket, shown **only in Whole trip** (no plane marks, totals or "Also this day" rows in India or Sri Lanka), A$ → the day's country, except on days at home or flying to/from Melbourne (16 Dec, 11 Jan), where A$ counts as Australia (airports). So travel days show up in both countries' charts with their own part; the rest of that day is listed under "Also this day". Whole trip's "Trip so far" tab starts with a "Where it went" split.
- **Highlight:** tap a plan's dot or long-press the plan; a star flies into the panel. There's no checkbox in the forms (the owner prefers minimal).
- **Deletes are two-tap** (red "Delete?", resets after 3 s).
- **Save state:** the badge says "Saved". On failure, a small red "Not saved" pill pulses in a heartbeat rhythm at the bottom and retries automatically (every 20 s and when back online). No "tap to retry" text; the owner wants it minimal.
- **Place search** uses Photon (OpenStreetMap, no key), with Open-Meteo geocoding as a fallback. Links open Google Maps at the coordinates. Google's own Places API was avoided because it needs a key with billing.
- **Animations:** view-transition morph from a calendar cell to the day title, slides between days (buttons or swipe), staggered entrance, count-up, bar fills, star flight, pop/fold on add/delete. All are disabled under `prefers-reduced-motion`.
- **The owner likes:** seeing **design options first** (they use the `/design` canvas), minimal UI, premium feel, short labels. When asked to "design", make 3 options plus the current version on a canvas before building.

## Testing

The sandbox can't reach github.io, open-meteo, photon or Google Fonts, so tests mock them.

```sh
python3 -m http.server 8123 &            # from the repo root
node tests/smoke.js                       # needs Playwright (preinstalled in Claude cloud sessions)
```

`tests/smoke.js` checks: overview, the day timeline, starring (tap and long-press), adding a plan with the slot picker, the two-tap delete, expenses setup and a cost (no plaintext saved), the letterbox round trip, the GitHub save with a 409 retry, the "Not saved" alert, and view-only mode. Run it before pushing app changes.

`tests/spend-qa.js` seeds known costs (every currency, travel days, flights, pre-trip) through the letterbox and checks every Spend figure (totals, counts, averages, each day, categories, Where it went, biggest spends, flights only in Whole trip) against values it computes independently. Run it after any change to expenses or the Spend page.

## Open items / ideas not done yet

- 16–24 Dec place is "Edakochi" (owner-set). The owner hasn't said whether those days should be Palluruthy instead.
- Possible extras the owner may ask for: whale watching (≈ A$474 for 6, 8 Jan), the 10 Jan airport transfers, a booking time for the 19 Dec Kumarakom lunch, the parents' flight cost.
- Weather forecasts only exist up to about 16 days ahead; further days show "Forecast from …".
