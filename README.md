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

Recipient links look like `https://serneelsflorian.github.io/christmas-game/#<token>`.
Recipient files (`recipients*.json`, `secrets/`) are git-ignored and must never be committed.
F1 and later scripts write anything token-bearing (tokens, QR codes, presents, print PDFs) under `private/`, which is git-ignored.

## Admin: recipients, tokens and QR codes (local only)

A small password-protected admin page to add and remove recipients and get their QR codes.
It runs only on your own computer (Node.js 22.12+), is never deployed, and is not part of `dist/`.

1. Copy `.env.example` to `.env` (git-ignored) and set `ADMIN_PASSWORD`.
   Optional: `ADMIN_PORT` (default `5174`), `SITE_URL` (default `https://serneelsflorian.github.io/christmas-game/`).
2. Run `npm run admin`.
3. Open <http://127.0.0.1:5174/> and log in. It only listens on 127.0.0.1, so other devices cannot reach it.

On the page you can add a recipient (display name shown in the game, max 40 characters),
remove one (with a confirmation step), download each QR code as SVG or PNG, and open or download
the printable A4 QR sheet (print at 100% scale).

Files written (all under the git-ignored `private/` folder; never commit them):

- `private/recipients.json`: the recipients and their tokens (`{ version: 1, recipients: [{ id, name, token, createdAt }] }`).
- `private/qr/<name>-<id>.svg` and `.png`: one QR code per recipient, pointing to `SITE_URL#<token>`.
- `private/qr-sheet.html`: the printable overview sheet.

These files are regenerated on every change and on start-up.

**Tokens never change once created.** Each token is 128 random bits, made once when the recipient is added.
After the cards are printed, do not remove and re-add a recipient (that makes a new token, and the printed
code stops working), do not edit tokens in `recipients.json`, and do not change `SITE_URL`.
Keep a backup copy of `private/recipients.json` somewhere safe (not in git).

## Deploy

Every push to `main` builds and deploys the site with GitHub Actions
(`.github/workflows/deploy.yml`). It can also be run by hand from the Actions tab;
manual (workflow_dispatch) runs must target the `main` branch, since the `github-pages`
environment only accepts deployments from `main`.

One-time setup: in the repo **Settings → Pages → Build and deployment → Source**, choose **GitHub Actions**.
