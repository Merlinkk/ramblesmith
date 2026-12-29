// The logo is the smith himself: the same drawing as in the scene, cut off at the beard, looking towards his name.
import { sheet } from './pixels.js';
import { drawSmith } from './smith.js';

export const SIDE = 28;
export function face({ eye = 'open', gaze = -1, ear = 0, nod = 0 } = {}) {
  const art = sheet(SIDE, SIDE); drawSmith(art, 56, 1, { x: 12, dir: -1, eye, gaze, ear, nod });
  for (let y = 19; y < SIDE; y++) for (let x = 0; x < 8; x++) if (x < 7 || y > 24) art.data[(y * SIDE + x) * 4 + 3] = 0; // just his head: no shirt in the corner
  return art.data;
}
