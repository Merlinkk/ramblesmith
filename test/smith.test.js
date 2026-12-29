// His arms: every moment of every move, checked for the things that make a drawn arm look broken.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MOVES } from '../web/js/moves.js';
import { sheet } from '../web/js/pixels.js';
import { ARM, drawSmith, K } from '../web/js/smith.js';

const art = sheet(120, 104), FPS = 30, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) / K;
const frames = m => Array.from({ length: Math.floor(m.secs * FPS) }, (_, i) => { const s = i / FPS, { pose } = m.step(s, { x: 72, anvil: 40, stool: 72, base: 90, t: s }); return { s, dir: pose.dir ?? 1, joints: drawSmith(art, 90, 1, pose).joints }; });
const morning = MOVES.find(m => m.id === 'morning'), poked = { ...morning, id: 'morning, poked', step: (s, L) => morning.step(s, { ...L, poke: Math.min(1, s) }) };
const all = [...MOVES, poked].map(m => [m, frames(m)]);
const each = check => { const bad = []; for (const [m, list] of all) list.forEach((f, i) => { for (const side of ['near', 'far']) if (f.joints[side]) { const wrong = check(f.joints[side], f, list[i - 1]?.joints[side], m); if (wrong) bad.push(`${m.id} ${side} at ${f.s.toFixed(2)}s: ${wrong}`); } }); assert.deepEqual(bad.slice(0, 12), [], `${bad.length} bad moments`); };

test('his arms never stretch', () => each(([S, , H]) => far(S, H) > ARM * 1.06 && `reaches ${far(S, H).toFixed(1)} of ${ARM}`));

test('his forearms fold forwards, not backwards', () => each(([S, E, H], { dir }) => {
  const wound = (H[0] - S[0]) * dir > 0 && H[1] < S[1]; if (wound) return false; // a hand behind his head may go round the outside
  const fold = ((E[0] - S[0]) * (H[1] - E[1]) - (E[1] - S[1]) * (H[0] - E[0])) * dir / K ** 2; return fold < -1 && `folds back by ${fold.toFixed(1)}`;
}));

test('his hands and elbows never jump', () => each(([, E, H], { s }, before, m) => {
  if (!before || m.id === 'hammer' || (m.id === 'sleep' && s > 7.6 && s < 8)) return false; // a hammer blow and a fright are meant to be sudden, and letting go of a throw is quick
  const jump = Math.max(far(E, before[1]), far(H, before[2])); return jump > (['bin', 'throw', 'toss'].includes(m.id) ? 8 : 6.5) && `jumps ${jump.toFixed(1)}`;
}));
