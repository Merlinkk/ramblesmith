// The smith. He is drawn in parts and moved by poses, so every action shares the same body.
import { bayer, clamp, ease, mix } from './pixels.js';

export const K = 1.08; // his size
const Q = K / 1.3;
export const ARM = 17.6; // shoulder to fist, held out straight

const INK = '#0a1230';
const skin = (x, y, l, r) => l === 1 ? '#ffe3b0' : r < 3 ? '#c4622f' : '#f7a663';
const hair = (x, y, l, r, top) => l === 1 ? '#ffd27a' : r === 1 ? '#bcd0ff' : l < 4 || top === 1 ? '#ff8a2b' : '#d4501c';

/**
 * Draws him once. Places are in his own units: x runs backwards from his face, y runs up from the floor, and he faces left when dir is 1.
 * feet, knees: [far, near]. near, far: hands, as { at: [x, y] } from his body or { to: [x, y] } on the sheet. The elbows work themselves out.
 */
export function drawSmith(art, base, glow, pose) {
  const { poly, oval, bar, rows, put } = art, { x: ox, dir = 1, lean = 0, dip = 0, dy = 0, breath = 0, nod = 0, up = 0, ear = 0, eye = 'open', gaze = 0, sway = 0, feet = [[5, 0], [-6, 0]], knees, near, far, carry, tilt, armBehind, grip = 15, soot = false } = pose;
  const me = { id: 7, gap: '#040817' };
  const at = (a, b, k = 1) => [ox + dir * (a - lean * k) * K, base + (b + dy + (dip + breath) * k) * K], pts = (list, k) => list.map(([a, b]) => at(a, b, k)), floor = (a, b) => [ox + dir * a * K, base + b * K];
  // Blue cloth: fire on the edge that faces the forge, moonlight on the other.
  const cloth = (dark, light) => (x, y, l, r, top) => l === 1 ? '#ff8a2b' : l === 2 && bayer(x, y) < .55 * glow ? '#b3441c' : r === 1 ? '#bcd0ff' : top === 1 ? '#86a9ff' : r === 2 ? '#4a78ea' : l < 6 ? light : dark;
  const place = hand => hand.to ?? at(...hand.at);

  // An elbow points back and the forearm folds forwards, always. The one exception is a hand wound up behind his head, where the elbow swings out and round.
  function arm(from, hand, colours) {
    const H = place(hand), high = clamp((at(...from)[1] - H[1]) / K / 14), S = at(from[0], from[1] - high * 2.5), d = Math.hypot(H[0] - S[0], H[1] - S[1]) || 1, reach = ARM / 2 * K;
    const wound = clamp((H[0] - S[0]) * dir / K / 13) * clamp((S[1] - H[1]) / K / 9), out = Math.sqrt(Math.max(0, reach * reach - (d / 2) ** 2)) * (wound * 2 - 1) * dir;
    const E = [(S[0] + H[0]) / 2 - (H[1] - S[1]) / d * out, (S[1] + H[1]) / 2 + (H[0] - S[0]) / d * out];
    bar(...S, ...E, 4.6 * Q, 3.9 * Q, cloth(...colours), me); bar(...E, ...H, 3.4 * Q, 2.9 * Q, skin, me); oval(...H, 3.6 * Q, 3.4 * Q, skin, me); return [S, E, H];
  }
  const joints = {};
  function hammer() {
    const H = place(near), a = tilt * Math.PI / 180, hx = Math.cos(a) * dir, hy = Math.sin(a), end = [H[0] + hx * grip, H[1] + hy * grip], side = [-hy, hx];
    bar(H[0] - hx * 3, H[1] - hy * 3, ...end, 1, 1, (x, y, l) => l === 1 ? '#d4501c' : '#7a2412', me);
    poly([[-3.4, -6.4], [3.4, -6.4], [3.4, 6.4], [-3.4, 6.4]].map(([p, q]) => [end[0] + hx * p + side[0] * q, end[1] + hy * p + side[1] * q]), (x, y, l, r, top, low) => l === 1 ? '#ffb35c' : top === 1 || r === 1 ? '#e6edff' : low < 3 ? '#1c3e95' : '#4a78ea', me);
  }
  const nearArm = () => { if (tilt !== undefined) hammer(); joints.near = arm([3, -29], near, ['#1c3e95', '#1f4ab8']); };

  feet.forEach(([fx, fy], i) => { // far leg first
    const hip = at(i ? -2.4 : 4.6, -14.5, 0), foot = floor(fx + 1, fy - 4), knee = knees ? floor(...knees[i]) : [(hip[0] + foot[0]) / 2 - dir * Math.max(.6, 2.4 - Math.abs(fy)) * .6, (hip[1] + foot[1]) / 2], tones = i ? ['#16307f', '#1c3e95'] : ['#0e1f52', '#16307f'];
    bar(...hip, ...knee, 4.1 * K, 3.6 * K, cloth(...tones), me); bar(...knee, ...foot, 3.6 * K, 3 * K, cloth(...tones), me);
    poly([[fx - 1.6, fy - 5], [fx + 4.2, fy - 5], [fx + 4.4, fy], [fx - 5.6, fy], [fx - 5, fy - 2.6]].map(p => floor(...p)), (X, Y, l, r, top, low) => low === 1 ? '#0a1436' : l === 1 ? '#d4501c' : top === 1 ? '#4a78ea' : r === 1 ? '#5b8aff' : '#16307f', me);
  });
  if (far) joints.far = arm([-3, -28], far, ['#16307f', '#1c3e95']); // behind his body, so it only shows where it reaches past him
  poly([...pts([[-6, -14], [8, -14]], .15), ...pts([[9.5, -21]], .5), ...pts([[8, -29], [4, -33], [-3, -33], [-6, -28]], 1), ...pts([[-7, -20]], .5)], cloth('#16307f', '#1f4ab8'), me);
  const hem = knees ? -11 : -9;
  poly([...pts([[-3, -31], [0, -31]], 1), ...pts([[1, -20]], .5), ...pts([[2, hem], [knees ? -9.5 : -8, hem]], .1), ...pts([[-7.5, -20]], .5), ...pts([[-6, -27]], 1)], (x, y, l, r, top, b) => l === 1 ? '#ffb35c' : l === 2 ? '#d4501c' : r === 1 && dir < 0 ? '#bcd0ff' : b === 1 ? '#3a120c' : '#8a2f14', me);
  bar(...at(-7, -17, .4), ...at(9, -17, .4), .9, .9, () => '#3a120c', me); poly(pts([[9, -18], [13, -20], [12, -16]], .4), () => '#a83c18', me); poly(pts([[9, -17], [13, -13], [10, -13]], .4), () => '#7a2412', me);
  if (carry?.under) carry.under(place, at, art);
  if (armBehind) nearArm();

  // Head. nod sinks it, up lifts his chin.
  const head = (a, b) => at(a - nod * 1.5 + up * 1.2 * (b + 39) / -9, b + nod * 3 - up * .8 + up * a * .12), H2 = list => list.map(([a, b]) => head(a, b));
  oval(...head(6.5, -45), 4.3 * Q, 4 * Q, hair, me); oval(...head(0, -39), 9 * Q, 9 * Q, skin, me);
  poly(H2([[-6.5, -42], [-5, -46], [0, -47.5], [6, -45], [8, -39], [6, -34], [3, -35], [3.5, -40], [0, -43]]), (x, y, l, r, top) => top === 1 ? '#ff8a2b' : l === 1 && dir < 0 ? '#ff8a2b' : r === 1 ? '#86a9ff' : '#a83c18', me);
  poly(H2([[2.5, -39], [10.5 + ear, -43 - ear * 2.6], [7, -36], [3, -35.5]]), (x, y, l, r, top) => top === 1 ? '#f7a663' : '#c4622f', me);
  poly(H2([[-6, -40], [-10, -37.6], [-10, -36], [-6, -35]]), (x, y, l, r, top) => top === 1 || l === 1 ? '#ffe3b0' : '#e8894a', me);
  poly([...H2([[-8, -36], [-4, -34.5], [3, -35], [5, -32]]), ...pts([[3, -26], [-1 + sway * .4, -20], [-5 + sway, -14.5], [-7.5 + sway, -16], [-10 + sway * .7, -22], [-11, -29]], .9)], (x, y, l, r) => l === 1 ? '#ffd27a' : l < 4 && (x + y * 2) % 5 ? '#ff8a2b' : r === 1 ? (dir < 0 ? '#ffb35c' : '#7a2412') : (x * 2 + y) % 7 === 0 ? '#a83c18' : '#d4501c', me);
  const tip = at(-6 + sway * 1.2, -14.5, .9).map(Math.round); rows(tip[0] - 1, tip[1] - 1, ['ggg', 'ooo', '.o.', '.o.'], { g: '#fff6dc', o: '#d4501c' }, 7);
  poly(H2([[-9.5, -35.5], [-5, -36], [-1, -34], [-3, -32.6], [-9, -33]]), (x, y, l, r, top) => top === 1 ? '#ffd27a' : '#ff8a2b', me);
  const [gx, gy] = head(-4.6, -39.4).map(Math.round), paint = { k: INK, w: '#ffffff', L: '#ffe7b0', p: INK, s: '#c4622f' };
  const pupil = gaze > .4 ? 'kLLLpk' : gaze > -.4 ? 'kLLpLk' : 'kLpLLk', eyes = { open: ['kwLLLk', pupil, pupil, 'kLLLLk'], half: ['kssssk', 'kssssk', pupil, 'kLLLLk'], shut: ['kssssk', 'kssssk', 'kppppk', 'kssssk'], up: ['kLpLLk', 'kLpLLk', 'kLLLLk', 'kLLLLk'], wide: ['kwwwwk', 'kwppwk', 'kwppwk', 'kwwwwk'] }[eye];
  const flip = row => dir > 0 ? row : [...row].reverse().join('');
  rows(gx - (dir > 0 ? 3 : 2), gy - 2, ['.kkkk.', ...eyes, '.kkkk.'].map(flip), paint, 7); for (let i = 3; i < 8; i++) put(gx + dir * i, gy, INK);
  const brow = eye === 'up' || up > .5 ? -1.4 : 0; bar(...head(-8.4, -43.6 + brow), ...head(-2.6, -44.4 + brow), .8, 1, () => '#7a2412');
  if (carry?.over) carry.over(place, at, art);
  if (soot) { for (const [a, b] of [[-1, -36], [0, -37], [3, -37.5], [-7, -34], [1, -42]]) put(...head(a, b), '#3a120c'); for (const [a, b] of [[-4, -22], [-3, -21], [-1, -24], [-5, -15], [-2, -13], [4, -26], [6, -20]]) put(...at(a, b), '#1a0b0c'); for (const [a, b] of [[-3, -49], [2, -50.5], [9, -48]]) bar(...head(a, b + 3), ...head(a - 1, b), .7, .5, () => '#a83c18', me); }
  if (near && !armBehind) nearArm();
  if (carry?.top) carry.top(place, at, art);
  return { ear: head(9, -42), mouth: head(-9, -35), nose: head(-10, -37), crown: head(0, -50), near: near ? place(near) : null, far: far ? place(far) : null, joints };
}

