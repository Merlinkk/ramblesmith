// The page that shows every move, each on a small stage of its own.
import { BEAT, MOVES } from './moves.js';
import './glide.js';
import { logo, ticket } from './nav.js';
import { bayer, clamp, mix, sheet, tone } from './pixels.js';
import { anvil, BALL, bucket, loading, PAPER, SCROLL, SCROLL_PAINT, sparks, stool } from './props.js';
import { drawSmith } from './smith.js';

const W = 116, H = 104, BASE = 90, HOLD = .6, LOOPS = ['hammer', 'walk', 'listen', 'think', 'read', 'reach', 'morning'], calm = matchMedia('(prefers-reduced-motion: reduce)');

function smallStage(canvas, m) {
  const art = sheet(W, H), g = canvas.getContext('2d'), x = m.stool ? 60 : 72, L = { x, anvil: x - 32, stool: x, base: BASE }; canvas.width = W; canvas.height = H;
  return (s, t) => {
    const { data, put, rows, who } = art, shift = m.id === 'walk' ? s * 36 : 0; who.fill(0);
    for (let y = 0; y < H; y++) for (let a = 0; a < W; a++) { const glow = Math.exp(-(((a - 58) / 52) ** 2) - (((y - 74) / 40) ** 2)), low = y > 62; let l = glow * .52; if (low) { const across = (a - 58) * 40 / (y - 60) + shift * 1.1, line = [66, 71, 78, 88, 101].includes(y) || Math.abs(across / 26 - Math.round(across / 26)) * 26 * (y - 60) / 40 < .5; l = line ? .55 + glow * .3 : l * .6; } if (y === 62) l = .85; put(a, y, tone(['#070b18', '#0b1431', '#11265b', '#1c3e95', '#2a5fe2'], l, a, y)); }
    const now = m.step(s, { ...L, t }), hit = m.id === 'hammer' ? ((s - .68 * BEAT) % BEAT + BEAT) % BEAT : 9, warm = 1 - (now.dim ?? 0) * .4;
    if (m.stool) stool(art, L.stool, BASE); else if (m.bucket) bucket(art, x - 20, BASE); else if (!['walk', 'morning'].includes(m.id)) anvil(art, L.anvil, BASE, now.heat === undefined ? .1 : now.heat === null ? null : now.heat + (hit < .25 ? 1 : 0), now.resting);
    const him = drawSmith(art, BASE, warm, now.pose), fly = (k, sprite, paint) => k != null && k < 1 && rows(Math.round(mix(x - 18, -14, k)), Math.round(mix(BASE - 38, BASE - 20, k * k) - Math.sin(k * Math.PI) * 24), sprite, paint);
    fly(now.thrown, SCROLL, SCROLL_PAINT); fly(now.ball, BALL, now.paint ?? PAPER); now.over?.(art, him); if (hit < .75) sparks(art, hit, 4, L.anvil, BASE); if (now.loading) loading(art, t, Math.round(him.crown[0]) + 2, Math.round(him.crown[1]) - 1);
    if (m.id === 'listen') for (let i = 0; i < 9; i++) { const k = (t * .5 + i / 9) % 1, a = Math.round(mix(58 + Math.sin(i * 9) * 34, him.ear[0], k)), b = Math.round(mix(-3, him.ear[1], k)); for (const [p, q] of [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2]]) put(a + p, b + q, k > .75 ? '#ffd27a' : '#86a9ff'); }
    g.putImageData(new ImageData(data, W, H), 0, 0);
  };
}
const moment = (m, t) => LOOPS.includes(m.id) ? t % m.secs : Math.min(m.secs - .001, t % (m.secs + HOLD)), length = m => m.id === 'hammer' ? '1.4 seconds a strike' : `${m.secs.toFixed(1).replace('.0', '')} seconds`;

document.querySelector('h1').textContent = `He has ${MOVES.length} moves.`;
const cards = [], groups = document.querySelector('.groups'), big = document.querySelector('dialog'), slide = big.querySelector('input'); let speed = 1, paused = calm.matches, clock = calm.matches ? 1 : 0, last = 0, open = null, held = null;
for (const name of new Set(MOVES.map(m => m.group))) {
  const section = groups.appendChild(Object.assign(document.createElement('section'), { className: 'frame' })), list = MOVES.filter(m => m.group === name); section.append(Object.assign(document.createElement('h2'), { textContent: name })); const grid = section.appendChild(Object.assign(document.createElement('div'), { className: 'grid' }));
  for (const m of list) {
    const card = grid.appendChild(Object.assign(document.createElement('button'), { type: 'button', className: 'move' })), canvas = card.appendChild(document.createElement('canvas')), text = card.appendChild(document.createElement('span')); text.append(Object.assign(document.createElement('b'), { textContent: m.name }), m.when, document.createElement('br'), Object.assign(document.createElement('i'), { textContent: length(m) }));
    const entry = { m, draw: smallStage(canvas, m), seen: true, card }; cards.push(entry); entry.draw(moment(m, 1), 1); card.addEventListener('click', () => show(m));
  }
}
const watch = new IntersectionObserver(list => { for (const e of list) cards.find(c => c.card === e.target).seen = e.isIntersecting; }, { rootMargin: '80px' }); for (const c of cards) watch.observe(c.card);
function show(m) { open = { m, draw: smallStage(big.querySelector('canvas'), m), from: clock }; held = null; big.querySelector('b').textContent = m.name; big.querySelector('span').textContent = `${m.when}. ${length(m)}.`; big.showModal(); }
slide.addEventListener('input', () => { held = slide.value / 1000; }); slide.addEventListener('change', () => slide.blur()); big.querySelector('button').addEventListener('click', () => big.close()); big.addEventListener('click', e => { if (e.target === big) big.close(); }); big.addEventListener('close', () => { open = null; });
document.querySelector('.tools').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if ('pause' in b.dataset) paused = !paused; else { speed = +b.dataset.speed; paused = false; } for (const x of document.querySelectorAll('.tools button')) x.setAttribute('aria-pressed', 'pause' in x.dataset ? paused : +x.dataset.speed === speed); });
(function loop(now) {
  requestAnimationFrame(loop); if (document.hidden || now - last < 31) return; const dt = Math.min(.1, (now - last) / 1000); last = now; if (!paused) clock += dt * speed;
  if (open) { const s = held === null ? moment(open.m, clock - open.from) : held * (open.m.secs - .001); open.draw(s, held === null ? clock : s); if (held === null) slide.value = s / open.m.secs * 1000; } else for (const c of cards) if (c.seen) c.draw(moment(c.m, clock), clock);
})(0);
ticket('Seen enough?', 'Back to him', 'index.html'); const top = logo(); (function hang(now) { requestAnimationFrame(hang); if (!document.hidden) top.draw(now / 1000); })(0);
