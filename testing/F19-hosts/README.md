# F19 test report: christmas-card and steven-card hosts (issue #56, PR 60)

**Verdict: PASS** for the local test. The merge waits on the platform change, and production still needs a live check after the deploy (see caveats).

- **Build:** PR 60 at head `49adb72`, built with `VITE_BASE=/play/`. Unit tests: 246 of 246 pass.
- **How:** one server with the production name layout ([`srv19.sh`](srv19.sh)). Public names: christmas-card (PUBLIC_HOST), plus steven-card and nestchristmas (PUBLIC_ALIASES). CARD_HOSTS adds `steven-card`, and REDIRECT_HOSTS is empty (cut-over step 1). Chromium maps the names to the local server with `--host-resolver-rules=MAP *.scaffoldes.be 127.0.0.1`. Raw HTTP checks go over plain sockets, so the Host headers are exactly what we send.
- **Local differences from production:** the server uses http on port 5174, so the links read `http://<name>:5174/play/`. The admin is used through `localhost:5174`, because an http admin name is no POST origin. `nestchristmas.scaffoldes.be:5174` had to be added to ALLOWED_HOSTS. The server adds aliases to that list without a port, which is right in production, where no port is used.
- **Scripts:** [`f19http.cjs`](f19http.cjs), [`f19admin.cjs`](f19admin.cjs), [`f19redir.cjs`](f19redir.cjs), and the F18 suite (`testing/F18-guide-tips/f18test.cjs`) with `BASE` pointed at each host.

## Same game on every name (step 1: nestchristmas still serves)

| # | Check | Result |
|---|---|---|
| G1 | `/play/` gives 200 and the same HTML on christmas-card, steven-card and nestchristmas. There is no 301. | PASS |
| G2 | The game script loads on all three names. | PASS |
| G3 | One token returns the same level from `/play/api/level` on all three names (Anna, living room). | PASS |
| G4 | The jigsaw photo API returns the same bytes on all three names (158 257 B JPEG). | PASS |
| G5 | An unknown token is `found: false` everywhere. | PASS |

## Admin card host

| # | Check | Result |
|---|---|---|
| A1 | Old recipients have no `cardHost` stored: all 21 link to christmas-card. The add form offers both hosts, with christmas-card (default) checked. | PASS |
| A2 | An old recipient's edit page has christmas-card checked, and its QR decodes to the christmas-card link. | PASS |
| A3 | Pick steven-card and save. The token is the same, `cardHost: steven-card` is stored, and the index link, the index QR, the PNG and SVG downloads and the QR file on disk all decode to `steven-card…/play/#<token>`. | PASS |
| A4 | The other 20 recipients are untouched. | PASS |
| A5 | The printable sheet decodes 21 of 21 QRs: 1 steven-card and 20 christmas-card. The header names both sites. | PASS |
| A6 | The print cards page carries the steven-card QR for Carl and no christmas-card QR for him. The card prints no host text. | PASS |
| A7 | The new steven-card link opens Carl's level on steven-card. | PASS |
| A8 | Carl's old christmas-card link still opens the same level, so a token works on both names. | PASS |
| A9 | Switching back to christmas-card gives a byte-identical original QR SVG. | PASS |
| A10 | Adding a recipient with steven-card picked stores the host and shows a steven-card link and QR. | PASS |
| A11 | A tampered `cardHost=nestchristmas` gets a 400 "Unknown card host." and nothing changes. | PASS |
| A12 | No page errors. | PASS |

## Locks

| # | Check | Result |
|---|---|---|
| L1 | On each public name, everything outside `/play` gives an empty 404. Covered: upper case, trailing dot, with and without port; `/`, `/admin*`, `/admin/qr/…`, `/healthz`, `/favicon.ico`, `/playground`, `/%61dmin`, `/PLAY/`, `//admin` and dot segments. 180 requests, 0 leaks. | PASS |
| L2 | A private Host with `X-Forwarded-Host` naming a public name is locked too (9 of 9 give 404). | PASS |
| L3 | `localhost` and `christmas-card-admin` still serve the admin login. | PASS |
| L4 | An unconfigured host gets 421. | PASS |
| P1 | Save, add and login POSTs with an `https://` or `http://` Origin of any public name get 403. The same POSTs sent with a public Host get an empty 404. `recipients.json` is unchanged. | PASS |
| P2 | Control: the same save from the private origin works (303). | PASS |
| D1 | Two Host headers get a bare 400 with `Connection: close`. Tested: same or different values, any order, `/admin`, `/play/` and `/healthz`, and a login POST, which also sets no cookie. | PASS |
| D2 | Control: one Host header is served. | PASS |

## Cut-over step 2 (REDIRECT_HOSTS=nestchristmas), checked ahead

| # | Check | Result |
|---|---|---|
| R1 | nestchristmas `/play/?from=card&x=%20y` gives a 301 to christmas-card with the path and query kept, and `Cache-Control: no-cache`. | PASS |
| R2 | `/play` and deeper paths redirect too. | PASS |
| R3 | Outside `/play`, nestchristmas still gives an empty 404, not a redirect. | PASS |
| R4 | christmas-card and steven-card still serve the game. | PASS |
| R5 | No open redirect: the target stays fixed when the request carries a forged `X-Forwarded-Host`. | PASS |
| R6 | In a browser, the old nestchristmas link lands on christmas-card with the `#token` kept and opens Anna's level ([screenshot](screenshots/R6-nestchristmas-redirected-anna.png)). | PASS |

## Play-through, jigsaw and regression on both hosts

The F18 suite ran the jigsaw and all 5 rooms in both modes on each host: 21 of 22 pass on christmas-card and 21 of 22 on steven-card ([results](play/)). Each H row plays to "All tidy!", opens the present, toggles the music and leaves the token unchanged. The only miss on each host is the known 2 px G2 jigsaw coach overlap from F18.

## Caveats

- **Production:** test the real names (https, Cloudflare, the platform proxy and its `public_aliases`) after the platform change and the deploy. Then run the step 2 one-line change only once christmas-card is verified live.
- **Printed cards:** the printed test card points to nestchristmas. It keeps working in step 1 and is redirected in step 2.
