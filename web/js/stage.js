// One flat glowing floor: bin, forge, anvil and smith on the left, his stool, table and bookshelf on the right.
// The page tells him what's happening with act(), and the scene plays it out.
import { bayer, clamp, DEEP, ease, FIRE, mix, noise, sheet, tone, wave } from './pixels.js';
import { BEAT, BREAKS, move } from './moves.js';
import { anvil, BALL, bucket, loading, metal, PAPER, SCROLL, SCROLL_PAINT, sparks, stool } from './props.js';
import { drawSmith, K, walk } from './smith.js';

const H = 150, HORIZON = 84, BASE = 114, SPEED = 36;
const WIDE = { W: 480, bin: 92, forge: 146, anvil: 192, smith: 224, stool: 266, table: 296, shelf: 362 }, NARROW = { W: 180, bin: 164, forge: 21, anvil: 62, smith: 93, stool: 116, table: 134, shelf: null };

const COVERS = [['#1f4ab8', '#4a78ea'], ['#a83c18', '#ff8a2b'], ['#86a9ff', '#e6edff'], ['#16307f', '#2a5fe2'], ['#2f5fd0', '#86a9ff'], ['#7a2412', '#d4501c'], ['#bcd0ff', '#ffffff'], ['#11265b', '#1c3e95']];
const LETTERS = [['XX.', '.XX', 'XXX'], ['XXX', 'X.X', 'XXX'], ['.X.', 'XXX', '.X.'], ['X.X', 'XX.', 'X.X'], ['XX.', 'X.X', 'XX.'], ['XXX', 'X..', 'XXX'], ['X..', 'X..', 'XXX']];

