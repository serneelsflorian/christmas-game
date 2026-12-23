// V1 (#72): which version of a scene a page shows. The flag per scene is RENDERED_LIVE (src/sceneList.ts);
// ?look=new (/play/?look=new#<token>, also next to ?coach) previews a rendered scene that is not live yet. It is a
// query parameter like ?coach, so the token in the #fragment, printed QR codes and old links are not affected.
import { RENDERED_LIVE, type SceneId } from '../sceneList.ts';

export const LOOK_FLAG = 'look';

/** V8 (#74): is the new UI (start card, HUD, coach, tips, reveal, jigsaw) shown to every recipient? One flag for all scenes. */
export const UI_LIVE: boolean = false;

const previews = (search: string): boolean => new URLSearchParams(search).get(LOOK_FLAG) === 'new';

/** Should this page show the rendered version of the scene, if there is one? */
export function wantsRendered(id: SceneId, search: string, live: Readonly<Record<SceneId, boolean>> = RENDERED_LIVE): boolean {
  return live[id] || previews(search);
}

/**
 * V8 (#74): should this page show the new UI? Independent of the scene: it goes with flat and rendered rooms alike.
 * main.ts puts data-ui="new" on <html> for it before anything is drawn; new styles hang off :root[data-ui='new'].
 */
export function wantsNewUi(search: string, live: boolean = UI_LIVE): boolean {
  return live || previews(search);
}
