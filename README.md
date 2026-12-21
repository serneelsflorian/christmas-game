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

## Deploy

Every push to `main` builds and deploys the site with GitHub Actions
(`.github/workflows/deploy.yml`). It can also be run by hand from the Actions tab.

One-time setup: in the repo **Settings → Pages → Build and deployment → Source**, choose **GitHub Actions**.
