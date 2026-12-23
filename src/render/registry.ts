// V1 (#72): the rendered scenes in the bundle: every design/scenes/<id>/render/ is found by its render.json, so a new
// render needs no code. Only URLs are bundled, never image data (vite.config.ts), and the game fetches the images of
// the recipient's own scene only (loader.ts). Not the race's own room (RACE_ONLY_SCENES): src/race/room.ts has that one,
// so that no card carries it.
import type { SceneId } from '../sceneList.ts';
import type { SceneLayout } from '../rules.ts';
import type { RenderManifest } from './manifest.ts';

const JSON_FILES = import.meta.glob(['../../design/scenes/*/render/*.json', '!../../design/scenes/workshop/**'], { import: 'default', eager: true }) as Record<string, unknown>;
const URLS = import.meta.glob(['../../design/scenes/*/render/**/*.webp', '!../../design/scenes/*/render/thumb.webp', '!../../design/scenes/workshop/**'], {
  query: '?url',
  import: 'default',
  eager: true,
}) as Record<string, string>;

export interface RenderedArt {
  manifest: RenderManifest;
  /** The render's own layout, when render.json names one. */
  layout: SceneLayout | null;
  /** The URL of an image, by its path inside render/. */
  url(src: string): string;
}

export function renderedArt(id: SceneId, files: Record<string, unknown> = JSON_FILES, urls: Record<string, string> = URLS): RenderedArt | null {
  const dir = `../../design/scenes/${id}/render/`;
  const manifest = files[`${dir}render.json`] as RenderManifest | undefined;
  if (!manifest) return null;
  return {
    manifest,
    layout: manifest.layout ? (files[dir + manifest.layout] as SceneLayout) : null,
    url(src) {
      const u = urls[dir + src];
      if (!u) throw new Error(`Missing image: ${src} (rendered scene ${id})`);
      return u;
    },
  };
}
