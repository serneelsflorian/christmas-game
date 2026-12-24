# Game server + admin.
#   build  : npm ci + type-check + Vite build of the game for /play/
#   runner : minimal runtime image (the default final target)
# Data (tokens, QR codes) lives in /data: mount a host folder or volume there.
# On the Scaffoldes platform docker-compose.platform.yml builds target runner.

FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# The game is served under /play/ (the only public path on the platform).
ARG VITE_BASE=/play/
RUN VITE_BASE="$VITE_BASE" npm run build
# The server needs only the thumbnails and the texts (server/sceneTexts.ts) of design/scenes/: the game's own art (and the big images of rendered
# scenes) is in dist/ already.
RUN find design/scenes -type f ! -name thumb.svg ! -name scene.json ! -path '*/render/thumb.webp' ! -path '*/render/render.json' -delete

FROM node:22-alpine AS runner
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    DATA_DIR=/data
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY server ./server
COPY src/tokenFormat.ts src/levelConfig.ts src/sceneList.ts src/wishes.ts ./src/
COPY src/race/time.ts ./src/race/
# For the admin: scene thumbnails (thumb.svg, render/thumb.webp) and standard greetings (scene.json, render/render.json).
COPY --from=build /app/design/scenes ./design/scenes
# For the printed cards (F23, server/printCard.ts): the pictures. Their fonts and emoji are production dependencies.
COPY design/print ./design/print
# Entry on the Scaffoldes platform (docker-compose.platform.yml): secrets from files.
COPY scripts/env-from-files.sh ./scripts/env-from-files.sh
# The built-in "node" user (uid 1000) runs the server and owns /data.
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/healthz" >/dev/null || exit 1
CMD ["node", "--experimental-strip-types", "--disable-warning=ExperimentalWarning", "server/index.ts"]
