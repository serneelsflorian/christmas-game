import { defineConfig } from 'vite';

// Base path the site is served from. Default: GitHub Pages at
// https://serneelsflorian.github.io/christmas-game/. The self-hosted server
// (Docker image, Scaffoldes platform) builds with VITE_BASE=/play/ to serve the game under /play/.
function base(raw: string | undefined): string {
  const value = (raw ?? '').trim();
  if (value === '') return '/christmas-game/';
  return `/${value.replace(/^\/+|\/+$/g, '')}/`.replace(/^\/\/$/, '/');
}

export default defineConfig({
  base: base(process.env.VITE_BASE),
});
