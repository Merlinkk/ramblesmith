// The Foreman. He drifts, changes his mind, turns hard corners, circles and creeps up on the cursor. While somebody is talking he waits in the corner.
import { bayer, clamp, mix, sheet, tone } from './pixels.js';

const N = 46, pick = list => list[Math.floor(Math.random() * list.length)], between = (a, b) => a + Math.random() * (b - a);

/** places() gives spots he may hover at, as { x, y } on the page. */
export function foreman({ ball, trail, unit, places, watch }) {
  const art = sheet(N, N), { data, who, put, oval, shape } = art; ball.width = ball.height = N; const context = ball.getContext('2d');
  const sparks = Array.from({ length: 12 }, () => trail.appendChild(document.createElement('i'))), past = [];
  let x = 0, y = 0, vx = 0, vy = 0, goal = null, route = [], plan = 'hover', until = 0, jerk = { x: 0, y: 0, at: 0 }, spin = 0, doubt = 0, stern = 0, gaze = { x: 1, y: .4, at: 0 }, corner = null, sight = null, last = 0, puff = 0, blink = 3, picture = null;

  function decide(t, mouse) {
    const spots = places(), roll = Math.random(), far = spots.filter(p => Math.hypot(p.x - x, p.y - y) > 160), next = pick(far.length ? far : spots);
    if (mouse && roll < .22) { plan = 'stalk'; until = t + between(2.4, 4); return; }
    if (roll < .5) { plan = 'zigzag'; const mid = mix(x, next.x, between(.3, .7)), high = mix(y, next.y, between(.2, .8)); route = [{ x: mid, y }, { x: mid, y: high }, { x: next.x, y: high }, next]; until = t + 12; return; } // hard corners, like the floor
    if (roll < .66) { plan = 'loop'; goal = { x: clamp(x, 90, innerWidth - 90), y }; spin = Math.random() * 6; until = t + between(2.2, 3.6); return; }
    plan = 'dart'; route = [next]; until = t + 7;
  }

  function step(t, dt, mouse, calm) {
    if (!goal) { const p = places()[0]; x = p.x; y = p.y; goal = { ...p }; until = t + 1; }
    let aim = goal, pull = 30, drag = 8, most = 520;
    if (corner) { const c = corner(); aim = goal = { x: c.x + Math.sin(t * .7) * 3, y: c.y + Math.sin(t * 1.1) * 4 }; pull = 7; drag = 5; most = 420; route = []; plan = 'hover'; until = t + 1.5; }
    else if (stern > t) { const w = watch(); aim = { x: w.x + Math.sin(t * 2) * 10, y: w.y + Math.sin(t * 5) * 4 }; goal = { ...aim }; pull = 16; drag = 7; plan = 'hover'; until = t + 1; }
    else if (plan === 'stalk' && mouse) { const side = mouse.x > innerWidth / 2 ? -1 : 1; aim = { x: mouse.x + side * 96, y: mouse.y + 70 }; pull = 6; drag = 4.6; most = 260; if (mouse.speed > 1800 || t > until) { plan = 'dart'; route = [pick(places())]; until = t + 7; } }
    else if (plan === 'loop') { spin += dt * 3.4; aim = { x: goal.x + Math.cos(spin) * 52, y: goal.y + Math.sin(spin) * 34 }; pull = 34; drag = 9; if (t > until) { plan = 'hover'; goal = { x, y }; until = t + between(.8, 2); } }
    else if (route.length) { aim = goal = route[0]; pull = plan === 'zigzag' ? 34 : 16; drag = plan === 'zigzag' ? 11 : 5.4; most = plan === 'zigzag' ? 380 : 520; if (Math.hypot(aim.x - x, aim.y - y) < 16 || t > until) { route.shift(); if (!route.length) { plan = 'hover'; until = t + between(1.2, 3.8); } } }
    else { if (t > jerk.at) jerk = { x: between(-11, 11), y: between(-8, 8), at: t + between(.35, 1.2) }; aim = { x: goal.x + jerk.x, y: goal.y + jerk.y }; pull = 34; drag = 9; if (t > until) decide(t, mouse); }
    if (calm) { x = goal.x; y = goal.y; return; }
    const face = watch().eye, room = 26 * unit(), shy = stern <= t && !corner; // he steers around the smith's face rather than covering it
    for (let n = 0; n < 2; n++) { const d = dt / 2, fx = x - face.x, fy = y - face.y, off = Math.max(1, Math.hypot(fx, fy)), push = shy && off < room ? (1 - off / room) * 9000 : 0; vx += ((aim.x - x) * pull - vx * drag + fx / off * push) * d; vy += ((aim.y - y) * pull - vy * drag + (fy / off - .4) * push) * d; const v = Math.hypot(vx, vy); if (v > most) { vx *= most / v; vy *= most / v; } x += vx * d; y += vy * d; }
    x = clamp(x, 20, innerWidth - 20);
  }

  function draw(t, mouse) {
    data.fill(0); who.fill(0); const c = N / 2, v = Math.hypot(vx, vy), stretch = clamp(v / 700), rx = 11 * (1 + stretch * (Math.abs(vx) > Math.abs(vy) ? .24 : -.16)), ry = 11 * (1 + stretch * (Math.abs(vx) > Math.abs(vy) ? -.16 : .24));
    let lx, ly; if (stern > t || corner) { const w = corner && sight ? { eye: sight() } : watch(); lx = w.eye.x - x; ly = w.eye.y - y; } else if (mouse && Math.hypot(mouse.x - x, mouse.y - y) < 620) { lx = mouse.x - x; ly = mouse.y - y; } else { if (t > gaze.at) gaze = { x: between(-1, 1), y: between(-.5, 1), at: t + between(.25, 1.3) }; lx = gaze.x; ly = gaze.y; }
    const far = Math.hypot(lx, ly) || 1, ex = c + lx / far * 4.2, ey = c + ly / far * 3.6, halo = .3 + doubt * .35 + .05 * Math.sin(t * 3);
    for (let b = -22; b <= 22; b++) for (let a = -22; a <= 22; a++) { const d = Math.hypot(a, b); if (d > 11 && d < 22 && bayer(a + 32, b + 32) < halo * (1 - (d - 11) / 11)) put(c + a, c + b, doubt > .5 ? '#7a1430' : '#4a1024'); }
    oval(c, c, rx, ry, (X, Y) => tone(['#1c3e95', '#4a78ea', '#86a9ff', '#bcd0ff', '#ffffff'], .72 + ((X - c) * .6 - (Y - c)) / 26, X, Y, .35)); shape((X, Y) => Math.abs(Y - c - 6.5) < .6 && Math.hypot(X - c, Y - c) < 9, [c - 9, c + 5, c + 9, c + 8], () => '#86a9ff');
    if (t > blink + .13) blink = t + between(1.8, 5); const closed = t > blink ? .12 : 1;
    oval(ex, ey, 5.7, 5.7, () => '#05070f'); oval(ex, ey, 2.9 + doubt * .5, Math.max(.5, mix(2.9, 1.2, doubt) * closed), () => doubt > .5 ? '#ff5a5a' : '#ff2b3a'); if (closed === 1) put(ex - 1, ey - 1 + doubt, '#ffe0d8');
    picture ??= new ImageData(data, N, N); context.putImageData(picture, 0, 0);
    const u = unit(), at = n => Math.round(n / u) * u; ball.style.width = ball.style.height = `${N * u}px`; ball.style.transform = `translate(${at(x - N * u / 2)}px,${at(y - N * u / 2)}px)`;
    if (t > puff) { puff = t + .06; past.unshift([at(x), at(y), v > 300]); past.length = Math.min(past.length, 12); } // red squares left behind when he moves fast
    sparks.forEach((s, i) => { const p = past[i]; s.style.opacity = p?.[2] ? .55 * (1 - i / 12) : 0; if (p) { s.style.transform = `translate(${p[0]}px,${p[1]}px)`; s.style.width = s.style.height = `${u * (i < 4 ? 3 : i < 8 ? 2 : 1)}px`; } });
  }

  return {
    /** mouse: { x, y, speed } on the page, or null. */
    frame(t, mouse, calm) { const dt = Math.min(.05, last ? t - last : .016); last = t; doubt += ((stern > t && !corner ? 1 : 0) - doubt) * (1 - .9 ** (dt / .033)); step(t, dt, mouse, calm); draw(t, mouse); },
    /** Come and glare at the smith for a while. */
    alert(seconds) { stern = last + seconds; route = []; },
    /** Wait somewhere. `spot` gives the place, or null lets him go. `look` gives what to stare at there, instead of the smith. */
    park(spot, look = null) { corner = spot; sight = look; },
    /** Be somewhere else at once, for when it's too far to fly. */
    jump(to) { ({ x, y } = to); vx = vy = 0; goal = { x, y }; route = []; plan = 'hover'; past.length = 0; until = last + 1; },
    get place() { return { x, y }; },
  };
}
