// The admin's picture of a scene: the rendered one (V1, #72) once that version is live, else the flat SVG.
import path from 'node:path';
import { RENDERED_LIVE, type SceneId } from '../src/sceneList.ts';

export interface SceneThumb {
  href: string;
  /** Inside design/scenes/. */
  file: string;
  type: string;
}

export function sceneThumb(id: SceneId, live: Readonly<Record<SceneId, boolean>> = RENDERED_LIVE): SceneThumb {
  return live[id]
    ? { href: `/admin/scenes/${id}.webp`, file: path.join(id, 'render', 'thumb.webp'), type: 'image/webp' }
    : { href: `/admin/scenes/${id}.svg`, file: path.join(id, 'thumb.svg'), type: 'image/svg+xml; charset=utf-8' };
}
