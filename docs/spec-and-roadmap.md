# Christmas card game: spec and roadmap

Owner: planning and roadmap thread. Status source of truth: GitHub issues in https://github.com/serneelsflorian/christmas-game (milestone `v1 christmas`).

Card URL (frozen once printed): `https://christmas-card.scaffoldes.be/play/#<token>`, or `https://steven-card.scaffoldes.be/play/#<token>` for a recipient with the steven-card host (F19, #56; a token works on both). Admin (tailnet only): https://christmas-card-admin.scaffoldes.be/admin. Preview: https://serneelsflorian.github.io/christmas-game/.

## Goal

Each recipient scans a QR code on a printed christmas card, plays a short original tidy-up level (1 to 3 minutes) on their phone, and sees their personal present at the end. Live and stable by Thu 24 Dec.

## Fixed decisions

- Static web app: Vite + TypeScript, HTML/CSS + Pointer Events, no game engine.
- Hosting: Florian's Scaffoldes platform (Coolify, Cloudflare tunnel), defined by `scaffoldes.app.yaml` + `docker-compose.platform.yml`. The platform builds every commit on `main`. Only `/play` is public; admin is tailnet-only. Secrets and recipient data live on the server (`/srv/fast/christmas-game/{secrets,state}`), never in git.
- Small Node server: serves the game and the password-protected admin (add/remove recipients, QR codes, printed cards).
- One link per recipient: `/play/#<128-bit token>`, token generated once and never changed. Never remove a recipient whose card is printed.
- Mobile-first, portrait. One art source for everything: pre-rendered 3D art made with Blender scripts (approved by Florian 23 Dec). It replaces the flat SVG style of F3; do not go back to flat SVG for scenes.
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
| Thu 24 Dec | No feature work planned. F8 and F9 were cancelled by Florian. | none |

Actual: F5, F6 and F7 were live on Mon 21 Dec. See Status below for what is left.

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

## Visual upgrade (approved 23 Dec)

The flat SVG scenes are replaced one by one by pre-rendered 3D scenes. Item positions, game rules, tokens, card URLs, scene ids and recipients do not change (the office is the only scene whose layout may change).

| Step | Issue | Work | Gate | State |
|---|---|---|---|---|
| V1 | #72 | Style guide, `scene-art` skill, image support | Existing scenes unchanged | Done |
| V2 | #67 | Living room pilot, behind a preview switch | Florian approves it on his phone; no other scene ships before that | Live |
| V3 | #66 | Office redesign (includes the feedback on #57) | Florian checks recognisability | Live |
| V4 | #64 | Snowy porch | Tester pass | Live |
| V5 | #73 | Kitchen | Tester pass | Live |
| V6 | #69 | Kids' bedroom | Tester pass | Live |
| V7 | #68 | Attic | Tester pass | Live |
| V8 | #74 | UI: start card, HUD, coach, reveal, jigsaw | Tester pass | Live |

After V2, scenes used by real recipients go first. A new scene replaces the old one only after the tester passes it.

## Status (updated 2026-12-23 22:10 Brussels)

- F0 to F7 and F10: done and live. F8 (polish) and F9 (full link run) were cancelled by Florian, not done.
- F11 scene picker, F12 harder puzzles, F13 scenes 2 to 5, F14 photo jigsaw, F15 music: live.
- F16 to F18 (drag twitch, music on silent, guide and tips): live, confirmed on Florian's iPhone.
- F19 christmas-card and steven-card hosts, F21 music on by default: live.
- F20 office scene: live, redesigned in V3.
- F22 title, small line and intro per recipient (#83): live.
- F23 foldable print card as a PDF from the admin (#85): live, waits for Florian's paper test (print at 100 %, fold, scan).
- F26 christmas race (#101): built, in Santa's workshop, and on for every card that takes part. `RACE_LIVE` in `src/race/config.ts` switches it off (`docs/design/race.md`).
- F28 cards without a present, only with christmas wishes (#109): built. A checkbox per recipient; all texts that differ are in `src/wishes.ts`. One standard message on every printed card.
- V1 to V8: done and live. Florian approved V2, V3 and V8 on his iPhone.
- Open: only the paper test of F23. Florian adds real recipients and prints their cards himself.
