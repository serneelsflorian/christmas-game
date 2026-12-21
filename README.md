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

Recipient links look like `<PUBLIC_BASE_URL>#<token>`, in production `https://nestchristmas.scaffoldes.be/#<token>`.
Anything token-bearing (recipients, tokens, QR codes, presents, print files) lives in the data folder
(`DATA_DIR`, default `private/`), which is git-ignored and must never be committed.

## Game server and admin

One small Node server (`server/`, plain `node:http`) serves the built game (`dist/`) at `/` and a
password-protected admin at `/admin`. In the admin you add and remove recipients (display name shown in the
game, max 40 characters; removing asks for confirmation), download each QR code as SVG or PNG, and open or
download the printable A4 QR sheet (print at 100% scale).

### Run locally

Requires Node.js 22.12+.

1. Copy `.env.example` to `.env` (git-ignored) and set `ADMIN_PASSWORD` (and `PUBLIC_BASE_URL` before printing).
2. `npm run build && npm start` (`npm run admin` is the same as `npm start`).
3. Open <http://127.0.0.1:5174/admin> and log in. The game is at <http://127.0.0.1:5174/>.

`npm run build` uses the GitHub Pages base path `/christmas-game/`; the server accepts that prefix too, so a
normal build works locally. Set `VITE_BASE=/` to build for the domain root, like the Docker image does.

### Environment variables

| Variable | Default | Meaning |
|---|---|---|
| `ADMIN_PASSWORD` | (required) | Password for `/admin`. The server refuses to start without it. Use a long random password: the admin is internet-facing in production. |
| `PUBLIC_BASE_URL` | `http://localhost:PORT/` (with a warning) | URL the QR codes point to, e.g. `https://nestchristmas.scaffoldes.be/`. Never change it after printing. |
| `HOST` | `127.0.0.1` (`0.0.0.0` in Docker) | Bind address. |
| `PORT` | `5174` | Port. |
| `DATA_DIR` | `./private` (`/data` in Docker) | Folder for `recipients.json`, `qr/` and `qr-sheet.html`. Never served as static files. |
| `ALLOWED_HOSTS` | `localhost:PORT,127.0.0.1:PORT` | Comma list of `Host` values the server answers to (others get 421). The host of `PUBLIC_BASE_URL` is always added. |
| `TRUST_PROXY` | off | Set to `1` behind Cloudflare / a reverse proxy: honours `X-Forwarded-Proto` / `CF-Visitor` (HTTPS, Secure cookie) and `CF-Connecting-IP` / `X-Forwarded-For` (per-IP login limits). Only enable it when the server is reachable only through the proxy. |
| `COOKIE_SECURE` | auto | `1` always sets the Secure flag on the admin cookie, `0` never. Auto: Secure when the request came over HTTPS via a trusted proxy. |
| `VITE_BASE` | `/christmas-game/` | Build time only: base path of the game build. Docker builds with `/`. |

### Data folder

- `recipients.json`: `{ version: 1, recipients: [{ id, name, token, createdAt }] }`. Written atomically.
  Unknown extra fields are kept, so later features can add some.
- `qr/<name>-<id>.svg` and `.png`: one QR code per recipient (error correction Q), pointing to `PUBLIC_BASE_URL#<token>`.
- `qr-sheet.html`: the printable overview sheet.

The QR files and the sheet are rebuilt on every change and at start-up.

**Tokens never change once created.** Each token is 128 random bits, made once when the recipient is added.
After the cards are printed, do not remove and re-add a recipient (that makes a new token, and the printed
code stops working), do not edit tokens in `recipients.json`, and do not change `PUBLIC_BASE_URL`.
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
  Cloudflare features that inject scripts (Rocket Loader, email obfuscation) would be blocked by it.

### Docker

```sh
docker build -t christmas-game .
docker run -d --name christmas-game -p 127.0.0.1:5174:5174 \
  -e ADMIN_PASSWORD='long-random-password' \
  -e PUBLIC_BASE_URL=https://nestchristmas.scaffoldes.be/ \
  -e ALLOWED_HOSTS=nestchristmas.scaffoldes.be,localhost:5174,127.0.0.1:5174 \
  -e TRUST_PROXY=1 \
  -v christmas-data:/data christmas-game
```

The image builds the game with `VITE_BASE=/`, runs as the non-root `node` user (uid 1000), keeps data in the
`/data` volume (`DATA_DIR=/data`) and has a `HEALTHCHECK` on `/healthz`. If you bind-mount a host folder to
`/data` instead of a named volume, make it writable for uid 1000 (`sudo chown 1000:1000 <folder>`).
See `docker-compose.example.yml` for a compose setup.

## Deploy (GitHub Pages preview)

Every push to `main` builds and deploys the site with GitHub Actions
(`.github/workflows/deploy.yml`). It can also be run by hand from the Actions tab;
manual (workflow_dispatch) runs must target the `main` branch, since the `github-pages`
environment only accepts deployments from `main`.

One-time setup: in the repo **Settings → Pages → Build and deployment → Source**, choose **GitHub Actions**.