/** A spot on the sheet, in his own units, for a hand that has to touch something. `spot` is [x, height above the floor as a negative]. */
const local = ({ x, dir = 1, lean = 0, dip = 0, dy = 0, breath = 0 }, [X, Y]) => [(X - x) / (dir * K) + lean, Y / K - dy - dip - breath];
/** Arms hanging loose. */
const HANG = { near: { at: [.5, -13] }, far: { at: [-5, -13] } };
const STANDING = [[4.4, -9.4], [-4.6, -9.4]];
/** Somewhere between two poses. */
export function blend(a, b, k) {
  if (k <= 0) return a; if (k >= 1) return b; const n = key => mix(a[key] ?? 0, b[key] ?? 0, k), pair = (p, q) => [mix(p[0], q[0], k), mix(p[1], q[1], k)], hand = (p, q) => p && q ? { at: pair(p.at, q.at) } : k < .5 ? p : q, late = k < .5 ? a : b;
  const seated = a.knees || b.knees; return { ...late, x: mix(a.x, b.x, k), ...Object.fromEntries(['lean', 'dip', 'dy', 'breath', 'nod', 'up', 'ear', 'sway'].map(key => [key, n(key)])), feet: [0, 1].map(i => pair((a.feet ?? [[5, 0], [-6, 0]])[i], (b.feet ?? [[5, 0], [-6, 0]])[i])), ...(seated && { knees: [0, 1].map(i => pair((a.knees ?? STANDING)[i], (b.knees ?? STANDING)[i])) }), near: hand(a.near, b.near), far: hand(a.far, b.far), grip: mix(a.grip ?? 15, b.grip ?? 15, k), ...(a.tilt !== undefined && b.tilt !== undefined && { tilt: mix(a.tilt, b.tilt, k) }) };
}

