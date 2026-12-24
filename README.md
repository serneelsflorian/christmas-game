# christmas-game

Original christmas tidy-up web game for QR christmas cards.

Spec and roadmap: [docs/spec-and-roadmap.md](docs/spec-and-roadmap.md).

## Develop

Requires Node.js 20.19+ or 22.12+.

```sh
npm ci          # install
npm run dev     # dev server at http://localhost:5173/christmas-game/
npm run build   # type-check + production build into dist/
npm run preview # serve dist/ at http://localhost:4173/christmas-game/
```

Recipient links look like `<card host game URL>#<token>`, in production `https://christmas-card.scaffoldes.be/play/#<token>`
or, for a recipient with the steven-card host, `https://steven-card.scaffoldes.be/play/#<token>` (F19). A token works on both.
Anything token-bearing (recipients, tokens, QR codes, presents, print files) lives in the data folder
(`DATA_DIR`, default `private/`), which is git-ignored and must never be committed.

## Game server and admin

One small Node server (`server/`, plain `node:http`) serves the built game (`dist/`) under `/play/` and a
password-protected admin at `/admin`. In the admin you add and remove recipients (display name shown in the
game, max 40 characters; removing asks for confirmation), download each QR code as SVG or PNG, and open or
download the printable A4 QR sheet (print at 100% scale). `/` redirects to `/admin`.

**Level and present** (`/admin/recipients/<id>`, "Level and present…" in the list) sets, per recipient:
the three texts of the start card (F22): the small line above the title (`cardEyebrow`, max 40 characters), the title
(`cardTitle`, max 60; also the browser tab's title) and the intro text (`greeting`, one paragraph, max 200). Empty = the
standard text, of the scene if it has its own (but no small line above an own title), and `{name}` in any of them becomes the recipient's name (`src/levelConfig.ts` `startCardTexts`). Then the difficulty
(F12, `docs/design/difficulty.md`: normal: 24 things, about 3 minutes: each thing has exactly one spot marked by a
clue in the room, no ghost outlines, 4 things that belong nowhere go in the basket, 5 start partly hidden; easy: the
8 things of before with ghost outlines, the other things already in place. F18 (`docs/design/guide.md`): help comes
when asked, from the bulb on the counter (what is left, a tip, how to play); the bulb glows after 30 s without
progress (easy 20 s); the first play per device and mode starts with a short coach. To see the coach again on a
device that has had it, open the card as `/play/?coach#<token>` (the token and printed QR codes are unchanged); `/play/?look=new#<token>` previews a scene's rendered version, see `design/scenes/README.md`; per scene in the layout's per-item `modes`), the scene (F11: picked with a thumbnail, also when adding a
recipient; only the living room exists so far, and a recipient without a stored scene plays the living room;
adding a scene: `design/scenes/README.md`), the present message (plain text, max 280 characters and 4 line breaks, which
the admin enforces; line breaks are kept), who the present is from ("Signed by": the card ends with
"Liefs, {from}", in the office "Groetjes, {from}"; max 40 characters, empty = "Florian") and an optional photo. Changes show the next time
the link is opened; the token and the QR code never change.

**In the game** (F5, F7): the big present carries a name tag with the recipient's first name. When the last
item is placed the room glows once and the "Tik om te openen" bubble appears; tapping it plays the reveal
(`src/reveal.ts`, spec `docs/design/reveal.md`): the present flies to the middle, the lid pops and the card shows
"Voor {name}", the photo (tap for full screen), the message and the signature. The photo is fetched and decoded
when the level loads, never on the tap; if it is still on its way the present waits ("Bijna klaar…" after 5 s)
and after 10 s an error card offers "Probeer opnieuw". "Naar de kamer" leaves the present open (tap it to see the
card again). "Speel opnieuw" (two taps) and the in-game restart go back to the start card, as on a first visit, with
the level and photo already in memory (no new request).

**Photos:** JPEG, PNG or WebP only, recognised by the file's first bytes (name and type sent by the browser are
ignored; SVG, GIF, HEIC and everything else are refused), at most 8 MB. Uploads are read into memory, at most two
at a time. Before a photo is stored, metadata is removed without re-encoding: JPEG keeps only a bare JFIF header
(no thumbnail), the ICC profile and Adobe segments, plus a fresh EXIF block with just the orientation (so phone
photos stay upright); EXIF, XMP, IPTC, JFXX, comments and anything after the image (motion-photo videos) go.
PNG and WebP keep only an allow-list of image chunks (PNG: `IHDR PLTE IDAT IEND tRNS gAMA cHRM sRGB iCCP pHYs
sBIT bKGD cICP acTL fcTL fdAT`; WebP: `VP8 VP8L VP8X ALPH ANIM ANMF ICCP`), so their text, EXIF and XMP
metadata go, **including any orientation tag**: upload PNG and WebP photos already upright. The file is
`photos/<id>.<ext>` in the data folder (mode 600), streamed from disk when served. Replacing or removing it
deletes the old file.

