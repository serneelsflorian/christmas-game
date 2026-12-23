/**
 * F11: the scenes a recipient's level can use, shared by the game and the server/admin.
 * Plain data, no imports: the server image copies this file next to levelConfig.ts.
 *
 * Each scene has a folder design/scenes/<id>/ (scene.json, thumb.svg, and its own art) and an
 * entry in src/scenes.ts (the game's registry). Adding a scene: see design/scenes/README.md.
 * Never rename or remove an id that a recipient may already have: the server keeps any stored
 * id it does not know as "not set", so such a recipient silently falls back to DEFAULT_SCENE.
 */
export const SCENES = [
  // things: items in the level per difficulty, the present and decoys included (F12: the layout's per-item
  // "modes", or for a version 1 layout its items minus scene.json "dropped"; server/scene.test.ts checks them)
  { id: 'living-room', name: 'Living room', things: { normal: 24, easy: 8 } },
  { id: 'kitchen', name: 'Christmas kitchen', things: { normal: 24, easy: 8 } },
  { id: 'attic', name: 'Christmas attic', things: { normal: 24, easy: 8 } },
  { id: 'porch', name: 'Snowy porch', things: { normal: 24, easy: 8 } },
  { id: 'bedroom', name: "Kids' bedroom", things: { normal: 24, easy: 8 } },
  { id: 'office', name: 'Christmas office', things: { normal: 24, easy: 8 } },
] as const;

export type SceneId = (typeof SCENES)[number]['id'];

/**
 * V1 (#72): which scenes show their rendered images (design/scenes/<id>/render/) to every recipient.
 * false: the flat SVG scene, and only ?look=new in the page's URL shows the rendered one. Going live is this one
 * flag (design/scenes/README.md, "Rendered scenes"); the build refuses true for a missing or placeholder render.
 */
export const RENDERED_LIVE: Readonly<Record<SceneId, boolean>> = {
  'living-room': false,
  'kitchen': false,
  'attic': false,
  'porch': false,
  'bedroom': false,
  'office': false,
};

/**
 * V1 (#72): items per difficulty of a rendered version with a layout of its own, where they differ from `things`
 * above. npm test and the build check them against render/.
 */
export const RENDERED_THINGS: Partial<Record<SceneId, Things>> = {};

export interface Things {
  normal: number;
  easy: number;
}

/** Items per difficulty of the version that recipients see (or, with `rendered`, of that version). */
export function thingsOf(id: SceneId, rendered: boolean = RENDERED_LIVE[id]): Things {
  return (rendered ? RENDERED_THINGS[id] : undefined) ?? SCENES.find((s) => s.id === id)!.things;
}

/** The scene of every recipient that has none stored (all recipients from before F11). */
export const DEFAULT_SCENE: SceneId = 'living-room';

export function isSceneId(value: unknown): value is SceneId {
  return typeof value === 'string' && SCENES.some((s) => s.id === value);
}

/** A known scene id as is; anything else (missing, unknown, not a string) is DEFAULT_SCENE. */
export function sceneIdOf(value: unknown): SceneId {
  return isSceneId(value) ? value : DEFAULT_SCENE;
}

export function sceneName(id: SceneId): string {
  return SCENES.find((s) => s.id === id)?.name ?? id;
}