export function forgeStage(narrow = false) {
  const L = narrow ? NARROW : WIDE, W = L.W, art = sheet(W, H), { data, ink, who, put, shape, poly, box, bar, rows } = art, middle = narrow ? 90 : 240;
  const edge = x => ease(clamp((W / 2 - Math.abs(x + .5 - W / 2)) / (narrow ? 26 : 130)));
  const CELL = 50, wires = [], lines = new Float32Array(W * H);
  for (let k = 0; k < 40; k++) { const y = Math.round(HORIZON + (H - HORIZON + 6) / (1 + k * .5)); if (y < H && (!wires.length || wires.at(-1) - y >= 2)) wires.push(y); }
  const wire = wires.reduce((a, b) => Math.abs(b - BASE - 5) < Math.abs(a - BASE - 5) ? b : a); // the grid line just in front of his feet
  const across = (x, y) => (x + .5 - middle) * (H - HORIZON + 6) / Math.max(.5, y - HORIZON) / CELL, back = (n, y) => middle + n * CELL * (y - HORIZON) / (H - HORIZON + 6);
  let still = null, now = 0, voice = 0, struck = -9, strikes = 0, seed = 0, flared = -9, binned = -9, dim = 0, free = false, poked = -9, todo = [], bag = [], hover = null, look = null, chill = 0, blasted = -9, sooty = false;
  const mode = { name: 'work', from: 0, x: L.smith, goal: L.smith, start: L.smith, dir: 1, move: null }, warmth = new Map(); // warmth: how lit up each thing is, 0 to 1

  // The books on the shelf keep their places, so a hand can find them.
  const books = [];
  if (L.shelf !== null) for (let s = 0; s < 4; s++) for (let a = L.shelf + 4, i = 0; a < L.shelf + 42; i++) {
    const wide = 2 + Math.floor(noise(i, s + 3) * 3), tall = 7 + Math.floor(noise(i, s + 7) * 4), n = noise(i + 1, s + 11), real = s === 1 && i === 3;
    if (a + (real ? 5 : wide) > L.shelf + 44) break; if (!real && (n > .93 || (s === 1 && i === 6))) { a += 4; continue; } // a gap: somebody is reading that one
    const w = real ? 5 : wide; books.push({ id: `book-${s}-${i}`, x: a, wide: w, tall: real ? 11 : tall, foot: BASE - 62 + 15 + s * 14, paint: COVERS[Math.floor(n * 7.99)], real }); a += w + (noise(i, s) > .8 ? 1 : 0);
  }

  function backdrop() {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const side = edge(x), from = narrow ? 128 : 330, to = narrow ? 92 : 244, mid = mix(from, to, y / BASE), beam = clamp(1 - Math.abs(x - mid) / mix(16, 62, y / BASE)) * mix(.5, 1, y / BASE) * clamp(y / 26);
      if (y < HORIZON) { put(x, y, tone(DEEP, (beam * .5 + Math.exp(-(HORIZON - y) / 11) * .42) * side, x, y)); continue; }
      const near = (y - HORIZON) / (H - HORIZON), out = clamp((H - y) / 20), pool = Math.exp(-(((x - to) / (narrow ? 60 : 105)) ** 2) - (((y - BASE) / 15) ** 2)), n = across(x, y), on = Math.abs(n - Math.round(n)) * CELL * near < .5 || wires.includes(y);
      if (on) lines[y * W + x] = (.2 + near * .55 + pool * .34) * side * out;
      put(x, y, on ? tone(DEEP, lines[y * W + x], x, y) : tone(DEEP, (.1 + pool * .36 + Math.exp(-(y - HORIZON) / 5) * .26) * side * out, x, y));
    }
    for (let x = 0; x < W; x++) put(x, HORIZON, tone(['#000000', '#11265b', '#1c3e95', '#2a5fe2', '#5b8aff'], edge(x) * (1.05 - Math.abs(x - middle) / W), x, HORIZON));
    if (!narrow) for (let i = 0; i < 34; i++) { const x = Math.floor(noise(i) * W), y = Math.floor(noise(i, 3) * 66); if (edge(x) > .25 && !(y < 26 && Math.abs(x - middle) < 28)) put(x, y, i % 5 ? '#2a5fe2' : '#86a9ff'); }
    still = data.slice(); inks = ink.slice(); // the grid lines never change colour by themselves, so their colours are kept
  }

  // How near each square is to the fire, to the edge of the scene, and to his stool. None of it moves, so it's worked out once.
  let inks = null; const edges = Float64Array.from({ length: W }, (_, x) => edge(x)), heats = new Float64Array(W * H), rings = new Float64Array(W * H), fades = new Float64Array(W * H), HEATED = ['#1c3e95', '#a83c18', '#ff8a2b', '#ffd27a'], RIPPLE = ['#2a5fe2', '#5b8aff', '#bcd0ff', '#ffffff'];
  for (let y = HORIZON + 1; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, d = Math.hypot(x - L.stool, (y - BASE) * 2.6); heats[i] = Math.exp(-(((x - L.forge - 8) / 42) ** 2) - (((y - BASE - 1) / 13) ** 2)); rings[i] = d; fades[i] = Math.exp(-d / 150); }

  /** Reflections, fire on the floor, light running along the grid, and their voice rippling through it. */
  function floor(t, glow) {
    for (let y = BASE; y < BASE + 26; y++) for (let x = 0; x < W; x++) {
      const i = (2 * BASE - y - 1) * W + x, deep = (y - BASE) / 26; if (!who[i] || bayer(x, y) > .82 * (1 - deep)) continue;
      const from = i * 4, to = (y * W + x) * 4, dim = .5 - deep * .22; for (let c = 0; c < 3; c++) data[to + c] = data[from + c] * dim + (c === 2 ? 10 : 0);
    }
    const loudly = voice > .02;
    for (let y = voice < .02 ? Math.max(HORIZON + 1, BASE - 14) : HORIZON + 1; y < H; y++) for (let x = 0, i = y * W; x < W; x++, i++) {
      if (who[i]) continue; const l = lines[i], h = heats[i] * glow * edges[x];
      if (!l) { if (h * .8 > .05 && h * .8 > bayer(x, y) + .05) put(x, y, h > .8 ? '#a83c18' : '#5c1a10'); continue; }
      if (h > .16) { put(x, y, tone(HEATED, .22 + h * .8, x, y)); continue; }
      if (loudly) { const ring = Math.max(0, Math.sin(rings[i] * .11 - t * 8)) ** 3 * voice * fades[i]; if (ring > .06) { put(x, y, tone(RIPPLE, ring * 1.5 * edges[x], x, y)); continue; } }
      ink[i] = inks[i];
    }
    for (let i = 0; i < 7; i++) { // quiet blue lights, always travelling
      const p = (t * (.09 + noise(i, 1) * .07) + noise(i, 2)) % 1;
      if (i % 2) { const y = wires[1 + Math.floor(noise(i, 5) * 5)], x = p * W * 1.2 - W * .1; for (let k = 0; k < 14; k++) { const X = Math.round(x - k); if (X >= 0 && X < W && !who[y * W + X] && edge(X) > bayer(X, y)) put(X, y, k < 2 ? '#e6edff' : k < 6 ? '#86a9ff' : '#2a5fe2'); } }
      else { const n = Math.round((noise(i, 7) - .5) * (narrow ? 5 : 12)); for (let k = 0; k < 7; k++) { const y = Math.round(HORIZON + 2 + p * p * (H - HORIZON) - k), x = Math.round(back(n, y)); if (y > HORIZON && y < H && x >= 0 && x < W && !who[y * W + x] && edge(x) * clamp((H - y) / 16) > bayer(x, y)) put(x, y, k < 2 ? '#bcd0ff' : '#2a5fe2'); } }
    }
    const since = t - struck; if (since < 1.5) { // each strike sends a little of the story down the line to his table
      const x = mix(L.anvil, L.table + 14, ease(clamp(since / 1.05))); for (let k = 0; k < 26; k++) { const X = Math.round(x - k); if (since > 1.05 && k < (since - 1.05) * 60) continue; if (X > L.anvil && X < W && !who[wire * W + X]) { put(X, wire, k < 3 ? '#fff6dc' : k < 9 ? '#ffd27a' : k < 17 ? '#ff8a2b' : '#a83c18'); if (k < 3) { put(X, wire - 1, '#ff8a2b'); put(X, wire + 1, '#a83c18'); } } }
    }
  }

  /** No heat left: one great bang, a ring of light, bricks of fire everywhere, and then smoke. */
  function blast(t) {
    const b = t - blasted, cx = L.forge + 3, cy = BASE - 12; if (b < 0 || b > 3.4) return;
    if (b < .5) { const r = 8 + b * 190; for (let y = 0; y < BASE; y++) for (let x = Math.max(0, Math.floor(cx - r - 4)); x < Math.min(W, cx + r + 4); x++) { const d = Math.hypot(x - cx, (y - cy) * 1.15), f = 1 - b / .5; if (d < r * .62 && bayer(x, y) < f * 1.15 - d / r * .7) put(x, y, d < r * .25 ? '#ffffff' : d < r * .45 ? '#ffd27a' : '#ff8a2b'); else if (Math.abs(d - r) < 2.6 && bayer(x, y) < f) put(x, y, '#fff6dc'); } }
    for (let i = 0; i < 130; i++) { const a = -Math.PI * (.03 + noise(i, 71) * .94), v = 40 + noise(i, 72) * 150, life = .5 + noise(i, 73) * 1.1; if (b > life) continue; const x = cx + Math.cos(a) * v * b, y = cy + Math.sin(a) * v * b + 95 * b * b; if (y >= BASE) continue; const paint = FIRE[5 - Math.min(4, Math.floor(b / life * 5))]; put(x, y, paint); if (i % 3 === 0) { put(x + 1, y, paint); put(x, y + 1, paint); } }
    for (let i = 0; i < 26; i++) { const age = (b - .12 - noise(i, 81) * .5) / 2.4; if (age < 0 || age > 1) continue; const x = cx + (noise(i, 82) - .5) * (30 + age * 90), y = cy - 4 - age * (34 + noise(i, 83) * 70), size = 3 + age * 11; for (let p = -size; p <= size; p++) for (let q = -size; q <= size; q++) if (p * p + q * q < size * size && bayer(Math.round(x + p), Math.round(y + q)) > .3 + age * .72) put(x + p, y + q, age < .12 ? '#a83c18' : (p + q < -size * .4) ? '#2a5fe2' : age < .5 ? '#16307f' : '#11265b'); }
  }

  function forge(t, glow) {
    const cx = L.forge, by = BASE, brick = (x, y) => { const row = Math.floor((by - y) / 5); return (by - y) % 5 === 0 || (x + row * 5 + 500) % 10 === 0; };
    const cold = (x, y, l, r, top) => { const d = Math.hypot(x - cx - 2, y - by + 9), hot = clamp(1.25 - (d - 13) / 7 + (glow - 1) * .9) * glow; if (brick(x, y)) return hot > .4 ? '#3a120c' : '#040817'; if (hot > .25 && hot > bayer(x, y)) return hot > 1.5 ? '#ff8a2b' : hot > .85 ? '#d4501c' : '#7a2412'; return top === 1 || r === 1 ? '#86a9ff' : tone(['#0e1f52', '#16307f', '#1f4ab8'], .62 - (y - by + 36) / 46 + (x - cx) / 60, x, y, .5); };
    box(cx - 5, by - 47, 10, 20, cold); box(cx - 7, by - 49, 14, 4, (x, y, l, r, top) => top === 1 ? '#bcd0ff' : r === 1 ? '#86a9ff' : '#1f4ab8');
    shape((x, y) => y < by && ((x - cx) / 24) ** 2 + ((y - by) / 34) ** 2 <= 1, [cx - 24, by - 34, cx + 24, by], cold);
    const mouth = r => (x, y) => y < by && (y > by - 8 ? Math.abs(x - cx - 2) <= r : Math.hypot(x - cx - 2, y - by + 8) <= r);
    shape(mouth(13), [cx - 12, by - 22, cx + 16, by], (x, y) => { const a = y > by - 8 ? (by - y) / 4 : Math.atan2(y - by + 8, x - cx - 2) * 2.6 + 20, joint = ((a % 1) + 1) % 1 < .22; return chill > .6 ? (joint ? '#040817' : '#1c3e95') : joint ? '#3a120c' : glow > 1.6 ? '#ff8a2b' : '#a83c18'; });
    shape(mouth(10), [cx - 9, by - 19, cx + 13, by], (x, y) => { const h = (by - y) / 18, w = Math.abs(x - cx - 2) / 10; if (chill > .55 || chill > .1 && h > 1.1 - chill * 1.6) { const ash = h < .2 + .12 * Math.sin(x * .9) - w * .12, ember = ash && noise(x * 3, y) > .8 && Math.sin(t * 1.4 + noise(x, y * 5) * 9) > .1; return ember ? (noise(y, x) > .5 ? '#d4501c' : '#7a2412') : ash ? (noise(x, y) > .5 ? '#1c3e95' : '#16307f') : '#02040c'; } return tone(FIRE, 1.12 - h * .95 - w * w * .5 + (wave(x / 3, y / 4 + t * 7) - .5) * (.35 + h * .8) + (glow - 1) * .5, x, y, .4); });
    for (let i = 0; i < 22; i++) { if (chill > .5 && i % 5) continue; const age = (t * .15 + i / 22) % 1, x = cx - age * 22 + Math.sin(age * 7 + i) * (1 + age * 3), y = by - 50 - age * 48, size = 1.4 + age * 4.5; for (let a = -size; a <= size; a++) for (let b = -size; b <= size; b++) if (a * a + b * b < size * size && bayer(Math.round(x + a), Math.round(y + b)) > .38 + age * .62) put(x + a, y + b, age < .07 && chill < .5 ? '#7a2412' : age < .4 ? '#1c3e95' : '#11265b'); }
    const f = t - flared; if (f >= 0 && f < 1.1) for (let i = 0; i < 40; i++) { const a = -Math.PI * (.04 + noise(i, 31) * .5), v = 30 + noise(i, 32) * 70, life = .4 + noise(i, 33) * .7; if (f > life) continue; const x = cx + 6 + Math.cos(a) * v * f, y = by - 10 + Math.sin(a) * v * f + 60 * f * f; if (y < by) { put(x, y, FIRE[5 - Math.min(3, Math.floor(f / life * 4))]); if (f < life * .5) put(x - 1, y, '#ff8a2b'); } }
  }

  /** Letters floating up out of something that's being pointed at. */
  function letters(t, x, y, wide, warm, colours = ['#fff6dc', '#ffd27a', '#ff8a2b']) {
    if (warm < .05) return;
    for (let i = 0; i < 9; i++) { const age = (t * .55 + i / 9) % 1, X = Math.round(x + (noise(i, 41) - .5) * wide + Math.sin(age * 6 + i) * 2.5), Y = Math.round(y - age * 26), art = LETTERS[(i * 3 + Math.floor(t * .55 + i / 9)) % LETTERS.length]; if (age > warm * 1.1 || bayer(X, Y) < age - .35) continue; art.forEach((row, j) => [...row].forEach((c, k) => c === 'X' && put(X + k, Y + j, colours[Math.min(2, Math.floor(age * 3))]))); }
  }

  function bin(t) {
    if (L.bin === null) return; const x = L.bin, y = BASE, w = Math.max(warmth.get('bin') ?? 0, clamp(1 - (t - binned) / .9)), hop = i => Math.round(w * Math.abs(Math.sin(t * 9 + i * 2)) * 4); rows(x + 1, y - 17 - hop(0), BALL, PAPER); rows(x + 7, y - 16 - hop(1), BALL, PAPER); rows(x + 4, y - 19 - hop(2) * 2, BALL, PAPER);
    poly([[x, y - 12], [x + 15, y - 12], [x + 13, y], [x + 2, y]], (X, Y, l, r, top, low) => top === 1 ? '#bcd0ff' : r === 1 ? '#d4501c' : l === 1 ? '#86a9ff' : low === 1 || (X + Y) % 4 === 0 || (X - Y + 400) % 4 === 0 ? '#2a5fe2' : '#091330'); rows(x - 9, y - 6, BALL, PAPER);
  }
  const wood = (X, Y, l, r, top) => top === 1 ? '#86a9ff' : l === 1 ? '#7a2412' : r === 1 ? '#4a78ea' : '#16307f';

  function table(t) {
    const x = L.table, y = BASE, w = 46, since = t - struck, arrived = since > .95 && since < 1.5 ? 1 - (since - .95) / .55 : 0, lit = warmth.get('fresh') ?? 0, stack = warmth.get('stack') ?? 0;
    for (const a of [4, w - 8]) box(x + a, y - 18, 4, 18, wood); box(x + 5, y - 7, w - 10, 2, '#0e1f52'); box(x + 7, y - 18, w - 14, 5, (X, Y, l, r, top, low) => low === 1 ? '#0a1436' : X === x + w / 2 ? '#ffd27a' : '#11265b');
    box(x, y - 21, w, 3, (X, Y, l, r, top) => top === 1 ? '#bcd0ff' : l === 1 ? '#a83c18' : r === 1 ? '#86a9ff' : '#2f5fd0');
    const warm = .5 + .12 * Math.sin(t * 2.2) + arrived + lit * .8; for (let b = -15; b < 3; b++) for (let a = -14; a < 15; a++) { const d = Math.hypot(a, b * 1.2) / 15; if (d < 1 && bayer(x + 12 + a, y - 28 + b) < (1 - d) * .55 * warm && !who[(y - 28 + b) * W + x + 12 + a]) put(x + 12 + a, y - 28 + b, d < .5 ? '#d4501c' : '#7a2412'); }
    const rise = Math.round(lit * 3), paint = { P: arrived > .4 || lit > .5 ? '#ffffff' : '#fff6dc', l: '#d4501c', k: '#ffb35c', C: '#a83c18' };
    rows(x + 3, y - 28 - rise, ['..PPPPPP.PPPPPP..', '.PPPPPPPPPPPPPPP.', 'PPllllPPkPPllllPP', 'PPPPPPPPkPPPPPPPP', 'PPlllPPPkPPllllPP', 'CPPPPPPPkPPPPPPPC', 'CCCCCCCCCCCCCCCCC'], paint);
    if (lit > .3) { const p = (t * 1.5) % 1, lean = Math.cos(p * Math.PI) * 7; bar(x + 11, y - 23 - rise, x + 11 + lean, y - 30 - rise - Math.sin(p * Math.PI) * 4, .7, .7, () => '#ffffff'); } // a page turning
    for (const [i, [a, b, c]] of [[24, 18, 1], [26, 16, 0], [23, 17, 2], [27, 13, 5]].entries()) box(x + a + Math.round(stack * Math.sin(t * 8 + i) * 1.2), y - 24 - i * 3 - Math.round(stack * i * 1.6), b, 3, (X, Y, l, r, top) => r === 1 || (r < 3 && top === 2) ? '#e6edff' : top === 1 || l === 4 ? COVERS[c][1] : COVERS[c][0]);
    letters(t, x + 11, y - 32 - rise, 16, Math.max(lit, arrived * .8));
  }

  // Finished stories that belong to whoever is looking. Each takes a book of its own, spread over the shelf.
  const spare = books.filter(b => !b.real && b.wide >= 3), ownBook = i => spare[(i * 5 + 2) % Math.max(1, spare.length)], owned = b => { const i = api.own.findIndex((_, k) => ownBook(k) === b); return i < 0 ? null : api.own[i]; };
  // Nothing on the shelf moves until somebody points at it, so it's drawn once and copied: one copy with the glint on the gold books, and one without.
  const copies = new Map(); let copied = null;
  function shelf(t) {
    if (L.shelf === null) return; let still = true; for (const id of warmth.keys()) if (id.startsWith('book-')) { still = false; break; } if (!still) return drawShelf(t);
    if (copied !== api.own) { copied = api.own; copies.clear(); } const glint = (t * .4) % 1 < .12, from = L.shelf - 3, to = L.shelf + 52, top = BASE - 66, kept = copies.get(glint);
    if (kept) { for (let y = top, i = 0; y < BASE; y++, i++) { const at = y * W + from; ink.set(kept.ink[i], at); who.set(kept.who[i], at); } return; }
    drawShelf(t); const rows = Array.from({ length: BASE - top }, (_, i) => (top + i) * W + from); copies.set(glint, { ink: rows.map(at => ink.slice(at, at + to - from)), who: rows.map(at => who.slice(at, at + to - from)) });
  }
  function drawShelf(t) {
    const x = L.shelf, y = BASE, w = 48, h = 62, me = { id: 3 };
    box(x + 2, y - 3, 4, 3, wood); box(x + w - 6, y - 3, 4, 3, wood); box(x, y - h, w, h - 2, (X, Y, l, r, top) => top === 1 ? '#bcd0ff' : l === 1 ? '#7a2412' : r === 1 ? '#86a9ff' : r === 2 ? '#2a5fe2' : '#16307f', me); box(x - 2, y - h - 2, w + 4, 3, (X, Y, l, r, top) => top === 1 ? '#e6edff' : r === 1 ? '#86a9ff' : '#2f5fd0', me);
    for (let s = 0; s < 4; s++) { box(x + 3, y - h + 3 + s * 14, w - 6, 12, (X, Y, l, r, t) => t < 3 ? '#000000' : '#050b20', me); box(x + 2, y - h + 15 + s * 14, w - 4, 2, (X, Y, l, r, t) => t === 1 ? '#4a78ea' : '#0e1f52', me); }
    const active = books.find(b => (warmth.get(b.id) ?? 0) > .4);
    for (const b of books) {
      const warm = warmth.get(b.id) ?? 0, pushed = active && active !== b && active.foot === b.foot && Math.abs(b.x - active.x) < 9 ? Math.sign(b.x - active.x) : 0, gold = owned(b), [c, e] = b.real ? ['#ff8a2b', '#fff6dc'] : gold ? ['#ffd27a', '#a83c18'] : b.paint, lift = Math.round(warm * 5), glint = (b.real || gold) && (t * .4) % 1 < .12;
      box(b.x + pushed, b.foot - b.tall - lift, b.wide, b.tall, (X, Y, l, r, top) => top === 1 ? '#e6edff' : warm > .5 ? (top === 3 || top === 5 ? '#ffffff' : l === 1 ? '#fff6dc' : '#ffd27a') : glint && (X + Y) % 5 === 0 ? '#ffffff' : l === 1 && b.wide > 2 ? e : top === 3 || top === 5 ? e : c, me);
      if (warm > .1) letters(t, b.x + b.wide / 2 - 1, b.foot - b.tall - 7, 9, warm);
    }
  }

  /** Words drifting down from the page to his ear while somebody talks. */
  function falling(t, ear) {
    if (voice < .03 && !['listen'].includes(mode.name)) return;
    for (let i = 0; i < 46; i++) {
      const speed = .46 + noise(i, 51) * .24, turn = t * speed + i / 46, age = turn % 1, round = Math.floor(turn), born = loud(t - age / speed); if (noise(i, round) > born * 1.5) continue;
      const x = Math.round(mix(middle + (noise(i, round + 9) - .5) * (narrow ? 110 : 190), ear[0], ease(age)) + Math.sin(age * 9 + i) * 3 * (1 - age)), y = Math.round(mix(-4, ear[1], age * age * .6 + age * .4)), shade = age > .8 ? '#ffd27a' : age > .4 ? '#bcd0ff' : '#5b8aff';
      LETTERS[(i + round) % LETTERS.length].forEach((row, j) => [...row].forEach((c, k) => c === 'X' && put(x + k, y + j, shade)));
    }
  }
  const heard = []; // the last two seconds of loudness, so a word that was loud stays loud as it falls
  const loud = at => { for (let i = heard.length - 1; i >= 0; i--) if (heard[i][0] <= at) return heard[i][1]; return 0; };

  // ---- what he's doing. `todo` is what comes next; when it runs out, he goes back to work
  const events = { hit() {}, mode() {}, move() {}, blast() {} }, IDLE = ['listen', 'think', 'wait', 'cold'];
  const enter = ({ name, ...more }) => { Object.assign(mode, { name, from: now, move: null, ...more }); strikes = 0; if (name === 'walk') { mode.start = mode.x; mode.dir = mode.goal > mode.x ? -1 : 1; } events.mode(name); if (mode.move) events.move(mode.move); };
  const next = () => enter(todo.shift() ?? { name: 'work' });
  const plan = (...steps) => { todo = steps.filter(Boolean); next(); };
  const seated = () => IDLE.includes(mode.name) || mode.name === 'sit', down = () => !free && !seated() && { name: 'down' }, up = () => seated() && { name: 'stand' }, to = goal => Math.abs(goal - mode.x) > 1 && { name: 'walk', goal };
  function rest() { if (!bag.length) bag = BREAKS.filter(b => b !== 'bin' || !narrow).map(b => [Math.random(), b]).sort((a, b) => a[0] - b[0]).map(b => b[1]); return bag.pop(); } // every break once, in a new order, before any repeats

  /** caught, when api.doomed is set: there's no heat left, so the forge blows up instead, and he ends up sitting in the cold.
   * sit: come and listen. think, wait: stay on the stool. cold: sit there and shiver, because the fire's out. leave: back to work, if there's any heat. deliver: get ready to catch. caught: the scroll is in his hands. binned: a ball of paper is. poke: somebody clicked him. morning: he's holding out their book. */
  function act(name) {
    if (name === 'leave' && api.cold) name = 'cold'; if (name === 'cold' && !still) { mode.x = L.stool; chill = 1; todo = []; return enter({ name }); } // it was already out when they came in
    const settle = { sit: 'listen', think: 'think', wait: 'wait', cold: 'cold' }[name], after = api.cold ? [{ name: 'walk', goal: L.stool }, { name: 'sit' }, { name: 'cold' }] : [{ name: 'pick' }, { name: 'work' }];
    if (settle) { if (IDLE.includes(mode.name)) enter({ name: settle }); else if (todo.some(s => IDLE.includes(s.name))) todo.at(-1).name = settle; else plan(down(), to(L.stool), { name: 'sit' }, { name: settle }); }
    else if (name === 'leave') plan(up(), to(L.smith), free || seated() ? { name: 'pick' } : null, { name: 'work' });
    else if (name === 'deliver') plan(up(), down(), to(L.smith), { name: 'reach' });
    else if (name === 'caught') { mode.x = L.smith; free = true; todo = [{ name: 'throw' }, ...(api.cold ? after : api.doomed ? [{ name: 'blast' }, { name: 'walk', goal: L.stool }, { name: 'sit' }, { name: 'cold' }] : [{ name: 'flare' }, ...after])]; enter({ name: 'scroll' }); }
    else if (name === 'morning') { mode.x = L.smith; free = true; todo = []; enter({ name }); }
    else if (name === 'binned') { mode.x = L.smith; free = true; todo = after; enter({ name: 'toss' }); }
    else if (name === 'poke' && (mode.name === 'morning' || mode.name === 'wait')) poked = now; // he answers without getting up
    else if (name === 'poke') { if (mode.name === 'break' && mode.move === 'sleep' && now - mode.from < 7.7) mode.from = now - 7.7; else if (mode.name === 'work' || (mode.name === 'break' && !free)) plan({ name: 'break', move: 'glare' }); }
  }
  const PART = { down: 'laydown', sit: 'sit', stand: 'stand', pick: 'pickup', scroll: 'scroll', throw: 'throw', toss: 'toss' }, STAY = { listen: 'listen', think: 'think', wait: 'read', cold: 'cold', reach: 'reach', morning: 'morning' };

  /** This frame's moment, moving on to the next step when one is finished. */
  function moment(t) {
    const s = t - mode.from, at = { x: mode.x, anvil: L.anvil, stool: L.stool, base: BASE, t, voice, toss: narrow ? -1 : 1, poke: clamp((t - poked) * 6) * clamp((poked + 2.2 - t) * 4), look: look && look[0] > mode.x ? 1 : -1 };
    if (mode.name === 'walk') { const gone = s * SPEED, all = Math.abs(mode.goal - mode.start); if (gone >= all) { mode.x = mode.goal; next(); return moment(t); } mode.x = mode.start + Math.sign(mode.goal - mode.start) * gone; return { pose: walk(mode.x, mode.dir, gone), heat: .2, resting: true }; }
    if (PART[mode.name] || mode.name === 'break') { const m = move[PART[mode.name] ?? mode.move]; if (s >= m.secs) { next(); return moment(t); } return m.step(s, at); }
    if (STAY[mode.name]) return { heat: .1, ...move[STAY[mode.name]].step(s, at) };
    if (mode.name === 'blast') { if (blasted < mode.from) { blasted = t; sooty = true; api.doomed = false; api.cold = true; events.blast(); } if (s >= move.blast.secs) { next(); return moment(t); } return move.blast.step(s, at); }
    if (mode.name === 'flare') { if (flared < mode.from) flared = t; const pop = (s - .45) / .45; if (s > .9) { next(); return moment(t); } return { ...move.throw.step(move.throw.secs, at), thrown: null, popped: pop > 0 ? pop : null }; }
    sooty = false; if (s >= BEAT * 4) { plan({ name: 'break', move: rest() }); return moment(t); }
    const done = Math.max(0, Math.floor((s - .68 * BEAT) / BEAT) + 1); if (done > strikes) { strikes = done; struck = t; seed = t; events.hit(); }
    return move.hammer.step(s, at);
  }

  /**
   * Draws one moment. `at` is where the mouse is on this sheet, or null. The CCTV tape passes `shot`, and gets exactly that moment of that move whatever he was doing:
   * { move, s, hit, flare }, where hit and flare are the seconds since the last hammer blow and the last flare of the fire, if there was one.
   */
  function frame(t, at = null, shot = null) {
    if (shot) { mode.x = move[shot.move].stool ? L.stool : L.smith; struck = t - (shot.hit ?? 99); flared = t - (shot.flare ?? 99); }
    now = t; look = at; if (!still) backdrop(); data.set(still); who.fill(0);
    voice += ((mode.name === 'listen' ? api.level : 0) - voice) * .25; heard.push([t, voice]); while (heard.length > 2 && heard[0][0] < t - 2.4) heard.shift();
    const on = hover?.id; for (const id of new Set([...warmth.keys(), on])) if (id) { const v = (warmth.get(id) ?? 0) + ((id === on ? 1 : 0) - (warmth.get(id) ?? 0)) * .22; if (v < .01 && id !== on) warmth.delete(id); else warmth.set(id, v); }
    const step = shot ? move[shot.move].step(shot.s, { x: mode.x, anvil: L.anvil, stool: L.stool, base: BASE, t, toss: narrow ? -1 : 1 }) : moment(t), hit = t - struck, flash = hit < .25 ? .35 * (1 - hit / .25) : 0, burst = t - flared < 1.4 ? .85 * (1 - (t - flared) / 1.4) : 0, glow = (1 + .09 * Math.sin(t * 9) + .06 * Math.sin(t * 23)) * (1 - dim * .45) * (1 - chill) + flash + burst + (t - blasted < .7 ? 1.6 * (1 - (t - blasted) / .7) : 0) + (warmth.get('forge') ?? 0) * .4; dim += ((step.dim ?? 0) - dim) * .08; chill = clamp(chill + ((api.cold && !shot ? 1 : 0) - chill) * (t - blasted < 3 ? .12 : .035)); if (chill < .004) chill = 0; free = !!step.resting;
    if (sooty && !shot) step.pose.soot = true; // until he's back at work
    if (!narrow) bin(t); forge(t, glow); shelf(t); table(t); if (narrow) bin(t); stool(art, L.stool, BASE); anvil(art, L.anvil, BASE, step.heat === null || mode.name === 'pick' && t - flared > 5 ? null : (mode.name === 'pick' && t - flared < 3 ? 1 : step.heat ?? .1) + flash * 2, step.resting);
    const smith = drawSmith(art, BASE, glow, step.pose);
    if (step.thrown != null) { const k = clamp(step.thrown), a = [mode.x - 15 * K, BASE - 33 * K], b = [L.forge + 4, BASE - 9]; rows(Math.round(mix(a[0], b[0], k)) - 6, Math.round(mix(a[1], b[1], k * k) - Math.sin(k * Math.PI) * 20) - 3, k > .85 ? SCROLL.map(r => r.slice(3, 10)) : SCROLL, SCROLL_PAINT, 7); }
    if (step.popped != null) { const k = step.popped; metal(art, Math.round(mix(L.forge + 4, L.anvil, k)) - 6, Math.round(mix(BASE - 12, BASE - 22, k) - Math.sin(k * Math.PI) * 22), 1); }
    if (step.ball != null) { const k = step.ball; if (k < 1) rows(Math.round(mix(mode.x - 16 * (step.pose.dir ?? 1), L.bin + (narrow ? -3 : 4), k)), Math.round(mix(BASE - 38, BASE - 20, k * k) - Math.sin(k * Math.PI) * 42), BALL, step.paint ?? PAPER, 7); else if (shot || binned < mode.from) binned = t; }
    blast(t); if (shot && move[shot.move].bucket) bucket(art, mode.x - 20, BASE);
    step.over?.(art, smith);
    floor(t, glow); sparks(art, t - struck, seed, L.anvil, BASE); falling(t, smith.ear); if (step.loading && !shot) loading(art, t, Math.round(smith.crown[0]) + 2, Math.round(smith.crown[1]) - 3);
    api.asleep = !!step.asleep; api.mouth = smith.mouth; api.crown = smith.crown; return data;
  }

  /** What is under the mouse: { id, label }. A label reads "title|detail|more". */
  function hit(x, y) {
    const near = (id, x0, y0, x1, y1, label) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && { id, label };
    for (const b of books) if (x >= b.x && x < b.x + b.wide + .5 && y > b.foot - 13 && y < b.foot + 1) { const gold = owned(b); if (gold) return { id: b.id, href: gold.href, label: `${gold.title}|Yours. Read it again` }; return { id: b.id, label: b.real ? 'Under-Tens Go Free|10 minute read|Isa sells tickets for a ferry that won’t take money, and tonight her most faithful passenger has run out of everything else.' : 'Somebody’s story|Yours are here too', real: b.real }; }
    if (narrow) { const b = near('bin', L.bin - 10, BASE - 17, L.bin + 10, BASE, api.kept ? 'Your ramble|Fish it back out' : 'Ideas he threw out|There are always some'); if (b) return b; }
    return (L.shelf !== null && near('shelf', L.shelf - 2, BASE - 64, L.shelf + 50, BASE, 'His shelf|Find your story')) || near('fresh', L.table, BASE - 40, L.table + 21, BASE - 19, 'Fresh this morning|Still warm') || near('stack', L.table + 22, BASE - 38, L.table + 46, BASE - 19, 'His books|Find your story') || near('smith', mode.x - (mode.name === 'morning' ? 30 : 14), BASE - 54, mode.x + 12, BASE, api.asleep ? 'The smith|Wake him up' : ['work', 'break', 'morning', 'wait', 'cold'].includes(mode.name) ? 'The smith|Poke him' : 'The smith|Busy')
      || near('forge', L.forge - 24, BASE - 48, L.forge + 24, BASE, api.cold ? 'The forge|Stone cold' : 'The forge|Rambles go in here') || near('bin', L.bin - 10, BASE - 24, L.bin + 16, BASE, api.kept ? 'Your ramble|Fish it back out' : 'Ideas he threw out|There are always some') || near('anvil', L.anvil - 16, BASE - 24, L.anvil + 14, BASE, 'The anvil|Story goes here') || null;
  }
  const api = { frame, hit, act, events, W, H, level: 0, asleep: false, kept: false, cold: false, doomed: false, own: [], get mode() { return mode.name; }, get move() { return mode.move; }, mouth: [L.smith, BASE - 40], crown: [L.smith, BASE - 54], hands: [L.smith - 8, BASE - 52], anvil: [L.anvil, BASE - 21], set hover(v) { hover = v; }, get hover() { return hover; } };
  return api;
}