/** The strike: swing 0 is the hammer held high, 1 is on the anvil. */
export function strike(x, swing, breath, nod, tongs) {
  const turn = mix(-42, -214, swing) * Math.PI / 180, lean = swing * 3.2, dip = swing * 1.4;
  return { x, lean, dip, breath, nod, sway: (swing - .5) * 2.2, eye: nod > .9 ? 'shut' : nod > .45 ? 'half' : 'open', gaze: -1, near: { at: [3 + Math.cos(turn) * 15.2, -29 + Math.sin(turn) * 15.2] }, tilt: mix(-64, -181, swing), armBehind: swing < .58, far: { at: local({ x, lean, dip, breath }, tongs) } };
}
/** One step of a walk. `far` is how many squares he has walked. */
export function walk(x, dir, gone, carry) {
  const p = gone * .27, s = Math.sin(p), c = Math.cos(p);
  return { x, dir, lean: 1.4, dy: -Math.abs(c) * 1, sway: -s * .8, eye: 'half', gaze: -1, feet: [[-1 - s * 7, -Math.max(0, c) * 3], [-1 + s * 7, -Math.max(0, -c) * 3]], near: { at: [2 - s * 5, -16 - Math.abs(s)] }, far: { at: [-3 + s * 5, -16 - Math.abs(s)] }, carry };
}
export const SEAT = { dy: 2.6, knees: [[-5, -12.4], [-9, -11.4]] };
/** Chin on his fist, taking it in. `voice` is how loud they are, 0 to 1. */
export function listen(x, t, voice) {
  const beat = Math.sin(t * 5.5) * .5 + .5;
  return { ...SEAT, x, lean: 2.2 + voice * 1.6, breath: Math.sin(t * 1.8) * .35, nod: .1 + voice * beat * .55, up: .2, ear: .4 + voice * 1.4, eye: Math.sin(t * .7) > .93 ? 'half' : 'open', gaze: -1, feet: [[-4, 0], [-9 + Math.sin(t * 1.4) * .8, 0]], near: { at: [-7.5, -31 + voice * beat * 1.4] }, far: { at: [-9, -14] } };
}
/** Looking up, tapping his chin, working out what they said. */
export function think(x, t) {
  const tap = Math.max(0, Math.sin(t * 7)) * 1.2;
  return { ...SEAT, x, lean: -.4, breath: Math.sin(t * 1.8) * .35, up: 1, eye: Math.sin(t * .9) > .6 ? 'shut' : 'up', gaze: -1, feet: [[-4, 0], [-9, -Math.max(0, Math.sin(t * 7)) * 1.4]], near: { at: [-8 - tap * .4, -31.5 + tap] }, far: { at: [-4, -17] } };
}
/** Reading his own book while they check the words. */
export function read(x, t, look) {
  const turn = (t % 3.4) / 3.4, flip = turn > .86 ? Math.sin((turn - .86) / .14 * Math.PI) : 0;
  return { ...SEAT, x, lean: 1.2, breath: Math.sin(t * 1.6) * .4, nod: look ? 0 : .28, eye: look ? 'open' : 'half', gaze: look ? 0 : -1, feet: [[-4, 0], [-9 + Math.sin(t * 2.4) * 2.2, -Math.abs(Math.sin(t * 2.4)) * 1.2]], near: { at: [-12 + flip * 4, -23 - flip * 3] }, far: { at: [-14, -22] }, carry: { under: (place, at, { rows }) => { const [a, b] = at(-16, -29).map(Math.round); rows(a, b, flip > .3 ? ['..CP...', '.CPPP..', 'CPPPPP.', 'CPPPP..', 'CPPP...', 'CPP....'] : ['CPP....', 'CPPP...', 'CPlPP..', 'CPPlP..', 'CCPPP..', '..CC...'], { C: '#d4501c', P: '#fff6dc', l: '#ffb35c' }, 7); } } };
}
/** Arms up, ready to catch. */
export function reach(x, t) {
  const hop = Math.abs(Math.sin(t * 6)) * 1.1;
  return { x, up: 1, dy: -hop * .5, eye: 'up', gaze: -1, sway: Math.sin(t * 6) * .4, feet: [[6, 0], [-6, 0]], near: { at: [-5, -47 - hop] }, far: { at: [-10, -44.5 - hop] } };
}
/** Holding the scroll out to read it. */
export function inspect(x, t, k) {
  return { x, lean: .6, breath: Math.sin(t * 2) * .4, nod: .25 + .2 * Math.sin(k * 9), eye: 'open', gaze: -1, near: { at: [-11, -26] }, far: { at: [-14, -25] } };
}
/** The throw. k runs from 0 (wound up) to 1 (let go and followed through). */
export function lob(x, k) {
  const wind = clamp(k / .45), go = ease(clamp((k - .45) / .3)), turn = (mix(150, 330, wind) - go * 150) * Math.PI / 180;
  return { x, lean: mix(-1.6 * wind, 4, go), dip: go * 1.2, eye: 'open', gaze: -1, sway: go * 2 - 1, feet: [[6, 0], [-6 - go * 2, 0]], near: { at: [2 + Math.cos(turn) * 14, -29 + Math.sin(turn) * 14] }, far: { at: [-9, -22 + go * 4] }, armBehind: k < .55 };
}
/** Wiping his forehead: brow to temple, a flick to shake it off, and back. `tired` is how hard he's breathing, 0 to 1. */
export function wipe(x, t, tired = 0) {
  const p = t / 1.9 % 1, stops = [[0, -7.5, -41], [.42, .5, -42.5], [.6, -9, -30], [.72, -9.5, -28], [1, -7.5, -41]], i = stops.findIndex(s => s[0] > p) - 1, [a, b] = [stops[i], stops[i + 1]], k = ease((p - a[0]) / (b[0] - a[0]));
  return { ...HANG, x, breath: Math.sin(t * (2 + tired * 3)) * (.5 + tired * .7), lean: tired * 1.2, up: p < .5 ? .35 : 0, eye: p < .52 ? 'shut' : 'half', gaze: -1, near: { at: [mix(a[1], b[1], k), mix(a[2], b[2], k)] } };
}
/** Hammer on his shoulder, looking at whoever poked him. */
export function stare(x, t, gaze) {
  return { x, breath: Math.sin(t * 2.2) * .4, eye: 'half', gaze, near: { at: [-3.5, -26] }, tilt: -36, far: { at: [-6, -15] } };
}
/** Slumped over his hammer, hands on top of it. depth: how far gone he is, 0 to 1. */
export function slump(x, breath, depth) {
  return { x, lean: 2.6 + depth * 3.2, dip: depth * 4.2 + breath, nod: depth * 2.6, sway: breath * .6, eye: depth > .8 ? 'shut' : 'half', gaze: -1, feet: [[6, 0], [-3, 0]], near: { at: [-9, -23 - depth * 1.2 - breath] }, far: { at: [-10.5, -24 - depth * 1.2 - breath] }, tilt: 90, grip: 21 - depth * 3 };
}
/** Bolt upright. k runs from 0, the fright, to 1, settled. */
export function startle(x, k) {
  const hop = Math.sin(clamp(k / .35) * Math.PI) * 6; return { x, lean: -1.5, up: .5, dy: -hop, ear: 1.6, eye: 'wide', sway: Math.sin(k * 26) * (1 - k) * 1.6, feet: [[7, -hop * .9], [-8, -hop * .9]], near: { at: [-11, -27] }, far: { at: [-15, -35] }, tilt: 238 };
}
/** Standing about with a hand free. */
export function idle(x, t) { return { ...HANG, x, breath: Math.sin(t * 2) * .45, eye: 'open', gaze: -1 }; }
/** The hammer put down against the anvil, or picked back up. */
export function lay(x, spot) { const lean = 5.4, dip = 2.4; return { x, lean, dip, nod: .5, eye: 'half', gaze: -1, near: { at: local({ x, lean, dip }, spot) }, far: { at: [.5, -14] }, tilt: 86 }; }
