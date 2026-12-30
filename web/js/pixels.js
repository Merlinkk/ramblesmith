// Colours, light and shapes. Everything on the page is drawn on a grid of squares, in the site's blues plus one fire.
export const DEEP = ['#000000', '#040817', '#091330', '#11265b', '#1c3e95', '#2a5fe2'], FIRE = ['#3a120c', '#7a2412', '#d4501c', '#ff8a2b', '#ffd27a', '#fff6dc'];
const seen = {};
export const rgb = hex => seen[hex] ??= [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
export const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n)), mix = (a, b, t) => a + (b - a) * t, ease = v => v * v * (3 - 2 * v);
export const noise = (x, y = 0) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
export const wave = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j); return mix(mix(noise(i, j), noise(i + 1, j), u), mix(noise(i, j + 1), noise(i + 1, j + 1), u), v); };
const BAYER = Array.from({ length: 64 }, (_, i) => { let v = 0; for (let b = 0, x = i & 7, y = i >> 3; b < 3; b++) v = v * 4 + [0, 2, 3, 1][((y >> b) & 1) * 2 + ((x >> b) & 1)]; return (v + .5) / 64; });
export const bayer = (x, y) => BAYER[(y & 7) * 8 + (x & 7)];
export const tone = (ramp, light, x, y, blend = 1) => { const v = clamp(light, 0, .9999) * (ramp.length - 1), i = Math.floor(v); return ramp[Math.min(ramp.length - 1, i + (v - i > .5 + (bayer(x, y) - .5) * blend ? 1 : 0))]; };

const packed = {}, pack = hex => packed[hex] ??= (([r, g, b]) => (255 << 24 | b << 16 | g << 8 | r) >>> 0)(rgb(hex)); // a colour as one number, in the order canvas memory wants it
// Scratch space for the shape being drawn: which squares are in it, and how many squares each is from its edges. Shared, because a page draws thousands of shapes a second.
let room = 0, on, fromLeft, fromRight, fromTop, fromBottom; const FAR = 6; // nobody asks about anything deeper than this
function clear(size) { if (size > room) { room = size * 2; [on, fromLeft, fromRight, fromTop, fromBottom] = Array.from({ length: 5 }, () => new Uint8Array(room)); } on.fill(0, 0, size); }

