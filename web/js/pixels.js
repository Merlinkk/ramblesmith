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

/** A sheet of squares with a few ways to fill shapes. `who` remembers which thing each square belongs to. */
export function sheet(W, H) {
  const data = new Uint8ClampedArray(W * H * 4), who = new Uint8Array(W * H);
  const put = (x, y, hex) => { x = Math.round(x); y = Math.round(y); if (hex && x >= 0 && y >= 0 && x < W && y < H) { const c = rgb(hex), i = (y * W + x) * 4; data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = 255; } };
  // `paint` gets how far each square is from the shape's left, right, top and bottom edge, so light can sit on the edge that faces it.
  function shape(test, [x0, y0, x1, y1], paint, { id = 1, gap } = {}) {
    x0 = Math.floor(x0) - 1; y0 = Math.floor(y0) - 1; x1 = Math.ceil(x1) + 1; y1 = Math.ceil(y1) + 1;
    const w = x1 - x0 + 1, h = y1 - y0 + 1, on = new Uint8Array(w * h), is = (x, y) => x >= 0 && y >= 0 && x < w && y < h && on[y * w + x];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (test(x0 + x + .5, y0 + y + .5)) on[y * w + x] = 1;
    const reach = (x, y, dx, dy) => { let n = 1; while (n < 6 && is(x + dx * n, y + dy * n)) n++; return n; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const X = x0 + x, Y = y0 + y, inside = X >= 0 && Y >= 0 && X < W && Y < H;
      if (!is(x, y)) { if (gap && inside && who[Y * W + X] === id && (is(x + 1, y) || is(x - 1, y) || is(x, y + 1) || is(x, y - 1))) put(X, Y, gap); continue; }
      put(X, Y, paint(X, Y, reach(x, y, -1, 0), reach(x, y, 1, 0), reach(x, y, 0, -1), reach(x, y, 0, 1))); if (inside) who[Y * W + X] = id;
    }
  }
  const poly = (points, paint, o) => { const X = points.map(p => p[0]), Y = points.map(p => p[1]); shape((x, y) => { let s = false; for (let i = 0, j = points.length - 1; i < points.length; j = i++) { const [a, b] = points[i], [c, d] = points[j]; if ((b > y) !== (d > y) && x < (c - a) * (y - b) / (d - b) + a) s = !s; } return s; }, [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)], paint, o); };
  const box = (x, y, w, h, paint, o) => shape((a, b) => a > x && a < x + w && b > y && b < y + h, [x, y, x + w, y + h], typeof paint === 'string' ? () => paint : paint, o);
  const oval = (cx, cy, rx, ry, paint, o) => shape((x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1, [cx - rx, cy - ry, cx + rx, cy + ry], paint, o);
  const bar = (ax, ay, bx, by, ra, rb, paint, o) => { const dx = bx - ax, dy = by - ay, n = dx * dx + dy * dy || 1, R = Math.max(ra, rb); shape((x, y) => { const t = clamp(((x - ax) * dx + (y - ay) * dy) / n); return Math.hypot(x - ax - dx * t, y - ay - dy * t) <= mix(ra, rb, t); }, [Math.min(ax, bx) - R, Math.min(ay, by) - R, Math.max(ax, bx) + R, Math.max(ay, by) + R], paint, o); };
  const rows = (x, y, art, paints, id = 1) => art.forEach((row, j) => [...row].forEach((c, i) => { if (c !== '.') { put(x + i, y + j, paints[c]); const X = Math.round(x + i), Y = Math.round(y + j); if (X >= 0 && Y >= 0 && X < W && Y < H) who[Y * W + X] = id; } }));
  return { data, who, put, shape, poly, box, oval, bar, rows };
}
