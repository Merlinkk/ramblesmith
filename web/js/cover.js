// Every story gets a cover of its own, worked out from its title. The same title always gets the same cover.
import { noise, sheet, tone } from './pixels.js';

export const WIDE = 72, TALL = 96;
const BLUE = ['#040817', '#0e1f52', '#1c3e95', '#2f6bff', '#86a9ff'], FIRE = ['#1a0806', '#5c1a10', '#a83c18', '#ff8a2b', '#ffd27a'], ICE = ['#0e1f52', '#2a5fe2', '#86a9ff', '#bcd0ff', '#ffffff'];
const PAINTS = [[BLUE, FIRE, '#ffd27a'], [FIRE, BLUE, '#fff6dc'], [BLUE, ICE, '#ff8a2b'], [ICE.toReversed(), FIRE, '#d4501c'], [FIRE.toReversed(), BLUE, '#fff6dc']];

export function cover(title) {
  let n = 7; for (const c of title) n = (n * 31 + c.codePointAt(0)) % 99991; const pick = (i, from, to) => from + noise(n % 211, i) * (to - from), art = sheet(WIDE, TALL), [sky, land, light] = PAINTS[n % PAINTS.length], kind = Math.floor(n / 7) % 3;
  const line = Math.round(pick(1, 62, 72)), cx = pick(2, 20, 52), cy = kind === 1 ? line - pick(3, 0, 5) : pick(3, 46, 54), r = pick(4, 9, 14), hill = x => kind === 1 ? line : line - (kind ? 9 : 6) * (Math.sin(x * pick(5, .05, .11) + n) + Math.sin(x * pick(6, .13, .22) + n * 2) * .4) * .7;
  for (let y = 0; y < TALL; y++) for (let x = 0; x < WIDE; x++) {
    const d = Math.hypot(x - cx, y - cy), h = hill(x);
    if (y < h) { art.put(x, y, d < r ? (y - cy > r * .2 && Math.floor(y - cy) % 4 === 0 ? sky[2] : light) : tone(sky, Math.max(0, .08 + y / h * .62 + Math.exp(-(d - r) / 9) * .34), x, y)); continue; }
    const deep = (y - h) / (TALL - h); if (kind === 1) { const ripple = Math.sin(y * 1.9 + Math.sin(x * .22 + y) * 1.4), shine = Math.exp(-(((x - cx) / (4 + deep * 15)) ** 2)); art.put(x, y, shine * (.6 + ripple * .5) > .42 ? light : tone(land, .5 - deep * .38 + ripple * .09, x, y)); continue; }
    const step = Math.floor(deep * 3 + noise(Math.floor(x / 5), n % 17) * .35); art.put(x, y, tone(land, Math.max(.02, .62 - step * .2 + (y - h < 1.4 ? .4 : 0) + Math.exp(-Math.abs(x - cx) / 22) * .16), x, y));
  }
  if (kind === 2) { const w = Math.round(pick(7, 7, 11)), x0 = Math.round(cx < 36 ? pick(8, 44, 54) : pick(8, 12, 22)), top = Math.round(hill(x0 + w / 2)) - 15; art.box(x0, top, w, 24, (X, Y, l, r1, t) => t === 1 || r1 === 1 ? land[4] : land[0]); art.box(x0 + Math.floor(w / 2) - 1, top + 5, 3, 4, () => light); }
  for (let x = 0; x < WIDE; x++) for (let y = 0; y < TALL; y++) if (x < 2 || y < 2 || x >= WIDE - 2 || y >= TALL - 2) art.put(x, y, x === 0 || y === 0 ? land[4] : land[3]);
  return art.data;
}
