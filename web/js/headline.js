// The headline, drawn in blocks. "ramble" can't keep still. "hammers" drifts out of line until the smith knocks it flat, still glowing.
import { clamp, FIRE, noise } from './pixels.js';

const FONT_PIXEL = .038, EDGE = 60, HOT = ['#a83c18', '#d4501c', '#f06a22', ...FIRE.slice(3)];

async function blocksOf(text) { // the filled pixels of some text, and which letter each belongs to. Row 0 sits on the baseline
  const size = 4 / FONT_PIXEL, font = `${size}px "Geist Pixel"`; await document.fonts.load(font, text);
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d', { willReadFrequently: true }); g.font = font; canvas.width = Math.ceil(g.measureText(text).width) + 8; canvas.height = 160; g.font = font; g.fillStyle = '#fff'; g.fillText(text, 0, 112);
  const ends = [...text].map((_, i) => g.measureText(text.slice(0, i + 1)).width / 4), { data, width } = g.getImageData(0, 0, canvas.width, canvas.height), found = [];
  for (let row = 0; row < 40; row++) for (let column = 0; column * 4 + 2 < width; column++) if (data[((row * 4 + 2) * width + column * 4 + 2) * 4 + 3] > 127) found.push({ column, row: row - 28, letter: Math.max(0, ends.findIndex(e => column + .5 < e)) });
  return found;
}

export async function headline(h1, calm) {
  const lines = [...h1.querySelectorAll('[data-line]')], shapes = await Promise.all(lines.map(line => blocksOf(line.textContent))), loose = lines.map(line => { const from = line.textContent.indexOf(line.dataset.line); return [from, from + line.dataset.line.length]; });
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d'), cursor = { x: -999, y: -999 }; canvas.setAttribute('aria-hidden', 'true'); h1.append(canvas);
  let blocks = [], pixel = 4, width = 0, height = 0, ratio = 1, struck = -9, crumbs = [], shed = 0;

  function layout() {
    const size = parseFloat(getComputedStyle(h1).fontSize), measure = document.createElement('canvas').getContext('2d'); measure.font = `${size}px "Geist Pixel"`; const box = measure.measureText('x'), up = box.fontBoundingBoxAscent, down = box.fontBoundingBoxDescent;
    pixel = size * FONT_PIXEL; ratio = Math.min(devicePixelRatio || 1, 2); width = h1.offsetWidth + EDGE * 2; height = h1.offsetHeight + EDGE * 2; canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio); Object.assign(canvas.style, { width: `${width}px`, height: `${height}px`, left: `${-EDGE}px`, top: `${-EDGE}px` });
    blocks = lines.flatMap((line, n) => { const left = EDGE + line.offsetLeft, base = EDGE + line.offsetTop + (line.offsetHeight - up - down) / 2 + up; return shapes[n].map(b => ({ hx: Math.round(left + b.column * pixel), hy: Math.round(base + b.row * pixel), x: 0, y: 0, row: b.row, letter: b.letter, kind: b.letter >= loose[n][0] && b.letter < loose[n][1] ? n + 1 : 0 })); });
  }

  function draw(t) {
    g.setTransform(ratio, 0, 0, ratio, 0, 0); g.clearRect(0, 0, width, height); const k = pixel / 4, since = t - struck, heat = Math.exp(-since / .75), press = since < .3 ? Math.sin(clamp(since / .3) * Math.PI) : 0, slack = clamp((since - .35) / 1.1), groups = new Map();
    for (const b of blocks) {
      let dx = 0, dy = 0, colour = '#fafafa', side = pixel;
      if (b.kind === 1 && !calm.matches) { const i = b.letter; dx = Math.sin(t * .9 + i * 1.7) * 4 * k; dy = Math.sin(t * 1.35 + i * 1.1) * 7 * k + Math.max(0, Math.sin(t * .8 + i * 2.6) - .9) * -90 * k; colour = '#bcd0ff'; }
      if (b.kind === 2) { const i = b.letter; if (!calm.matches) { dy = slack * (noise(i, 3) - .5) * 15 * k + press * (4 + b.row * -.42) * k; dx = slack * (noise(i, 5) - .5) * 5 * k + (since < .12 ? (noise(i, Math.floor(t * 60)) - .5) * 5 * k : 0); } colour = HOT[Math.min(HOT.length - 1, Math.floor(clamp(.36 + heat * .66 + b.row * .006 + (noise(b.hx, b.hy) - .5) * .12, 0, .999) * HOT.length))]; }
      const mx = b.hx + dx - cursor.x, my = b.hy + dy - cursor.y, d = Math.hypot(mx, my) || 1, f = d < 60 ? (1 - d / 60) ** 2 : 0; b.x += (mx / d * f * 26 - b.x) * .25; b.y += (my / d * f * 26 - b.y) * .25; if (f > .25) side *= .82;
      if (!groups.has(colour)) groups.set(colour, []); groups.get(colour).push(b.hx + dx + b.x, b.hy + dy + b.y, side);
    }
    if (t > shed && !calm.matches) { shed = t + .22; const from = blocks.filter(b => b.kind === 1), b = from[Math.floor(Math.random() * from.length)]; if (b) crumbs.push({ x: b.hx, y: b.hy, vx: (Math.random() - .5) * 26, at: t }); } // it sheds as it goes
    crumbs = crumbs.filter(c => t - c.at < 1.8); for (const c of crumbs) { const a = t - c.at, fade = ['#bcd0ff', '#86a9ff', '#4a78ea', '#1c3e95'][Math.min(3, Math.floor(a / 1.8 * 4))]; if (!groups.has(fade)) groups.set(fade, []); groups.get(fade).push(c.x + c.vx * a, c.y + 46 * a * a, pixel * (1 - a * .35)); }
    for (const [colour, list] of groups) { g.fillStyle = colour; for (let i = 0; i < list.length; i += 3) g.fillRect(Math.round(list[i]), Math.round(list[i + 1]), Math.ceil(list[i + 2]), Math.ceil(list[i + 2])); }
  }
  addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const r = canvas.getBoundingClientRect(); cursor.x = e.clientX - r.left; cursor.y = e.clientY - r.top; }, { passive: true }); document.documentElement.addEventListener('pointerleave', () => { cursor.x = cursor.y = -999; });
  layout(); h1.classList.add('drawn'); new ResizeObserver(layout).observe(h1);
  return { draw, strike(t) { struck = t; } };
}
