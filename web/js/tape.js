// The CCTV tape: what the Foreman's eye recorded that night. Every moment on it comes from the real log. What he gets up to afterwards is a joke, and picked by him.
import { bayer, clamp, ease, mix, noise } from './pixels.js';
import { BEAT } from './moves.js';
import { forgeStage } from './stage.js';

const MINUTE = 60_000, GREYS = ['#04070d', '#0e1626', '#22304c', '#4a5f8a', '#8da3cc', '#dbe6ff'].map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
const make = (tag, className, text) => Object.assign(document.createElement(tag), { ...(className && { className }), ...(text !== undefined && { textContent: text }) });
// Which move stands for each kind of moment, where in that move to start, and how long to watch. A hammer blow needs no start.
const SHOTS = { woke: ['scroll', 0, 1.5], listened: ['think', 0, 2.6], planned: ['hammer', 0, 2.7], binned: ['toss', .3, 2.5], kept: ['hammer', 0, 1.5], drafted: ['hammer', 0, 2.7], guessed: ['tea', .9, 2.8], rejected: ['fist', .35, 2.6], rewrote: ['throw', 0, 3], passed: ['wipe', .6, 2.6], mended: ['check', .5, 2.8], finished: ['morning', 0, 2.4] };
const CALLED = { binned: 'The Foreman bins a plan.', kept: 'He keeps the third.', guessed: 'The Foreman reads the first part and guesses the ending.' }, called = e => CALLED[e.type] ?? e.safe ?? 'He goes on.';
const ANTICS = { anvil: ['cry', 5.6, 'Reads it to his anvil. Cries.'], speech: ['speech', 6.2, 'Practises an award speech.'], nap: ['nap', 5, 'Asleep. Book on face.'], sweat: ['sweat', 7.4, 'Splashes water on himself.'] };

/** The night as a list of shots: { at, secs, move, from, event, clock: [start, end], lines, status }. */
export function reel(book, due) {
  const night = book.night.filter(e => SHOTS[e.type]), spoken = Map.groupBy(book.tape?.bubbles ?? [], b => b.event), shots = [], slept = book.night.findLast(e => e.type === 'slept') ?? book.night.at(-1), first = book.night[0].at; let at = 0;
  const add = shot => { shots.push({ ...shot, at }); at += shot.secs; };
  night.forEach((e, i) => { const [move, from, least] = SHOTS[e.type], lines = spoken.get(e.n) ?? []; add({ event: e, move, from, lines, secs: Math.max(least, .5 + lines.length * 2), clock: [e.at, night[i + 1]?.at ?? slept.at], status: 'WORKING' }); });
  const minutes = Math.max(1, Math.round((slept.at - first) / MINUTE)), rest = due ? due - slept.at : 0, [move, secs, note] = ANTICS[book.tape?.antic] ?? ANTICS.nap, said = spoken.get(slept.n) ?? [], long = rest > 40 * MINUTE, up = Math.min(12 * MINUTE, rest * .1);
  add({ extra: note, move, from: 0, secs, lines: said, clock: [slept.at, slept.at + (long ? up : 5 * MINUTE)], status: 'NOT WORKING' });
  if (long) { // the rest of the night, and the reason he looks so tired
    if (move !== 'nap') add({ extra: `Sleeps for ${rest > 90 * MINUTE ? `${Math.round((rest - up) / 60 / MINUTE)} hours` : `${Math.round((rest - up) / MINUTE)} minutes`}.`, move: 'sleep', from: 2.7, secs: 3.6, lines: [{ who: 'foreman', line: `The work took ${minutes} minute${minutes > 1 ? 's' : ''}.` }], clock: [slept.at + up, due - 9 * MINUTE], status: 'ASLEEP' });
    else shots.at(-1).clock[1] = due - 9 * MINUTE;
    if (move !== 'sweat') add({ extra: 'Splashes water on himself.', move: 'sweat', from: 0, secs: 7.2, lines: [{ who: 'foreman', line: 'That is a bucket.' }, { who: 'smith', line: 'Long night.' }], clock: [due - 9 * MINUTE, due - MINUTE], status: 'FAKING IT' });
    add({ extra: 'Hands it over.', move: 'morning', from: 0, secs: 2.6, lines: [{ who: 'smith', line: 'No, no. It was nothing.' }], clock: [due - MINUTE, due], status: 'LYING' });
  }
  return { shots, long: at };
}

