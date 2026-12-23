# Christmas card game: spec and roadmap

Owner: planning and roadmap thread. Status source of truth: GitHub issues in https://github.com/serneelsflorian/christmas-game (milestone `v1 christmas`).

Card URL (frozen once printed): `https://christmas-card.scaffoldes.be/play/#<token>`, or `https://steven-card.scaffoldes.be/play/#<token>` for a recipient with the steven-card host (F19, #56; a token works on both). The old `https://nestchristmas.scaffoldes.be/play/#<token>` (the printed test card) redirects to christmas-card. Admin (tailnet only): https://christmas-card-admin.scaffoldes.be/admin. Preview: https://serneelsflorian.github.io/christmas-game/.

## Goal

Each recipient scans a QR code on a printed christmas card, plays a short original tidy-up level (1 to 3 minutes) on their phone, and sees their personal present at the end. Live and stable by Thu 24 Dec.

## Fixed decisions

- Static web app: Vite + TypeScript, HTML/CSS + Pointer Events, no game engine.
- Hosting: Florian's Scaffoldes platform (Coolify, Cloudflare tunnel), defined by `scaffoldes.app.yaml` + `docker-compose.platform.yml`. The platform builds every commit on `main`. Only `/play` is public; admin is tailnet-only. Secrets and recipient data live on the server (`/srv/fast/christmas-game/{secrets,state}`), never in git.
- Small Node server: serves the game and the password-protected admin (add/remove recipients, QR codes, print cards).
- One link per recipient: `/play/#<128-bit token>`, token generated once and never changed. Never remove a recipient whose card is printed.
- Mobile-first, portrait. One art source for everything (decided by the design thread in F3).
- No reuse of Tidy Room code, art, audio, levels, name or look. Genre only.

## Features (one GitHub issue each)

| ID | Feature | Flow | Done when |
|---|---|---|---|
| F0 | Repo, CI deploy, placeholder page | build, test | Placeholder page loads over HTTPS on a phone |
| F1 | Admin page: recipients, tokens, QR codes | build, test | Every recipient has a stable token, a QR code, and the code opens the site |
| F2 | Card print layout with QR code | design, build, test | A test print scans on iPhone and Android |
| F3 | Style guide and art source (palette, items, room) | design | Florian signs off once |
| F4 | Room scene and drag-and-snap mechanic | design, build, test | Items snap on correct drop, glide back on wrong drop, on a real phone |
| F5 | Progress counter, room brightening, win detection | design, build, test | Completing all items triggers the ending |
| F6 | Per-recipient level loading + present fields + demo fallback | build, test | Each link loads the right name and level; invalid link shows demo |
| F7 | Present reveal screen (text and/or photo) | design, build, test | Final gift tap shows the right present |
| F8 | Polish: animations, touch-action, iPhone checks | design, build, test | No scroll or zoom while dragging on iPhone |
| F9 | Full run of every link + final deploy | test | Every recipient link played once to the reveal |
| F10 | Production on the Scaffoldes platform | build, test | Live at the card URL, tokens survive redeploys |

## Roadmap

| When | Work | Gate |
|---|---|---|
| Mon 21 Dec | F0, F1, F3, F4, F10, F2 build | Repo approved by Florian |
| Tue 22 Dec | Real print scan, iPhone check, print run. F6. | QR sheet checked by Florian before print |
| Wed 23 Dec | F5, F6, F7. | Presents entered by Florian in the admin |
| Thu 24 Dec, morning | F8, F9, final deploy. | none |

Actual: F5, F6 and F7 were live on Mon 21 Dec. Remaining work is Florian's real recipients and print run, the Safari pass and F9.

Cut order if late: F8 animations, art detail, per-recipient item sets. F1, F6 and F7 are never cut.

## Feature flow

1. Planning sends the feature brief to the design thread (skipped for build-only features).
2. Design returns spec + assets; planning moves the issue to `status:build` and sends it to the builder thread.
3. Builder publishes on a feature branch (PRs use "Refs #N", never "Closes"), reports back; planning moves it to `status:test` and sends it to the tester thread.
4. Tester passes: planning merges and closes the issue. Tester fails: back to builder with findings.

Labels: `status:todo`, `status:design`, `status:build`, `status:test`, `status:blocked`, plus `needs:florian`.

## Florian's intervention points

1. Approve repo creation. Done.
2. Recipient names and presents, entered in the admin. Open (only the test recipient exists).
3. One sign-off on the look (F3). Done.
4. Real print scan and iPhone check before the print run. Done with the test card.

## Status (updated 2026-12-21 18:30 Brussels)

| ID | Issue | Status |
|---|---|---|
| F0 | #11 | Done |
| F1 | #4 | Done |
| F2 | #1 | Built and tested; paper scan proven with the test card. Open: Florian adds real recipients and prints their cards |
| F3 | #2 | Done (approved by Florian) |
| F4 | #8 | Done; real iPhone play passed |
| F5 | #12 | Done (live) |
| F6 | #13 | Done (live) |
| F7 | #6 | Done (live, incl. design fixes PR 25) |
| F8 | #10 | Open: real Safari pass of the new reveal on Florian's first real card |
| F9 | #9 | Todo (Thu 24) |
| F10 | #15 | Live; tokens survive rebuilds. Open: first nightly backup check Tue 22 |
