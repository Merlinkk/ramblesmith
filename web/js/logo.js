// His shop sign: a hot speech bubble on an anvil, and the name, hung from the top of the page on two chains. Drawn on the same squares as everything else.
import { clamp, noise, sheet } from './pixels.js';

const LETTERS = {
  R: ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X.X..', 'X..X.', 'X...X'], a: ['....', '....', 'XXX.', '...X', '.XXX', 'X..X', '.XXX'], m: ['.....', '.....', 'XXXX.', 'X.X.X', 'X.X.X', 'X.X.X', 'X.X.X'], b: ['X...', 'X...', 'XXX.', 'X..X', 'X..X', 'X..X', 'XXX.'], l: ['XX.', '.X.', '.X.', '.X.', '.X.', '.X.', 'XXX'],
  e: ['....', '....', '.XX.', 'X..X', 'XXXX', 'X...', '.XXX'], s: ['....', '....', '.XXX', 'X...', '.XX.', '...X', 'XXX.'], i: ['.X.', '...', 'XX.', '.X.', '.X.', '.X.', 'XXX'], t: ['...', '.X.', 'XXX', '.X.', '.X.', '.X.', '..X'], h: ['X...', 'X...', 'XXX.', 'X..X', 'X..X', 'X..X', 'X..X'],
};
const BUBBLE = ['...aaaaaaaaaa...', '..abbbbbbbbbbc..', '..abbkbbkbbkbc..', '..abbbbbbbbbbc..', '...cccbbccccc...', '......bc........'], ANVIL = ['wwwwwwwwwwwwwww.', 'lmmmmmmmmmmmmmn.', '.lmmmmmmmmmmn...', '....lmmmmn......', '.....lmmn.......', '....lmmmmn......', '...lmmmmmmn.....', '...nnnnnnnn.....'];
const STEEL = { w: '#e6edff', l: '#86a9ff', m: '#4a78ea', n: '#1c3e95' }, WARM = { a: '#ffd27a', b: '#ff8a2b', c: '#a83c18', k: '#3a120c' }, HOT = { a: '#fff6dc', b: '#ffd27a', c: '#ff8a2b', k: '#7a2412' };
const COLD = ['#e6edff', '#e6edff', '#bcd0ff', '#bcd0ff', '#86a9ff', '#86a9ff', '#5b8aff'], FIRE = ['#ffd27a', '#ffd27a', '#ffb35c', '#ff8a2b', '#ff8a2b', '#f06a22', '#d4501c'];
export const MARK = { wide: 16, tall: 13 };

/** The bubble on its anvil. heat runs from 0 to 1, press is how squashed the bubble is, and talk moves its dots. */
export function mark(art, x, y, { heat = 0, press = 0, talk = 0 } = {}) {
  art.rows(x, y + 5, ANVIL, STEEL); const paint = heat > .5 ? HOT : heat > .2 ? { ...WARM, b: '#ffb35c' } : WARM;
  art.rows(x, y + press, press ? BUBBLE.filter((_, i) => i !== 3) : BUBBLE, paint); if (talk) for (let i = 0; i < 3; i++) if (Math.sin(talk * 9 - i * 1.1) > .35) { art.put(x + 5 + i * 3, y + 2, paint.b); art.put(x + 5 + i * 3, y + 1, paint.k); }
}
export function name(art, x, y) { [...'Ramblesmith'].forEach((c, i) => { const rows = LETTERS[c]; rows.forEach((row, j) => [...row].forEach((on, k) => on === 'X' && art.put(x + k, y + j, (i < 6 ? COLD : FIRE)[j]))); x += rows[0].length + 1; }); return x; }