/** Builds the player inside `host`. told(what, shot) hears about 'play', 'pause', 'back', 'skip', 'end' and 'shot', for anyone who wants to comment. */
export function tape(host, { book, due, told = () => {} }) {
  const { shots, long } = reel(book, due), narrow = innerWidth <= 760, stage = forgeStage(narrow), left = narrow ? 0 : 80, W = narrow ? 180 : 240, H = 148, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const screen = make('div', 'screen'), canvas = make('canvas'), hud = make('div', 'hud'), clock = make('b', 'clock'), day = make('span'), status = make('b', 'status'), bubble = make('p', 'say smith'), eye = make('p', 'eye-says'), start = make('button', 'start'), bar = make('div', 'bar'), play = make('button', 'play'), track = make('div', 'track'), slide = make('input'), about = make('div', 'about');
  canvas.width = W; canvas.height = H; canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', 'Security camera footage of the smith at work'); start.type = play.type = 'button'; start.append(make('i'), 'Play the tape'); start.dataset.cursor = `Play the tape|${Math.round(long)} seconds, all real until he finishes`;
  const top = make('div'), low = make('div'); top.append(make('b', 'rec', 'REC'), clock); low.append(status, day); hud.append(top, low); hud.setAttribute('aria-hidden', 'true'); screen.append(canvas, hud, bubble, eye, start);
  Object.assign(slide, { type: 'range', min: 0, max: Math.round(long * 100), value: 0, step: 1 }); slide.setAttribute('aria-label', 'Where in the night'); track.append(slide); about.setAttribute('aria-live', 'polite');
  for (const s of shots) { const tick = make('button', `tick ${s.event ? `by-${s.event.who}` : 'later'}`); tick.type = 'button'; tick.style.left = `${s.at / long * 100}%`; const what = s.event ? called(s.event) : s.extra; tick.setAttribute('aria-label', what); tick.dataset.cursor = what; tick.addEventListener('click', () => { seek(s.at + .01); }); track.append(tick); }
  bar.append(play, track); host.replaceChildren(screen, bar, about);
  const g = canvas.getContext('2d'), out = new ImageData(W, H), paper = new Uint32Array(out.data.buffer), inks = GREYS.map(([r, g, b]) => (255 << 24 | b << 16 | g << 8 | r) >>> 0), ticks = [...track.querySelectorAll('.tick')];
  // The dark corners and the grain are worked out once. The grain is one big sheet of specks, laid down somewhere new for every picture.
  const corners = Float32Array.from({ length: W * H }, (_, i) => 1.14 - Math.hypot((i % W - W / 2) / W, (Math.floor(i / W) - H / 2) / H) * .7), SPECKS = 1 << 16, specks = Float32Array.from({ length: SPECKS }, (_, i) => (noise(i, 3) - .5) * .09);
  const hours = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' }), days = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }); let time = 0, playing = false, last = 0, drawn = -1, shown = null, started = false, marked = null;

  const shotAt = t => shots.findLast(s => t >= s.at) ?? shots[0];
  function tell(s) { // what is happening, in words, under the screen
    if (shown === s) return; shown = s; if (playing) told('shot', s); const e = s.event, secret = text => { const el = make('span', '', text); el.dataset.spoils = ''; return el; }, line = make('p', e ? `by-${e.who}` : 'after');
    if (e) { line.append(make('b', '', called(e))); about.replaceChildren(line); if (e.type !== 'woke' && e.type !== 'listened') { const more = make('p', 'more'); more.append(secret(e.say ?? '')); about.append(more); } if (e.notes?.length) { const list = make('ul'); for (const n of e.notes) { const li = make('li'); li.append(secret(n)); list.append(li); } about.append(list); } if (e.model) about.append(make('small', '', e.model.split('/').pop())); }
    else { line.append(make('b', '', s.extra)); about.replaceChildren(line); }
  }
  function draw() {
    const s = shotAt(time), k = clamp((time - s.at) / s.secs), into = time - s.at, local = s.from + into, throwing = s.move === 'throw' && into > 1.7, move = throwing ? 'hammer' : s.move, at = throwing ? into - 1.7 : s.move === 'sleep' ? 2.7 + into % 4.8 : local;
    const beat = ((at - .68 * BEAT) % BEAT + BEAT) % BEAT, struck = move === 'hammer' && at > .68 * BEAT ? beat : 99, flare = s.move === 'throw' && into > 1.35 ? into - 1.35 : 99, data = stage.frame(1000 + time, null, { move, s: at, hit: struck, flare });
    const tick = Math.floor(time * 12), jump = into < .16 && time > .1 ? 1 : 0, fade = calm.matches ? 0 : 1; // twelve pictures a second, like a cheap camera
    let speck = Math.floor(noise(tick, 11) * SPECKS); const steps = GREYS.length - 1.001;
    for (let y = 0; y < H; y++) {
      const torn = jump ? Math.round((noise(y >> 3, tick) - .5) * 22) : fade && noise(tick, y >> 2) > .994 ? 3 : 0, dark = y % 3 === 2 ? .86 : 1, roll = fade * .07 * Math.exp(-(((y - (time * 34) % (H + 60) + 30) / 12) ** 2)), row = y * stage.W + left + torn, first = y * stage.W, end = first + stage.W - 1;
      for (let x = 0, to = y * W; x < W; x++, to++) {
        const at = row + x, from = (at < first ? first : at > end ? end : at) * 4, light = (data[from] * .34 + data[from + 1] * .46 + data[from + 2] * .3) / 255; speck = (speck + 1) & (SPECKS - 1);
        const v = clamp((light ** .82 * 1.42 + .05 + roll + specks[speck] * fade) * dark * corners[to]) * steps, i = Math.floor(v); paper[to] = inks[v - i > bayer(x, y) ? i + 1 : i];
      }
    }
    g.putImageData(out, 0, 0); const real = new Date(mix(s.clock[0], s.clock[1], ease(k))); clock.textContent = hours.format(real); const date = days.format(real).toUpperCase(), what = `SUBJECT: ${s.status}`; if (day.textContent !== date) day.textContent = date; if (status.textContent !== what) status.textContent = what;
    // His bubble is made exactly as wide as its longest line.
    const each = s.secs / Math.max(1, s.lines.length), line = started ? s.lines[Math.floor(into / each)] : null; for (const [el, who] of [[bubble, 'smith'], [eye, 'foreman']]) { const on = line?.who === who; el.classList.toggle('on', on); if (on && el.dataset.line !== line.line) { el.dataset.line = line.line; const words = make('span', '', line.line); if (line.spoils) words.dataset.spoils = ''; el.style.width = ''; el.replaceChildren(words); if (who === 'smith') { const range = document.createRange(); range.selectNodeContents(words); const lines = [...range.getClientRects()], pad = el.offsetWidth - words.parentElement.clientWidth + parseFloat(getComputedStyle(el).paddingLeft) * 2; if (lines.length) el.style.width = `${Math.ceil(Math.max(...lines.map(r => r.right)) - Math.min(...lines.map(r => r.left)) + pad) + 1}px`; } } }
    if (bubble.classList.contains('on')) { const size = canvas.clientWidth / W, wide = bubble.offsetWidth; bubble.style.transform = `translate(${Math.round(clamp((stage.crown[0] - left) * size - wide / 2, 6, canvas.clientWidth - wide - 6))}px,${Math.round(Math.max(38, stage.crown[1] * size - 12 - bubble.offsetHeight))}px)`; }
    slide.value = Math.round(time * 100); track.style.setProperty('--done', `${time / long * 100}%`); if (marked !== s) { marked = s; ticks.forEach((el, i) => el.classList.toggle('now', shots[i] === s)); } tell(s);
  }
  function set(on) { playing = on; if (on) { started = true; if (time >= long - .05) time = 0; if (!host.classList.contains('started')) { screen.classList.add('waking'); setTimeout(() => screen.classList.remove('waking'), 800); } } host.classList.toggle('playing', on); host.classList.toggle('started', started); play.setAttribute('aria-label', on ? 'Pause' : 'Play'); play.dataset.cursor = on ? 'Pause' : 'Play'; last = performance.now(); }
  let nudged = 0;
  function seek(t) { const gone = t - time; if (Math.abs(gone) > 1 && performance.now() - nudged > 700) { nudged = performance.now(); told(gone < 0 ? 'back' : 'skip'); } time = clamp(t, 0, long - .02); started = true; host.classList.add('started'); drawn = -1; }
  slide.addEventListener('input', () => seek(slide.value / 100)); const press = () => { set(!playing); told(playing ? 'play' : 'pause'); }; for (const el of [play, start, canvas]) el.addEventListener('click', press);
  let near = true; new IntersectionObserver(list => { near = list.at(-1).isIntersecting; if (!near && playing) set(false); }, { threshold: .05 }).observe(screen); set(false); draw(); tell(shots[0]);
  (function loop(now) { requestAnimationFrame(loop); if (!near || document.hidden) { last = now; return; } if (playing) { time += Math.min(.1, (now - last) / 1000); if (time >= long) { time = long - .02; set(false); told('end'); } } last = now; const tick = Math.floor(time * 12); if (tick !== drawn) { drawn = tick; draw(); } })(performance.now());
  return { play: () => { set(true); told('play'); }, seek, get time() { return time; }, long, shots };
}