**Jigsaw photo (F14, optional):** a second photo per recipient, uploaded under "Jigsaw photo" on the same page,
with the same limits and metadata removal; stored as `jigsaw/<id>.<ext>` (its own folder). When there is one,
tapping the finished present shows a jigsaw of it (randomly cut and scattered on every play; about 35 pieces on
normal, 12 on easy); solving it, or "Skip the puzzle", opens the present. Without one, or when it does not load,
the present opens right away as before. Piece counts, layout and snapping are in `src/jigsaw/config.ts`, the
look in the `.jigsaw…` rules of `src/style.css`.

**Game API** (public, under `/play/`, so on the internet name too). The game reads the token from the link's
`#fragment` and sends it only in the body of a same-origin POST, never in a URL, so it never appears in the
tunnel's, the proxy's or the server's access logs, and is never stored in the browser:

| Request | Answer |
|---|---|
| `POST /play/api/level` with `{"token":"..."}` (`Content-Type: application/json`, max 1 KB) | `200 {"found":true,"name","greeting","difficulty","present"?:{"message"?,"hasPhoto"},"from"?,"cardTitle"?,"cardEyebrow"?}` (`from`, `cardTitle` and `cardEyebrow` only when set for that recipient, `{name}` not filled in), or `200 {"found":false}` for an unknown or malformed token |
| `POST /play/api/photo` with `{"token":"..."}` | `200` and the photo (`image/jpeg`, `image/png` or `image/webp`), or `404 {"error":"not_found"}` |
| `POST /play/api/jigsaw` with `{"token":"..."}` | The same for the jigsaw photo (F14). The level answer has `"jigsaw":{"hasPhoto":true}` only when there is one. |
| `POST /play/api/race` with `{"token":"..."}` | The scoreboard of the race (F26): `200 {"rows":[{"name","ms","me"?}]}`, fastest first, only people who take part and have a time; `"me":true` on the own row. `404 {"error":"not_found"}` for an unknown token and for a card that does not take part. |
| `POST /play/api/race/time` with `{"token":"...","ms":112300}` | Stores the time (whole ms, 5 s to 24 h) when it is better: `200 {"best":ms,"rows":[...]}`. `400 {"error":"bad_time"}` for anything else, 404 as above. |

The level answer has `"race":true` or `false`: whether this card takes part. `"noPresent":true` is only there for a card without a present (F28).

