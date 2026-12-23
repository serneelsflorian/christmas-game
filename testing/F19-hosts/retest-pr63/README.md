# F19 retest: nestchristmas removed (PR 63, Refs #56)

**Verdict: PASS.** nestchristmas is no longer served: every request naming it gets 421, and nothing redirects. christmas-card and steven-card serve only /play, and the F19 locks still hold. The admin offers only those two hosts. Existing recipients still resolve, and all 12 rooms play through on both hosts.

- **Build:** PR 63 at head `3109cb5` on main `13690d5`, built with `VITE_BASE=/play/`. Unit tests: 253 of 253 pass.
- **How:** the server ran with the PR's layout ([`srv63.sh`](srv63.sh)): PUBLIC_HOST christmas-card, PUBLIC_ALIASES steven-card, CARD_HOSTS steven-card, and no REDIRECT_HOSTS. Same method as the [F19 report](../README.md): Chromium maps `*.scaffoldes.be` to the local server, and raw HTTP goes over plain sockets.

| # | Check | Result |
|---|---|---|
| N1 | `nestchristmas.scaffoldes.be` and `nestchristmas-admin.scaffoldes.be` get **421**, never a redirect. Covered: any case, trailing dot, with or without port; `/play/`, `/play`, `/play/?x=1`, `/admin`, `/`, and POSTs to `/play/api/level` and `/admin/login`. 28 requests ([`f63nest.cjs`](f63nest.cjs)). | PASS |
| note | `/healthz` answers "ok" on any Host name, nestchristmas included. This is unchanged from main: the health probe is answered before the host check. Nothing else leaks. | info |
| G1–G5 | christmas-card and steven-card serve the same game, level and jigsaw bytes for one token, and an unknown token is unknown. | PASS |
| L1–L4 | Both public names give an empty 404 outside /play (120 requests: case, dot, port, encoded paths). X-Forwarded-Host is locked. The admin works on the private names. An unknown host gets 421. | PASS |
| P1–P2 | Admin save, add and login with a public Origin get 403. On a public Host they get an empty 404. Nothing is stored. The private origin works. | PASS |
| D1–D2 | Two Host headers get a bare 400. One Host header is served. | PASS |
| A1–A12 | The card-host radio offers only **christmas-card (default)** and **steven-card** ([shot](screenshots/A1-add-form-card-host.png)). All 21 existing recipients still link and resolve on christmas-card. Switching to steven-card moves the link, QR, sheet and card, and the token stays the same. Switching back restores the identical QR. `cardHost=nestchristmas` gets 400. | PASS |
| H | All 6 rooms × 2 modes play to all tidy and the present with the token kept: christmas-card **12 of 12** and steven-card **12 of 12**. | PASS |

Results: [`pr63-nestchristmas-results.json`](pr63-nestchristmas-results.json), [`f19-http-results.json`](f19-http-results.json), [`f19-admin-results.json`](f19-admin-results.json), [`play-christmas-card-results.json`](play-christmas-card-results.json) and [`play-steven-card-results.json`](play-steven-card-results.json).

**Caveats**

- **Printed test card:** the printed "Persistence test" card points to nestchristmas, so it stops working. That is Florian's choice of no redirect.
- **Production:** check the live names once more after the deploy.
