// F11: the scene registry of the game. A scene is data plus art: its config
// (design/scenes/<id>/scene.json), its layout (targets.json), the room and lit-room art and the
// item and ghost art. Everything is inlined into the bundle as SVG markup, like the F3 art.
//
// Adding a scene (design/scenes/README.md): its folder, its id in src/sceneList.ts, and one
// entry in REGISTRY below. The Record type makes the build fail when an id has no entry.
import { sceneIdOf, type SceneId } from './sceneList.ts';
import type { Difficulty } from './levelConfig.ts';
import { itemIdsFor, levelPlan, type Dropped, type LevelPlan, type SceneLayout } from './rules.ts';
// Scene 1, the living room: its original files, referenced in place (rendering unchanged).
import livingRoomConfig from '../design/scenes/living-room/scene.json';
import livingRoomLayout from '../design/targets.json';
import livingRoomRaw from '../design/assets/room.svg?raw';
import livingRoomLitRaw from '../design/assets/room-lit.svg?raw';

export type { Box, ItemDef, SceneLayout } from './rules.ts';

/** A scene's scene.json (see design/scenes/living-room/scene.json for what each field means). */
export interface SceneConfig {
  id: string;
  artRoot: string;
  roomLabel: string;
  defaultGreeting: string;
  presentPlace: string;
  /** Version 1 layouts only: items each difficulty leaves out. A v2 layout's per-item "modes" decides instead. */
  dropped?: Dropped;
  glow: { x: number; y: number };
  openArt: string;
  startThumbs: string[];
  labels: Record<string, string>;
}

export interface Scene {
  id: SceneId;
  config: SceneConfig;
  layout: SceneLayout;
  /** Room and lit-room SVG markup. */
  room: string;
  roomLit: string;
  /** F12: the front furniture layer (layout layers.front), or '' for a version 1 layout. */
  roomFront: string;
}

const REGISTRY: Record<SceneId, Scene> = {
  'living-room': {
    id: 'living-room',
    config: livingRoomConfig as SceneConfig,
    layout: livingRoomLayout as SceneLayout,
    room: livingRoomRaw,
    roomLit: livingRoomLitRaw,
    roomFront: '',
  },
};

/** The scene for an id from the level; an unknown or missing id is the living room. */
export function sceneFor(id: unknown): Scene {
  return REGISTRY[sceneIdOf(id)];
}

// Item and ghost art of every scene, keyed by path. The living room's lives in design/assets/,
// a new scene's in design/scenes/<id>/items/ and targets/ (its room art is imported above).
const ART = import.meta.glob(
  [
    '../design/assets/items/*.svg',
    '../design/assets/targets/*.svg',
    '../design/assets/room-front.svg',
    '../design/scenes/*/items/*.svg',
    '../design/scenes/*/targets/*.svg',
    '../design/scenes/*/room-front.svg',
  ],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;

/** Joins and normalises "a/b/../c" style paths (no leading slash), keeping leading ".." segments. */
export function joinPath(...parts: string[]): string {
  const out: string[] = [];
  for (const seg of parts.join('/').split('/')) {
    if (seg === '' || seg === '.') continue;
    if (seg === '..' && out.length > 0 && out[out.length - 1] !== '..') out.pop();
    else out.push(seg);
  }
  return out.join('/');
}

/** Art of an item or ghost of a scene, by its path in the layout (relative to the scene's artRoot). */
export function artFor(scene: Scene, path: string): string {
  const key = `../${joinPath('design/scenes', scene.id, scene.config.artRoot, path)}`;
  const raw = ART[key];
  if (!raw) throw new Error(`Missing art: ${path} (scene ${scene.id})`);
  return raw;
}

/** Items of the level for a difficulty (layout ids; the big present is always in). */
export function itemsFor(scene: Scene, difficulty: Difficulty): string[] {
  return itemIdsFor(scene.layout, scene.config.dropped, difficulty);
}

/** F12: the level's rules (items, starts, matching, ghosts, help, easy decor, basket) for a difficulty. */
export function planFor(scene: Scene, difficulty: Difficulty): LevelPlan {
  return levelPlan(scene.layout, scene.config.dropped, difficulty);
}

// F12: each v2 scene's front layer, found by its layout's layers.front (in ART above).
for (const sc of Object.values(REGISTRY)) {
  const front = sc.layout.layers?.front;
  if (front) sc.roomFront = artFor(sc, front);
}
