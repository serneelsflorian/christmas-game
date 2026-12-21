# Christmas card game: spec and roadmap

Owner: planning and roadmap thread. Status source of truth: GitHub issues in https://github.com/serneelsflorian/christmas-game (milestone `v1 christmas`). Site: https://serneelsflorian.github.io/christmas-game/ (frozen once QR codes are printed: never rename the repo).

## Goal

Each recipient scans a QR code on a printed christmas card, plays a short original tidy-up level (1 to 3 minutes) on their phone, and sees their personal present at the end. Live and stable by Thu 24 Dec.

## Fixed decisions

- Static web app: Vite + TypeScript, HTML/CSS + Pointer Events, no game engine.
- Hosting: GitHub Pages on a public repo, deployed by GitHub Actions on every push to `main`.
- One link per recipient: `https://<site>/#<128-bit token>`. Presents AES-GCM encrypted in published files. Recipient file stays off git.
- Mobile-first, portrait. One art source for everything (decided by the design thread in F3).
- No reuse of Tidy Room code, art, audio, levels, name or look. Genre only.

## Features (one GitHub issue each)

| ID | Feature | Flow | Done when |
|---|---|---|---|
| F0 | Repo, CI deploy, placeholder page | build, test | Placeholder page loads over HTTPS on a phone |
| F1 | Token + QR generator script and printable QR sheet | build, test | Every recipient has a stable token, a QR code, and the code opens the site |
| F2 | Card print layout with QR code | design, build, test | A test print scans on iPhone and Android |
| F3 | Style guide and art source (palette, items, room) | design | Florian signs off once |
| F4 | Room scene and drag-and-snap mechanic | design, build, test | Items snap on correct drop, glide back on wrong drop, on a real phone |
| F5 | Progress counter, room brightening, win detection | design, build, test | Completing all items triggers the ending |
| F6 | Level config + encrypted per-recipient loading + demo fallback | build, test | Each link loads the right name and level; invalid link shows demo |
| F7 | Present reveal screen (text and/or photo) | design, build, test | Final gift tap shows the decrypted present |
| F8 | Polish: animations, touch-action, iPhone checks | design, build, test | No scroll or zoom while dragging on iPhone |
| F9 | Full run of every link + final deploy | test | Every recipient link played once to the reveal |

## Roadmap

| When | Work | Gate |
|---|---|---|
| Mon 21 Dec | F0 build. F3 design starts. F1 build once names arrive. | Repo approved by Florian |
| Tue 22 Dec | F2 design + build, print. F4 design + build + test. | QR sheet checked by Florian before print |
| Wed 23 Dec | F5, F6, F7. | Presents received from Florian |
| Thu 24 Dec, morning | F8, F9, final deploy. | none |

Cut order if late: F8 animations, art detail, per-recipient item sets. F1, F6 and F7 are never cut.

## Feature flow

1. Planning sends the feature brief to the design thread (skipped for build-only features).
2. Design returns spec + assets; planning moves the issue to `status:build` and sends it to the builder thread.
3. Builder publishes, reports back; planning moves it to `status:test` and sends it to the tester thread.
4. Tester passes: issue closed. Tester fails: back to builder with findings.

Labels: `status:design`, `status:build`, `status:test`, `status:blocked`, plus `needs:florian`.

## Florian's intervention points

1. Approve repo creation (public, for free GitHub Pages).
2. Recipient names (by 22 Dec morning) and presents (by 23 Dec).
3. One sign-off on the look (F3).
4. Check the QR sheet before printing.
