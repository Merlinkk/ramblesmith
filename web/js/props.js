// The things he handles. Each is drawn on whatever sheet it's given, standing on `base`.
import { FIRE, noise } from './pixels.js';

export const BALL = ['..PPP..', '.PPkPP.', 'PkPPPkS', 'PPPkPPS', '.PkPPS.', '..SSS..'], PAPER = { P: '#e6edff', k: '#4a78ea', S: '#86a9ff' }, CREAM = { P: '#fff6dc', k: '#d4501c', S: '#e2c99a' };
export const SCROLL = ['.oPPPPPPPPPo.', 'oOPPPPPPPPPOo', 'oOPlllPllPPOo', 'oOPllPllllPOo', 'oOPPPPPPPPPOo', '.oSSSSSSSSSo.'], SCROLL_PAINT = { P: '#fff6dc', l: '#d4501c', S: '#e2c99a', o: '#a83c18', O: '#ff8a2b' };
export const PAGE = ['PPPPPPP', 'PkkkkPP', 'PPPPPPP', 'PkkkPPP', 'PPPPPPP', 'PkkkkkP', 'PPPPPPS', 'PPPPPSS'];
export const MUG = ['.kkkk..', 'wwwwww.', 'wwrrwwo', 'wwrrw.o', 'wwwwwwo', '.wwww..'], MUG_PAINT = { k: '#5c2a1c', w: '#e6edff', r: '#ff8a2b', o: '#bcd0ff' };
export const BOOK = ['oooooooooooo.', 'oOOOOOOOOOOoP', 'oOffffffffOoP', 'oOfOOOOOOfOoP', 'oOfOffffOfOoP', 'oOfOOOOOOfOoP', 'oOffffffffOoP', 'oOOOOOOOOOOoP', 'ooooooooooooP', '.PPPPPPPPPPPP'], BOOK_PAINT = { o: '#a83c18', O: '#d4501c', f: '#ffd27a', P: '#fff6dc' };
export const OPEN = ['CPPPP.PPPPC', 'CPllPPPllPC', 'CPPPPPPPPPC', 'CPllPPPllPC', 'CCPPPPPPPCC', '..CCCCCCC..'], OPEN_PAINT = { C: '#d4501c', P: '#fff6dc', l: '#c98a5a' };
const Z = { 3: ['XXX', '.X.', 'XXX'], 5: ['XXXXX', '...X.', '..X..', '.X...', 'XXXXX'], 7: ['XXXXXXX', 'XXXXXXX', '....XX.', '...XX..', '.XX....', 'XXXXXXX', 'XXXXXXX'] };

const wood = (X, Y, l, r, top) => top === 1 ? '#86a9ff' : l === 1 ? '#7a2412' : r === 1 ? '#4a78ea' : '#16307f';
export function stool({ box }, x, base) { for (const a of [-5, 6]) box(x + a, base - 11, 3, 11, wood); box(x - 4, base - 5, 12, 2, '#0e1f52'); box(x - 7, base - 13, 18, 3, (X, Y, l, r, top) => top === 1 ? '#bcd0ff' : l === 1 ? '#a83c18' : r === 1 ? '#86a9ff' : '#2f5fd0'); }
export function metal({ box }, x, y, heat, wide = 11) { box(x, y, wide, 3, (X, Y, l, r, top) => heat > .8 ? (top === 1 ? '#fff6dc' : '#ffd27a') : heat > .35 ? (top === 1 ? '#ffd27a' : '#ff8a2b') : top === 1 ? '#d4501c' : '#7a2412', { id: 5, gap: '#040817' }); }
/** heat: how hot the metal on it is, or null for none. resting: his hammer is leaning against it. */
export function anvil(art, x, y, heat, resting) {
  const { poly, box, bar } = art, me = { id: 5, gap: '#040817' }, steel = (X, Y, l, r, top, low) => top === 1 ? (X < x + 2 ? '#ffd27a' : '#e6edff') : l === 1 ? '#ff8a2b' : top === 2 ? '#86a9ff' : low === 1 ? '#0e1f52' : '#2f5fd0';
  if (resting) { bar(x + 17, y - 1, x + 12, y - 19, 1, 1, () => '#7a2412', me); box(x + 11, y - 6, 13, 6, (X, Y, l, r, top, low) => l === 1 ? '#ffb35c' : top === 1 || r === 1 ? '#e6edff' : low < 3 ? '#1c3e95' : '#4a78ea', me); }
  poly([[x - 7, y - 9], [x + 8, y - 9], [x + 9, y], [x - 8, y]], (X, Y, l, r, top) => top === 1 ? '#d4501c' : l < 3 ? '#a83c18' : r === 1 ? '#2a5fe2' : (X - x + 90) % 4 === 0 ? '#240c10' : '#4a1c1c', me);
  poly([[x - 6, y - 9], [x - 6, y - 11], [x - 3, y - 13], [x - 3, y - 15], [x + 4, y - 15], [x + 4, y - 13], [x + 7, y - 11], [x + 7, y - 9]], steel, me); poly([[x - 16, y - 19], [x + 12, y - 19], [x + 12, y - 16], [x + 7, y - 14], [x - 6, y - 14], [x - 11, y - 16]], steel, me);
  if (heat !== null) metal(art, x - 6, y - 22, heat);
}
export function bucket({ poly, oval, bar }, x, base) { bar(x - 6, base - 11, x, base - 17, .6, .6, () => '#86a9ff'); bar(x + 6, base - 11, x, base - 17, .6, .6, () => '#86a9ff'); poly([[x - 7, base - 11], [x + 7, base - 11], [x + 5, base], [x - 5, base]], (X, Y, l, r, top, low) => l === 1 ? '#d4501c' : r === 1 ? '#86a9ff' : (Y - base + 30) % 5 === 0 ? '#86a9ff' : '#1c3e95'); oval(x, base - 11, 7, 1.6, () => '#5b8aff'); }

