// F26 (#101): the room of the race. A scene for the race only (RACE_ONLY_SCENES in src/sceneList.ts) has just a rendered
// version, and is bundled here, with the race's own code: no card's first load carries it (src/scenes.ts and
// src/render/registry.ts leave it out). A card's scene can be raced too, in its rendered version.
import { renderedConfig } from '../render/manifest.ts';
import { renderedArt } from '../render/registry.ts';
import type { SceneLayout } from '../rules.ts';
import { isCardSceneId, type SceneId } from '../sceneList.ts';
import { renderedSceneFor, type Scene, type SceneConfig } from '../scenes.ts';

const JSON_FILES = import.meta.glob(['../../design/scenes/workshop/scene.json', '../../design/scenes/workshop/targets.json', '../../design/scenes/workshop/render/*.json'], {
  import: 'default',
  eager: true,
}) as Record<string, unknown>;
const URLS = import.meta.glob(['../../design/scenes/workshop/render/**/*.webp', '!../../design/scenes/workshop/render/thumb.webp'], {
  query: '?url',
  import: 'default',
  eager: true,
}) as Record<string, string>;

/** The rendered scene, or null when it is not there. */
export function raceRoom(id: SceneId): Scene | null {
  const dir = `../../design/scenes/${id}/`;
  if (isCardSceneId(id)) return renderedSceneFor(id);
  const config = JSON_FILES[`${dir}scene.json`] as (SceneConfig & { layout: string }) | undefined;
  const render = renderedArt(id, JSON_FILES, URLS);
  if (!config || !render) return null;
  const layout = render.layout ?? (JSON_FILES[dir + config.layout] as SceneLayout);
  return { id, config: renderedConfig(config, render.manifest), layout, room: '', roomLit: '', roomFront: '', render };
}