Unknown and malformed tokens get exactly the same answer after the same work: the server compares the SHA-256
of the candidate with every recipient's in constant time and always walks the whole list. Every answer is
`Cache-Control: no-store` with no CORS headers; requests with a foreign `Origin` or `Sec-Fetch-Site` are refused
(403), other methods get 405, bodies over 1 KB 413. Each client may make 60 API calls per 10 minutes, and all clients
together 3000 (429 with `Retry-After` after that). The race has limits of its own, so racing never uses up the calls for
opening cards: 120 per card and 600 per client in 10 minutes. A wrong token on a race call counts for the 60 as well, and a
client with 60 wrong tokens in 10 minutes gets 429 everywhere. With `TRUST_PROXY=1` the client is `CF-Connecting-IP` (set by
Cloudflare's tunnel) when it is a valid IP address, else the same address as for the login limit; IPv6 clients
are counted per /64. The game shows the demo level (full room, a demo present and a
short note) when the link has no token, a malformed or unknown one, or when the server does not answer within
5 seconds; on GitHub Pages (`*.github.io`, no server) it goes straight to the demo. Opening another link in the
same tab (only the `#fragment` changes) loads that level.

**Race** (F26, `docs/design/race.md`): the checkbox "Takes part in the race" is on the add form and on "Level and present…". New
recipients take part; recipients from before F26 do too, except those with the steven-card host. "Race" on the admin page lists the
times, with "Remove…" per time and "Clear all times…". Turning the checkbox off hides a time and keeps it.

**No present, only wishes** (F28, #109): the checkbox "No present, only christmas wishes" is in the same two forms, off by default.
With it on, no text of the game says there is a present (`src/wishes.ts` has every text that differs), the big box is "de grote
kerstverrassing" and opens to a christmas wish: the message of the recipient, or a standard one. The printed card gets its own
standard message and line. Texts you typed yourself stay as they are. The list says "no present, only wishes".

**Printed cards** (F23, `docs/design/card.md`): "Download card (PDF)" per recipient (`/admin/recipients/<id>/card.pdf`) and
"Download all cards (PDF)" (`/admin/cards.pdf`, one page each). A page is one A4, printed on one side at 100 % and folded
twice to an A6 card: the picture of the recipient's scene and a title on the front, a message and the QR code inside.
"How to print and fold" (`/admin/folding`) shows the six steps. The PDF is made for each request with `pdf-lib` and is never
stored: it holds private links, so it is `no-store`, behind the login, and does not exist on the public names.

- Texts, per recipient under "Printed card": `printTitle` (max 60), `printMessage` (max 500, 10 line breaks, an empty line starts
  a paragraph), `printClosing` (max 80) and `printInstruction` (max 80, next to the QR code). They are separate from the game's
  texts. Empty = the Dutch default (`server/printTexts.ts`, the same message for every scene); `{name}` works in all of them. "Signed by"
  stands below the closing.
- A long text gets smaller letters, down to 11 pt (titles 14 pt). What still does not fit is cut off with "…", and the admin
  warns about it, as it does for characters the fonts do not have (Fraunces and Alegreya Sans, latin and latin-ext).
- Emoji are drawn as vectors from [`@twemoji/svg`](https://github.com/jdecked/twemoji). Twemoji graphics are by Twitter, Inc and
  other contributors, licensed under [CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Pictures: `design/print/<scene>.jpg` (89 x 98 mm, at least 1052 x 1158 px). A delivered PNG becomes one with
  `node --experimental-strip-types design/tools/gen-print.mjs <scene> <picture.png>`; without a PNG the tool draws the tidy scene.
  A new scene needs a picture here and a message in `server/printTexts.ts`.

### Run locally

Requires Node.js 22.12+.

1. Copy `.env.example` to `.env` (git-ignored) and set `ADMIN_PASSWORD`.
2. `npm run build && npm start` (`npm run admin` is the same as `npm start`).
3. Open <http://127.0.0.1:5174/admin> and log in. The game is at <http://127.0.0.1:5174/play/>.

`npm run build` uses the GitHub Pages base path `/christmas-game/`; the server also serves that prefix, so a
normal build works locally. `VITE_BASE=/play/ npm run build` builds exactly what production serves.
`npm test` checks the platform manifest against the app's internet guard, plus the guard and static path rules,
the printed cards (`server/printCard.test.ts`: texts, fitting, page size, QR code, hostile input, and against a running
server: login, `no-store`, and a 404 on the public names), and the level and present feature (`server/level.test.ts`: photo checks and metadata stripping,
the game API with known, unknown and malformed tokens, rate limit, body limit, the public name, and the admin
edit and upload flow with CSRF), and the card hosts (`server/cardhost.test.ts`: the host configuration, the
per-recipient card host and the game on every public name), and the race (`server/race.test.ts`, `server/limit.test.ts`).

### Environment variables

| Variable | Default | Meaning |
|---|---|---|
| `ADMIN_PASSWORD` | (required) | Password for `/admin`. The server refuses to start without it. On the platform it comes from the secret file `admin_password`. |
| `PUBLIC_BASE_URL` | `http://localhost:PORT/play/` (with a warning) | URL the QR codes of the default card host (christmas-card) point to. Production: `https://christmas-card.scaffoldes.be/play/`. Never change it after printing. |
| `PUBLIC_HOST` | unset | The main public name. Requests on it may only reach `/play` and below; everything else (also `/admin`, `/healthz`) gets an empty 404. |
| `PUBLIC_ALIASES` | unset | Comma list of the other public names (the manifest's `exposure.public_aliases`), with the same lock as `PUBLIC_HOST`. Needs `PUBLIC_HOST`. |
| `CARD_HOSTS` | unset | Comma list of `<card host>=<name>` for the card hosts other than christmas-card, e.g. `steven-card=steven-card.scaffoldes.be`. That card host's links are `PUBLIC_BASE_URL` with this name. The name must be `PUBLIC_HOST` or in `PUBLIC_ALIASES`. A card host that is not listed uses `PUBLIC_BASE_URL` (with a warning). |
| `APP_BASE_URL` | unset | The private name of the whole app, e.g. `https://christmas-card-admin.scaffoldes.be`. |
| `HOST` | `127.0.0.1` (`0.0.0.0` in Docker) | Bind address. |
| `PORT` | `5174` (`3000` in Docker) | Port. |
| `DATA_DIR` | `./private` (`/data` in Docker) | Folder for `recipients.json`, `qr/` and `qr-sheet.html`. Never served as static files. |
| `ALLOWED_HOSTS` | `localhost:PORT,127.0.0.1:PORT` | Comma list of `Host` values the server answers to (others get 421). The hosts of `APP_BASE_URL`, every card link, `PUBLIC_HOST` and `PUBLIC_ALIASES` are always added. Admin forms are never accepted from a public name. |
| `TRUST_PROXY` | off | Set to `1` behind a reverse proxy: honours `X-Forwarded-Proto` / `CF-Visitor` (HTTPS, Secure cookie, HSTS) and the last `X-Forwarded-For` entry, else `CF-Connecting-IP` (per-IP login limits). Only when the server is reachable only through the proxy. |
| `COOKIE_SECURE` | auto | `1` always sets the Secure flag on the admin cookie, `0` never. Auto: Secure when the request came over HTTPS via a trusted proxy. |
| `VITE_BASE` | `/christmas-game/` | Build time only: base path of the game build. The Docker image builds with `/play/`. |

### Data folder

- `recipients.json`: `{ version: 1, recipients: [{ id, name, token, createdAt, greeting?, cardTitle?, cardEyebrow?, difficulty?, message?, from?, photo?, scene?, jigsaw?, cardHost?, printTitle?, printMessage?, printClosing?, printInstruction?, race?, noPresent? }] }`.
  Written atomically. `greeting`, `cardTitle`, `cardEyebrow`, `message`, `from` and the four `print…` texts (F23) are strings, `difficulty` is `"normal"` or `"easy"`, `photo` is
  `{ ext, size, updatedAt }` (the file is `photos/<id>.<ext>`), `jigsaw` the same for `jigsaw/<id>.<ext>`, `cardHost` is `"christmas-card"` or `"steven-card"` (F19; missing means christmas-card), `race` is `true` or `false` (F26; missing means true, or false for steven-card), `noPresent` is `true` (F28) or not there. A missing or malformed optional field counts as
  not set. Unknown extra fields are kept, so later features can add some.
- `race.json` (F26): `{ version: 1, times: { "<recipient id>": { ms, at } } }`, the best race time per recipient. Written atomically; no
  file means no times. A file that cannot be read is kept as `race.bad-<time>.json` and the board starts empty: cards never depend
  on it. Removing a recipient removes their time.
- `photos/<id>.jpg|png|webp`: present photos, metadata removed (see above). Removing a recipient keeps the
  photo file, so a restored record still has it; delete it by hand if the removal was meant.
- `jigsaw/<id>.jpg|png|webp`: jigsaw photos (F14), the same rules.
- `qr/<name>-<id>.svg` and `.png`: one QR code per recipient (error correction Q), pointing to the recipient's link (their card host's game URL `#<token>`).
- `qr-sheet.html`: the printable overview sheet.
- `cards.html`: only left over from versions before F23, no longer written or read. It holds private links: delete it by hand.
- `removed.json`: every removed recipient with its token and `removedAt`. To undo a mistaken removal, stop the
  app and move the record (without `removedAt`) back into `recipients.json`.

The QR files and the sheet are rebuilt on every change and at start-up. Stop the app before editing
`recipients.json` by hand: a running app keeps its own copy in memory and overwrites the file on the next change.

**Tokens never change once created.** Each token is 128 random bits, made once when the recipient is added.
After the cards are printed, do not remove and re-add a recipient (that makes a new token, and the printed
code stops working), do not edit tokens in `recipients.json`, and do not change `PUBLIC_BASE_URL`.
Changing a recipient's card host (F19, "Level and present…" or the add form) keeps the token: their old link keeps
working on every public name, only a newly printed card shows the new name.
Game progress and the music setting are kept per origin (browser storage), so switching a recipient's card host
starts fresh on the new name.
Keep a backup copy of `recipients.json` somewhere safe (not in git).

### Security

- Login: constant-time password check, failed logins delayed and limited per client IP (10 per 15 minutes)
  plus a global ceiling (100 per 15 minutes).
- Session cookie: random id kept in memory, HttpOnly, SameSite=Strict, Path=/admin, Secure behind HTTPS.
  Sessions end after 2 hours idle or 12 hours, and on restart.
- CSRF: every POST must come from an allowed origin, and logged-in forms carry a per-session token.
- Admin responses: strict CSP, `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `nosniff`, `Cache-Control: no-store`.
- Static files come only from `dist/` (no `..`, no dotfiles, no symlinks out). Hashed `assets/` are cached for a
  year, everything else is `no-cache`. Game pages send a CSP that only allows the site's own scripts.

### Docker (outside the platform)

```sh
docker build -t christmas-game .
docker run -d --name christmas-game -p 127.0.0.1:3000:3000 \
  -e ADMIN_PASSWORD='long-random-password' \
  -e PUBLIC_BASE_URL=http://localhost:3000/play/ \
  -e ALLOWED_HOSTS=localhost:3000,127.0.0.1:3000 \
  -v christmas-data:/data christmas-game
```

The image (target `runner`) builds the game with `VITE_BASE=/play/`, listens on port 3000, runs as the non-root
`node` user (uid 1000), keeps data in `/data` (`DATA_DIR=/data`) and has a `HEALTHCHECK` on `/healthz`.
A host folder mounted on `/data` must be writable for uid 1000 (`sudo chown 1000:1000 <folder>`).
See `docker-compose.example.yml` for a compose setup.

### Deploying on the Scaffoldes platform

The app runs on the home server as an app of the Scaffoldes platform (repo `scaffoldes-platform`, rules in its
`docs/conventions.md`). The platform reads `scaffoldes.app.yaml` in the root of this repo and deploys
`docker-compose.platform.yml`.

What the manifest declares:

- **On your own devices (Tailscale):** the whole app at `https://christmas-card-admin.scaffoldes.be`. The admin is
  at `/admin` there; log in with the admin password.
- **From the internet:** only `/play` and below, on two public names (`public_host` and `public_aliases`), one
  deploy with the same recipients and tokens:
  - `https://christmas-card.scaffoldes.be`: the default card host (`https://christmas-card.scaffoldes.be/play/#<token>`).
  - `https://steven-card.scaffoldes.be`: the second card host, for recipients set to steven-card in the admin.

  The platform's tunnel answers "not found" for every other path on those names, its proxy refuses them a second
  time, and the app itself answers an empty 404 to any request on a public name outside `/play`
  (`server/internet.ts`), including `/admin` and `/healthz`.
- **Data:** everything under `/srv/fast/christmas-game`: `secrets` (the admin password) and `state` (mounted on
  `/data`: `recipients.json` with the tokens, the QR codes, the QR sheet). Both are backed up nightly. No port is
  published and there is no Docker volume.

The one secret is a file: `/srv/fast/christmas-game/secrets/admin_password`. `scripts/env-from-files.sh` is the
entry point of the container: it exports each file in the secrets folder as its variable (file name in upper case).
Only root and group 64010 (named in `docker-compose.platform.yml`, given to the container with `group_add`) can
read the folder. No secret is a variable in Coolify or in the compose file.

1. On the server, in a checkout of this repo, first check that group 64010 is not used by another app's secrets:
   `stat -c '%g %n' /srv/fast/*/secrets` must not list 64010 for any other folder. If it does, pick another number
   in `docker-compose.platform.yml` (`group_add`) before going on.
2. Still in that checkout, run `sudo bash platform/prepare.sh`. It creates `/srv/fast/christmas-game/secrets` (root, group
   64010, mode 750) and `/srv/fast/christmas-game/state` (owned by uid 1000, the container's `node` user, mode 700),
   and generates `admin_password` (32 letters and digits) if it does not exist. It never overwrites a file that
   exists and never prints the password: read it with `sudo cat /srv/fast/christmas-game/secrets/admin_password`.
3. Copy `scaffoldes.app.yaml` into the platform's registry as `christmas-game.yaml` and run the tunnel's
   `prepare.sh` from `scaffoldes-platform`, which creates the public names (`public_host` and `public_aliases`) and
   rewrites the tunnel's and the proxy's routing files. The public names' DNS is made by that script. The private name
   `christmas-card-admin.scaffoldes.be` is assumed to resolve on the tailnet and get its certificate the same way as
   `physio.scaffoldes.be` does (not verified from here).
4. On the server run `sudo platformctl deploys apply`. It makes the Coolify application from `source` in the
   manifest: this repo, branch `main`, compose file `docker-compose.platform.yml`, both names on the `app` service,
   port 3000. Nothing is clicked in Coolify. If the repo is private, tick it in the repository list of the
   platform's GitHub App ("Scaffoldes platform"); for a public repo that is not needed.
5. Open `https://christmas-card-admin.scaffoldes.be/admin` from a device on the tailnet, log in, add recipients and
   print the QR sheet.

**Every commit on `main` deploys itself.** The platform looks every two minutes, builds the new commit and starts
it. A build that fails leaves the running version in place. `platformctl deploys list` on the server shows the
commit that runs. To go back, revert the commit on `main`. A commit that changes `scaffoldes.app.yaml` is not
deployed until the new manifest is copied into the registry (step 3).

`platformctl check .` (from `scaffoldes-platform`) is the gate before merge: it fails on a published port, a named
volume, a mount outside `/srv/fast/christmas-game`, a missing memory limit or a public path without a label.
`npm test` fails when the manifest's public paths and the app's own list (`INTERNET_PATHS` in `server/internet.ts`)
differ, and when the manifest's names (`url`, `public_host`, `public_aliases`) and the compose environment
(`APP_BASE_URL`, `PUBLIC_HOST`, `PUBLIC_ALIASES`, `CARD_HOSTS`, `ALLOWED_HOSTS`) do not match
(`server/exposure.test.ts`).

## Deploy (GitHub Pages preview)

Every push to `main` builds and deploys the site with GitHub Actions
(`.github/workflows/deploy.yml`). It can also be run by hand from the Actions tab;
manual (workflow_dispatch) runs must target the `main` branch, since the `github-pages`
environment only accepts deployments from `main`.

One-time setup: in the repo **Settings → Pages → Build and deployment → Source**, choose **GitHub Actions**.
