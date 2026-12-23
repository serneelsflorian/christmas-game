import { defineConfig, type Plugin } from 'vite';
import { checkRender, renderedScenes } from './design/tools/rendered.mjs';
import { RENDERED_LIVE, thingsOf, type SceneId } from './src/sceneList.ts';

// Base path the site is served from. Default: GitHub Pages at
// https://serneelsflorian.github.io/christmas-game/. The self-hosted server
// (Docker image, Scaffoldes platform) builds with VITE_BASE=/play/ to serve the game under /play/.
function base(raw: string | undefined): string {
  const value = (raw ?? '').trim();
  if (value === '') return '/christmas-game/';
  return `/${value.replace(/^\/+|\/+$/g, '')}/`.replace(/^\/\/$/, '/');
}

/** V1 (#72): a broken rendered scene, or a live one that is missing or a placeholder, stops the build. */
function checkRenders(): Plugin {
  return {
    name: 'check-rendered-scenes',
    buildStart() {
      const found = renderedScenes();
      const errors = found.flatMap((id) => checkRender(id).errors.map((e) => `${id}: ${e}`));
      for (const id of found) {
        const { things } = checkRender(id);
        const listed = thingsOf(id as SceneId, true);
        if (things && (things.normal !== listed.normal || things.easy !== listed.easy)) {
          errors.push(`${id}: its layout has ${things.normal} things in normal and ${things.easy} in easy, set them in RENDERED_THINGS (src/sceneList.ts)`);
        }
      }
      for (const [id, live] of Object.entries(RENDERED_LIVE)) {
        if (live && !found.includes(id)) errors.push(`${id}: RENDERED_LIVE is true but design/scenes/${id}/render/ does not exist`);
        else if (live && checkRender(id).placeholder) errors.push(`${id}: RENDERED_LIVE is true but its render is a placeholder`);
      }
      if (errors.length) this.error(`rendered scenes:\n  ${errors.join('\n  ')}`);
    },
  };
}

/** A font the bundler cannot find stays in the CSS as a dead url() and is only a warning: here it stops the build. */
function checkFonts(): Plugin {
  return {
    name: 'check-fonts',
    apply: 'build',
    generateBundle(_, bundle) {
      const dead = new Set<string>();
      for (const file of Object.values(bundle)) {
        if (file.type !== 'asset' || !file.fileName.endsWith('.css')) continue;
        for (const m of String(file.source instanceof Uint8Array ? new TextDecoder().decode(file.source) : file.source).matchAll(/url\(["']?([^"')]*@fontsource[^"')]*)/g)) dead.add(m[1]);
      }
      if (dead.size) this.error(`fonts not found (npm ci?):\n  ${[...dead].join('\n  ')}`);
    },
  };
}

export default defineConfig({
  plugins: [checkRenders(), checkFonts()],
  base: base(process.env.VITE_BASE),
  build: {
    // Never inline fonts as data: URLs: the game's CSP (server/static.ts) only allows fonts from 'self'.
    // Small Fredoka subsets would otherwise be inlined and blocked.
    // Nor the images of rendered scenes (V1): every card's bundle would carry the small ones of every scene.
    assetsInlineLimit: (file) => (/\.(woff2?|webp)$/.test(file) ? false : undefined),
  },
});
