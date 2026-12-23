// The standard start card texts of a scene, for the admin's hints. The game reads the same files (src/scenes.ts).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RENDERED_LIVE, type SceneId } from '../src/sceneList.ts';

const SCENES_DIR = fileURLToPath(new URL('../design/scenes/', import.meta.url));
interface StandardTexts {
  defaultGreeting: string;
  cardTitle?: string;
  cardEyebrow?: string;
}
const read = (file: string): Partial<StandardTexts> => JSON.parse(readFileSync(file, 'utf8'));

/** What the start card says when the recipient has no texts of their own: of the rendered version (V1, #72) once that is live.
 * An empty greeting when the files are not there. The Docker image keeps only the files named in its Dockerfile. */
export function standardTexts(id: SceneId, live: Readonly<Record<SceneId, boolean>> = RENDERED_LIVE, dir = SCENES_DIR): StandardTexts {
  try {
    const flat = read(path.join(dir, id, 'scene.json'));
    const own = live[id] ? read(path.join(dir, id, 'render', 'render.json')) : {};
    return {
      defaultGreeting: own.defaultGreeting ?? flat.defaultGreeting ?? '',
      cardTitle: own.cardTitle ?? flat.cardTitle,
      cardEyebrow: own.cardEyebrow ?? flat.cardEyebrow,
    };
  } catch {
    return { defaultGreeting: '' }; // only a hint: a missing file must not take the admin page down
  }
}
