// F26 (#101): a room as the race plays it: always the normal difficulty (24 things, each start fixed in the layout, so the
// mess is the same for everybody), with the big present as one of the things: free from the start, nothing in it to open.
import type { Scene } from '../scenes.ts';
import type { ItemDef, SceneLayout } from '../rules.ts';

export const RACE_DIFFICULTY = 'normal';

export function raceLayout(layout: SceneLayout): SceneLayout {
  const last = layout.items.filter((d) => d.last);
  const items = layout.items.map((d): ItemDef => (d.last || d.locked ? { ...d, modes: [RACE_DIFFICULTY], last: false, locked: false, lockBadge: undefined, bubble: undefined } : d));
  const { modes } = layout;
  const help = modes?.normal.help;
  if (!modes || !help) return { ...layout, items };
  // tips never named the present: it unlocked by itself. Now it is a thing like the others, after them.
  const order = [...help.order, ...last.map((d) => d.id).filter((id) => !help.order.includes(id))];
  return { ...layout, items, modes: { ...modes, normal: { ...modes.normal, help: { ...help, order } } } };
}

export const raceScene = (scene: Scene): Scene => ({ ...scene, layout: raceLayout(scene.layout) });
