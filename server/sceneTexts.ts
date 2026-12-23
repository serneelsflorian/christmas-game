// The standard greeting of a scene, for the admin's hint. The game reads the same files (src/scenes.ts).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RENDERED_LIVE, type SceneId } from '../src/sceneList.ts';

const SCENES_DIR = fileURLToPath(new URL('../design/scenes/', import.meta.url));
const read = (file: string): { defaultGreeting?: string } => JSON.parse(readFileSync(file, 'utf8'));

/** What the start card says when the recipient has no greeting: of the rendered version (V1, #72) once that is live.
 * '' when the files are not there. The Docker image keeps only the files named in its Dockerfile. */
export function defaultGreeting(id: SceneId, live: Readonly<Record<SceneId, boolean>> = RENDERED_LIVE, dir = SCENES_DIR): string {
  try {
    const own = live[id] ? read(path.join(dir, id, 'render', 'render.json')).defaultGreeting : undefined;
    return own ?? read(path.join(dir, id, 'scene.json')).defaultGreeting ?? '';
  } catch {
    return ''; // only a hint: a missing file must not take the admin page down
  }
}
