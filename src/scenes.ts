// F11: the scene registry of the game. A scene is data plus art: its config
// (design/scenes/<id>/scene.json), its layout (targets.json), the room and lit-room art and the
// item and ghost art. Everything is inlined into the bundle as SVG markup, like the F3 art.
//
// Adding a scene (design/scenes/README.md): its folder, its id in src/sceneList.ts, and one
// entry in REGISTRY below. The Record type makes the build fail when an id has no entry.
import { sceneIdOf, type SceneId } from './sceneList.ts';
import type { Difficulty } from './levelConfig.ts';
import { renderedArt, type RenderedArt } from './render/registry.ts';
import { isV2, levelPlan, type Dropped, type LevelPlan, type SceneLayout } from './rules.ts';
// Scene 1, the living room: its original files, referenced in place (rendering unchanged).
import livingRoomConfig from '../design/scenes/living-room/scene.json';
import livingRoomLayout from '../design/targets.json';
import livingRoomRaw from '../design/assets/room.svg?raw';
import livingRoomLitRaw from '../design/assets/room-lit.svg?raw';
import livingRoomFrontRaw from '../design/assets/room-front.svg?raw';
// Scene 2, the christmas kitchen (F13): everything in its own folder.
import kitchenConfig from '../design/scenes/kitchen/scene.json';
import kitchenLayout from '../design/scenes/kitchen/targets.json';
import kitchenRaw from '../design/scenes/kitchen/room.svg?raw';
import kitchenLitRaw from '../design/scenes/kitchen/room-lit.svg?raw';
import kitchenFrontRaw from '../design/scenes/kitchen/room-front.svg?raw';
// Scene 3, the christmas attic (F13): everything in its own folder.
import atticConfig from '../design/scenes/attic/scene.json';
import atticLayout from '../design/scenes/attic/targets.json';
import atticRaw from '../design/scenes/attic/room.svg?raw';
import atticLitRaw from '../design/scenes/attic/room-lit.svg?raw';
import atticFrontRaw from '../design/scenes/attic/room-front.svg?raw';
// Scene 4, the snowy porch (F13): everything in its own folder.
import porchConfig from '../design/scenes/porch/scene.json';
import porchLayout from '../design/scenes/porch/targets.json';
import porchRaw from '../design/scenes/porch/room.svg?raw';
import porchLitRaw from '../design/scenes/porch/room-lit.svg?raw';
import porchFrontRaw from '../design/scenes/porch/room-front.svg?raw';
// Scene 5, the kids' bedroom (F13): everything in its own folder.
import bedroomConfig from '../design/scenes/bedroom/scene.json';
import bedroomLayout from '../design/scenes/bedroom/targets.json';
import bedroomRaw from '../design/scenes/bedroom/room.svg?raw';
import bedroomLitRaw from '../design/scenes/bedroom/room-lit.svg?raw';
import bedroomFrontRaw from '../design/scenes/bedroom/room-front.svg?raw';
// Scene 6, the christmas office (F20): everything in its own folder.
import officeConfig from '../design/scenes/office/scene.json';
import officeLayout from '../design/scenes/office/targets.json';
import officeRaw from '../design/scenes/office/room.svg?raw';
import officeLitRaw from '../design/scenes/office/room-lit.svg?raw';
import officeFrontRaw from '../design/scenes/office/room-front.svg?raw';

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
  /** F12: the front furniture layer (the file the layout's layers.front names), or '' for a version 1 layout. */
  roomFront: string;
  /** V1: the scene's rendered images; absent for the flat SVG version. */
  render?: RenderedArt;
}

const REGISTRY: Record<SceneId, Scene> = {
  'living-room': {
    id: 'living-room',
    config: livingRoomConfig as SceneConfig,
    layout: livingRoomLayout as SceneLayout,
    room: livingRoomRaw,
    roomLit: livingRoomLitRaw,
    roomFront: livingRoomFrontRaw,
  },
  'kitchen': {
    id: 'kitchen',
    config: kitchenConfig as SceneConfig,
    layout: kitchenLayout as SceneLayout,
    room: kitchenRaw,
    roomLit: kitchenLitRaw,
    roomFront: kitchenFrontRaw,
  },
  'attic': {
    id: 'attic',
    config: atticConfig as SceneConfig,
    layout: atticLayout as SceneLayout,
    room: atticRaw,
    roomLit: atticLitRaw,
    roomFront: atticFrontRaw,
  },
  'porch': {
    id: 'porch',
    config: porchConfig as SceneConfig,
    layout: porchLayout as SceneLayout,
    room: porchRaw,
    roomLit: porchLitRaw,
    roomFront: porchFrontRaw,
  },
  'bedroom': {
    id: 'bedroom',
    config: bedroomConfig as SceneConfig,
    layout: bedroomLayout as SceneLayout,
    room: bedroomRaw,
    roomLit: bedroomLitRaw,
    roomFront: bedroomFrontRaw,
  },
  'office': {
    id: 'office',
    config: officeConfig as SceneConfig,
    layout: officeLayout as SceneLayout,
    room: officeRaw,
    roomLit: officeLitRaw,
    roomFront: officeFrontRaw,
  },
};

// A version 2 layout needs its front furniture layer (difficulty.md section 6): refuse to build without it
// rather than show floating furniture and fully visible "hidden" starts.
for (const sc of Object.values(REGISTRY)) {
  if (isV2(sc.layout) && !sc.roomFront) throw new Error(`Scene ${sc.id}: a version 2 layout needs room-front.svg`);
}

/** The scene for an id from the level; an unknown or missing id is the living room. */
export function sceneFor(id: unknown): Scene {
  return REGISTRY[sceneIdOf(id)];
}

/**
 * V1 (#72): the rendered version of a scene (its images, and the layout, labels and start card items of its own that
 * render.json gives), or null when it has none. The other texts stay the flat scene's.
 */
export function renderedSceneFor(id: unknown): Scene | null {
  const flat = sceneFor(id);
  const render = renderedArt(flat.id);
  if (!render) return null;
  const { labels, startThumbs } = render.manifest;
  const config = { ...flat.config, labels: { ...flat.config.labels, ...labels }, startThumbs: startThumbs ?? flat.config.startThumbs };
  return { ...flat, config, layout: render.layout ?? flat.layout, render };
}

// Item and ghost art of every scene, keyed by path. The living room's lives in design/assets/,
// a new scene's in design/scenes/<id>/items/ and targets/ (its room art is imported above).
const ART = import.meta.glob(
  [
    '../design/assets/items/*.svg',
    '../design/assets/targets/*.svg',
    '../design/scenes/*/items/*.svg',
    '../design/scenes/*/targets/*.svg',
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

/** F12: the level's rules (items, starts, matching, ghosts, help, easy decor, basket) for a difficulty. */
export function planFor(scene: Scene, difficulty: Difficulty): LevelPlan {
  return levelPlan(scene.layout, scene.config.dropped, difficulty);
}