/** A sheet of squares with a few ways to fill shapes. `who` remembers which thing each square belongs to. */
export function sheet(W, H) {
  const data = new Uint8ClampedArray(W * H * 4), ink = new Uint32Array(data.buffer), who = new Uint8Array(W * H);
  const put = (x, y, hex) => { x = Math.round(x); y = Math.round(y); if (hex && x >= 0 && y >= 0 && x < W && y < H) ink[y * W + x] = pack(hex); };
  // Paints the squares marked in `on`, a w by h patch whose corner is at x0, y0.
  // `paint` gets how far each square is from the shape's left, right, top and bottom edge, so light can sit on the edge that faces it.
  function fill(x0, y0, w, h, paint, { id = 1, gap } = {}) {
    const deep = paint.length > 2; // only work out the distances for paints that ask for them
    if (deep) for (let y = 0; y < h; y++) {
      const row = y * w; for (let x = 0, run = 0; x < w; x++) { const i = row + x; if (!on[i]) { run = 0; continue; } if (run < FAR) run++; fromLeft[i] = run; const above = y && on[i - w] ? fromTop[i - w] : 0; fromTop[i] = above < FAR ? above + 1 : FAR; }
      for (let x = w - 1, run = 0; x >= 0; x--) { const i = row + x; if (!on[i]) { run = 0; continue; } if (run < FAR) run++; fromRight[i] = run; }
    }
    if (deep) for (let i = w * h - 1; i >= 0; i--) if (on[i]) { const below = i + w < w * h && on[i + w] ? fromBottom[i + w] : 0; fromBottom[i] = below < FAR ? below + 1 : FAR; }
    const line = gap && pack(gap);
    for (let y = 0; y < h; y++) { const Y = y0 + y; if (Y < 0 || Y >= H) continue; for (let x = 0; x < w; x++) {
      const X = x0 + x; if (X < 0 || X >= W) continue; const i = y * w + x, at = Y * W + X;
      if (!on[i]) { if (gap && who[at] === id && ((x + 1 < w && on[i + 1]) || (x && on[i - 1]) || (y + 1 < h && on[i + w]) || (y && on[i - w]))) ink[at] = line; continue; }
      const hex = deep ? paint(X, Y, fromLeft[i], fromRight[i], fromTop[i], fromBottom[i]) : paint(X, Y); if (hex) ink[at] = pack(hex); who[at] = id;
    } }
  }
  const patch = (ax, ay, bx, by) => { const x0 = Math.floor(ax) - 1, y0 = Math.floor(ay) - 1, w = Math.ceil(bx) + 2 - x0, h = Math.ceil(by) + 2 - y0; clear(w * h); return [x0, y0, w, h]; };
  /** Any shape: test(x, y) says whether a point is inside. */
  function shape(test, [ax, ay, bx, by], paint, o) { const [x0, y0, w, h] = patch(ax, ay, bx, by); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (test(x0 + x + .5, y0 + y + .5)) on[y * w + x] = 1; fill(x0, y0, w, h, paint, o); }
  function poly(points, paint, o) {
    let ax = Infinity, ay = Infinity, bx = -Infinity, by = -Infinity; for (const [x, y] of points) { if (x < ax) ax = x; if (x > bx) bx = x; if (y < ay) ay = y; if (y > by) by = y; }
    const [x0, y0, w, h] = patch(ax, ay, bx, by), n = points.length, cross = [];
    for (let j = 0; j < h; j++) { // where the outline crosses this row. A square is inside when an odd number of crossings lie to its right
      const y = y0 + j + .5; cross.length = 0; for (let i = 0, k = n - 1; i < n; k = i++) { const [a, b] = points[i], [c, d] = points[k]; if ((b > y) !== (d > y)) cross.push((c - a) * (y - b) / (d - b) + a); }
      if (cross.length) for (let x = 0; x < w; x++) { const X = x0 + x + .5; let odd = 0; for (let i = 0; i < cross.length; i++) if (X < cross[i]) odd ^= 1; if (odd) on[j * w + x] = 1; }
    }
    fill(x0, y0, w, h, paint, o);
  }
  function box(x, y, wide, tall, paint, o) {
    const [x0, y0, w, h] = patch(x, y, x + wide, y + tall); for (let j = 0; j < h; j++) { const Y = y0 + j + .5; if (Y > y && Y < y + tall) for (let i = 0; i < w; i++) { const X = x0 + i + .5; if (X > x && X < x + wide) on[j * w + i] = 1; } }
    fill(x0, y0, w, h, typeof paint === 'string' ? () => paint : paint, o);
  }
  function oval(cx, cy, rx, ry, paint, o) { const [x0, y0, w, h] = patch(cx - rx, cy - ry, cx + rx, cy + ry); for (let j = 0; j < h; j++) { const v = ((y0 + j + .5 - cy) / ry) ** 2; for (let i = 0; i < w; i++) if (((x0 + i + .5 - cx) / rx) ** 2 + v <= 1) on[j * w + i] = 1; } fill(x0, y0, w, h, paint, o); }
  /** A thick line that can taper, from ra wide at one end to rb at the other. */
  function bar(ax, ay, bx, by, ra, rb, paint, o) {
    const dx = bx - ax, dy = by - ay, n = dx * dx + dy * dy || 1, R = Math.max(ra, rb), [x0, y0, w, h] = patch(Math.min(ax, bx) - R, Math.min(ay, by) - R, Math.max(ax, bx) + R, Math.max(ay, by) + R);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = x0 + i + .5 - ax, y = y0 + j + .5 - ay; let t = (x * dx + y * dy) / n; if (t < 0) t = 0; else if (t > 1) t = 1; const p = x - dx * t, q = y - dy * t; if (Math.sqrt(p * p + q * q) <= ra + (rb - ra) * t) on[j * w + i] = 1; }
    fill(x0, y0, w, h, paint, o);
  }
  /** A small picture written as text. Dots are see-through. */
  function rows(x, y, art, paints, id = 1) { for (let j = 0; j < art.length; j++) { const row = art[j], Y = Math.round(y + j); if (Y < 0 || Y >= H) continue; for (let i = 0; i < row.length; i++) { const c = row[i]; if (c === '.') continue; const X = Math.round(x + i); if (X < 0 || X >= W) continue; const hex = paints[c]; if (hex) ink[Y * W + X] = pack(hex); who[Y * W + X] = id; } } }
  return { data, ink, who, put, shape, poly, box, oval, bar, rows };
}
export { pack };
