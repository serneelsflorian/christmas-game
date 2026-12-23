// V1 (#72): which version of a scene a page shows. The flag per scene is RENDERED_LIVE (src/sceneList.ts);
// ?look=new (/play/?look=new#<token>, also next to ?coach) previews a rendered scene that is not live yet. It is a
// query parameter like ?coach, so the token in the #fragment, printed QR codes and old links are not affected.
import { RENDERED_LIVE, type SceneId } from '../sceneList.ts';

export const LOOK_FLAG = 'look';

/** Should this page show the rendered version of the scene, if there is one? */
export function wantsRendered(id: SceneId, search: string, live: Readonly<Record<SceneId, boolean>> = RENDERED_LIVE): boolean {
  return live[id] || new URLSearchParams(search).get(LOOK_FLAG) === 'new';
}