/** Snoring: letters that grow as they drift up and away. */
export function snore({ rows }, t, x, y) { for (let i = 0; i < 3; i++) { const age = (t * .42 + i / 3) % 1, size = age < .3 ? 3 : age < .65 ? 5 : 7; if (age < .92) rows(Math.round(x + age * 17 + Math.sin(age * 8) * 2.5), Math.round(y - age * 25), Z[size], { X: age < .3 ? '#86a9ff' : age < .65 ? '#bcd0ff' : '#ffffff' }, 0); } }
/** The bubble at his nose. size runs from 0 to 1. */
export function snot({ oval, put }, x, y, size) { const r = 1 + size * 3.6; oval(x - r, y, r, r, (X, Y, l, rr, top, low) => l === 1 || rr === 1 || top === 1 || low === 1 ? '#bcd0ff' : '#1c3e95', { id: 0 }); put(x - r * 1.4, y - r * .5, '#ffffff'); }
export function shout({ rows }, x, y) { rows(Math.round(x), Math.round(y), ['XXX', 'XXX', 'XXX', 'XXX', '.X.', '...', '.X.', '.X.'], { X: '#ffd27a' }, 0); }
export function drops({ put }, t, x, y, wide, colour = '#bcd0ff') { for (let i = 0; i < 7; i++) { const age = (t * 1.3 + i / 7) % 1, X = x + Math.sin(i * 2.4) * wide * (.4 + age * .8), Y = y - 5 * Math.sin(age * 3) + age * age * 17; put(X, Y, colour); put(X, Y - 1, colour); } }

/** The strike's sparks, `since` seconds after it. */
export function sparks({ put }, since, seed, x0, base) {
if (since < 0 || since > .75) return;
  for (let i = 0; i < 20; i++) { const a = -Math.PI * (.08 + noise(i, seed) * .84), v = 22 + noise(i, seed + 3) * 54, life = .3 + noise(i, seed + 5) * .45; if (since > life) continue; const x = x0 + Math.cos(a) * v * since, y = base - 22 + Math.sin(a) * v * since + 90 * since * since; if (y > base + 3) continue; const c = FIRE[5 - Math.min(3, Math.floor(since / life * 4))]; put(x, y, c); if (since < life * .5) put(x - Math.cos(a), y - Math.sin(a), c); }
  if (since < .09) for (let y = -6; y <= 6; y++) for (let x = -8; x <= 8; x++) if (Math.abs(x) * .7 + Math.abs(y) < 5 - since * 30) put(x0 + x, base - 21 + y, Math.abs(x) + Math.abs(y) < 3 ? '#ffffff' : '#ffd27a');
}

/** The loading sign over his head. */
export function loading({ rows, put, shape }, t, x, y) {
  rows(x - 2, y - 2, ['.oo.', 'oooo', 'oooo', '.oo.'], { o: '#bcd0ff' }); rows(x + 2, y - 7, ['.oo.', 'oooo', 'oooo', '.oo.'], { o: '#e6edff' });
  const cx = x + 8, cy = y - 20; shape((a, b) => Math.max(0, Math.abs(a - cx) - 9) ** 2 + Math.max(0, Math.abs(b - cy) - 5) ** 2 <= 30, [cx - 15, cy - 11, cx + 15, cy + 11], (a, b, l, r, top) => top === 1 ? '#ffffff' : '#e6edff', { id: 0 });
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 - Math.PI / 2, late = ((i - Math.floor(t * 9)) % 8 + 8) % 8, c = ['#bcd0ff', '#bcd0ff', '#bcd0ff', '#86a9ff', '#86a9ff', '#4a78ea', '#d4501c', '#ff8a2b'][late], X = Math.round(cx + Math.cos(a) * 6.6), Y = Math.round(cy + Math.sin(a) * 6.6); for (let p = 0; p < 9; p++) put(X - 1 + p % 3, Y - 1 + Math.floor(p / 3), c); }
}
