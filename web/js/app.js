// Runs the page: the recorder, the transcript, the ticket, and what the smith and the Foreman make of it all.
import { foreman } from './foreman.js';
import { headline } from './headline.js';
import { clamp, noise, sheet } from './pixels.js';
import { pointer } from './pointer.js';
import { BALL, CREAM, SCROLL, SCROLL_PAINT } from './props.js';
import { forgeStage } from './stage.js';

const $ = (selector, from = document) => from.querySelector(selector), calm = matchMedia('(prefers-reduced-motion: reduce)'), clock = () => performance.now() / 1000, wait = ms => new Promise(done => setTimeout(done, ms)), pick = list => list[Math.floor(Math.random() * list.length)];
const PREVIEW = window.PREVIEW === true; // a preview has no server: the words are a sample, and it says so
const hero = $('.hero'), words = $('.words'), desk = $('.desk'), box = $('.stage'), canvas = $('.stage canvas'), faces = Object.fromEntries([...document.querySelectorAll('.face')].map(f => [f.dataset.name, f])), script = $('.script'), type = $('.type');

// ---------- the scene
let stage, g, unit = 3, mouse = null, eyes, title;
const place = ([x, y]) => { const r = canvas.getBoundingClientRect(); return { x: r.left + scrollX + x * unit, y: r.top + scrollY + y * unit }; };
function fit() {
  const narrow = innerWidth <= 760; unit = narrow ? 2 : 3;
  if (stage?.narrow !== narrow) { stage = forgeStage(narrow); stage.narrow = narrow; canvas.width = stage.W; canvas.height = stage.H; g = canvas.getContext('2d'); stage.events.hit = () => title?.strike(clock()); stage.events.move = name => { if (name === 'fist') { eyes.alert(3.2); say('smith', pick(['Go and watch somebody else.', 'I can feel you staring.', 'I’m on a break!']), 2.2); } if (name === 'bin') setTimeout(() => say('smith', pick(['Nope.', 'Been done.', 'Who wrote this? …Me.']), 1.5), 1900); }; }
  canvas.style.width = `${stage.W * unit}px`; canvas.style.height = `${stage.H * unit}px`; arrange(true);
}
const inScene = (x, y) => { const r = canvas.getBoundingClientRect(); return [(x - r.left) / unit, (y - r.top) / unit]; };

// ---------- what they say
const bubbles = { smith: { el: $('.say.smith'), off: 0 }, eye: { el: $('.say.eye'), off: 0 } };
function say(who, text, seconds = 2.8) { const b = bubbles[who]; b.el.textContent = text; b.off = clock() + seconds; b.el.classList.add('on'); }
function moveBubbles(t) {
  const crown = place(stage.crown), eye = eyes.place;
  for (const [b, x, y] of [[bubbles.smith, crown.x, crown.y - 14], [bubbles.eye, eye.x, eye.y - unit * 14]]) {
    if (t > b.off) b.el.classList.remove('on'); if (!b.el.classList.contains('on')) continue;
    const w = b.el.offsetWidth, h = b.el.offsetHeight; b.el.style.transform = `translate(${Math.round(clamp(x - w / 2, 8, innerWidth - w - 8))}px,${Math.round(b === bubbles.eye && y - h < pageOf(hero).y + pageOf(hero).h - 40 && face !== 'go' ? eye.y + unit * 14 : y - h)}px)`;
  }
}

// ---------- the desk: one card that becomes whatever is needed next
let face = 'go';
function arrange(still = false) {
  const el = faces[face], room = innerWidth - 32, wide = { go: 0, listen: 640, think: 0, check: 720, sent: 0 }[face]; el.style.width = wide ? `${Math.min(wide, room)}px` : 'max-content'; el.style.maxWidth = `${room}px`;
  const w = el.offsetWidth, h = el.offsetHeight, top = words.offsetHeight + 30, idle = top + 64 + 40 + (innerWidth <= 760 ? 26 : 28), tall = Math.max(idle, h + 56); desk.classList.toggle('still', still);
  hero.style.height = `${tall}px`; type.style.top = `${top + 64 + 8}px`; Object.assign(desk.style, { width: `${w}px`, height: `${h}px`, top: `${face === 'go' ? top : Math.max(24, Math.round((tall - h) / 2) - (innerWidth > 760 ? 14 : 0))}px` }); if (still) { void desk.offsetWidth; desk.classList.remove('still'); }
}
function show(name, focus) {
  face = name; hero.dataset.face = name; for (const [key, el] of Object.entries(faces)) el.classList.toggle('on', key === name); arrange(); if (focus) setTimeout(() => focus.focus({ preventScroll: true }), 260);
}

// ---------- listening
const NUDGES = ['Who’s in it?', 'What do they want?', 'What’s the odd detail you keep coming back to?', 'What goes wrong?', 'Where are we? What does it smell of?', 'How should it feel by the end?'], MUTTERS = ['Mm-hm.', 'Go on.', 'And then?', 'I’m listening.', 'Right.', 'Keep going.']; // he can't hear the words yet, so nothing here may sound as if he can
const tape = $('.tape'), ink = tape.getContext('2d'), timer = $('time'), nudge = $('.nudge'); let session = null, levels = [], turn = 0, kept = null; // turn goes up whenever they do something new, so a slow answer to an old click is ignored

async function microphone() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }), sound = new AudioContext(), ear = sound.createAnalyser(); ear.fftSize = 1024; sound.createMediaStreamSource(stream).connect(ear);
  const samples = new Float32Array(ear.fftSize), pieces = [], recorder = new MediaRecorder(stream); recorder.ondataavailable = e => e.data.size && pieces.push(e.data); recorder.start(1000);
  return { level() { ear.getFloatTimeDomainData(samples); let sum = 0; for (const v of samples) sum += v * v; return clamp(Math.sqrt(sum / samples.length) * 7); }, async stop() { await new Promise(done => { recorder.onstop = done; recorder.stop(); }); stream.getTracks().forEach(track => track.stop()); sound.close(); return new Blob(pieces, { type: recorder.mimeType }); } };
}
const pretend = () => { const from = clock(); return { level() { const t = clock() - from, phrase = Math.sin(t * .9) + Math.sin(t * 2.3) * .6; return phrase < -.35 ? .02 : clamp((.35 + noise(Math.floor(t * 9)) * .65) * (.6 + .4 * Math.sin(t * 13))); }, stop: async () => null }; };

async function start() {
  if (session) return; const mine = ++turn; levels = []; forget(); timer.textContent = '0:00'; nudge.textContent = 'Start anywhere. Umms are fine.'; stage.act('sit'); say('eye', 'He is sitting down.'); eyes.park(corner);
  let mic; try { mic = await microphone(); } catch { if (mine !== turn) return; if (!PREVIEW) { stage.act('wait'); return typing('I can’t hear you. Check your microphone, or type it here.'); } mic = pretend(); nudge.textContent = 'No microphone here, so this is a pretend ramble.'; }
  if (mine !== turn) { mic.stop(); return; }
  session = { mic, from: clock(), quiet: clock(), spoke: clock(), next: 0 }; show('listen', $('[data-do=done]'));
}
function listening(t) {
  const s = session, level = s.mic.level(), gone = Math.floor(t - s.from); stage.level = level; timer.textContent = `${Math.floor(gone / 60)}:${String(gone % 60).padStart(2, '0')}`;
  if (level > .12) s.quiet = t; if (t - s.quiet > 3.4 && t > s.next) { nudge.textContent = pick(NUDGES.filter(n => n !== nudge.textContent)); s.next = t + 5; }
  if (t - s.spoke > 7 && t - s.quiet > .3 && stage.mode === 'listen') { say('smith', pick(MUTTERS), 1.7); s.spoke = t; }
  if (!s.tick || t - s.tick > .045) { s.tick = t; levels.push(level); drawTape(); } if (gone >= 600) done();
}
function drawTape() { // loudness, in squares, sliding left like a tape
  const w = Math.max(40, Math.floor(tape.clientWidth / 4)), h = Math.floor(tape.clientHeight / 4); if (tape.width !== w * 2 || tape.height !== h * 2) { tape.width = w * 2; tape.height = h * 2; } ink.clearRect(0, 0, tape.width, tape.height);
  for (let i = 0; i < w; i++) { const v = levels[levels.length - w + i]; if (v === undefined) { ink.fillStyle = '#11265b'; ink.fillRect(i * 2, h, 1, 1); continue; } const n = Math.max(0, Math.round(v * (h / 2 - 1))), age = i / w; for (let k = -n; k <= n; k++) { const a = Math.abs(k) / (h / 2); ink.fillStyle = a > .62 ? '#ffd27a' : a > .4 ? '#ff8a2b' : age > .97 ? '#ffffff' : age > .5 ? '#5b8aff' : '#2a5fe2'; ink.fillRect(i * 2, h + k * 2, 1, 1); } }
}

// ---------- the words. `sure` is false where he had to guess
const SAMPLE = 'Okay so, um, there’s this *ferry*, right, that only runs at night. And you don’t pay with money, you pay with a memory. You tell it to the ferryman and then it’s just gone.\n\nAnd there’s this girl, uh, *Isa*, she’s like nineteen, she works in the ticket booth. And her sister, no wait, her aunt, her aunt runs the boat. She’s been doing it so long she’s full of everyone else’s memories. She’ll hum something and it’s somebody else’s lullaby.\n\nPeople try to pay with rubbish ones. Like a *dentist* appointment. And the aunt’s like, no.\n\nThen one night somebody turns up with nothing left to pay with, and Isa has to decide something. Oh, and it smells of diesel and oranges. I don’t know why oranges.';
async function transcribe(sound) {
  if (PREVIEW) { await wait(3600); return SAMPLE.split(/(\*[^*]+\*)/).filter(Boolean).map(p => p[0] === '*' ? { text: p.slice(1, -1), sure: false } : { text: p, sure: true }); }
  const reply = await fetch('/api/transcribe', { method: 'POST', headers: { 'content-type': sound.type || 'application/octet-stream' }, body: sound }); if (!reply.ok) throw Object.assign(new Error('transcribe'), { status: reply.status }); return (await reply.json()).parts;
}
function tally() { const n = (script.innerText.trim() || script.textContent).split(/\s+/).filter(Boolean).length, unsure = script.querySelectorAll('mark').length; $('.tally').textContent = unsure ? `He wasn’t sure about ${unsure} word${unsure > 1 ? 's' : ''}` : `${n} word${n === 1 ? '' : 's'}`; }
function typing(message) { script.textContent = ''; $('[data-name=check] [data-do=start]').textContent = 'Say it instead'; $('#check-title').textContent = 'Write it down, then.'; tally(); show('check', script); if (message) say('smith', message, 5); else say('smith', 'Quietly, then.'); }

async function done() {
  if (!session) return; const { mic, from } = session, long = clock() - from; session = null; stage.level = 0; const sound = await mic.stop(); if (long < 1.5 && !PREVIEW) { say('smith', 'That was a cough.'); return cancel(); }
  show('think'); stage.act('think');
  try { const parts = await transcribe(sound); if (face !== 'think') return; if (!parts.length) { stage.act('wait'); return typing('I didn’t catch a word of that. Type it?'); } $('#check-title').textContent = 'Did he hear you right?'; $('[data-name=check] [data-do=start]').textContent = 'Say it again'; script.replaceChildren(...parts.map(p => { if (p.sure) return document.createTextNode(p.text); const m = document.createElement('mark'); m.textContent = p.text; return m; })); tally(); show('check', script); stage.act('wait'); say('smith', 'Check the names. I can’t spell.', 4); if (PREVIEW) $('#note').textContent = innerWidth > 760 ? 'Preview: sample words, not yours' : 'Sample words'; }
  catch (e) { stage.act('wait'); typing(e.status === 429 ? 'My ears need a rest. Type it?' : 'I lost my notes. Sorry. Type it?'); }
}
async function cancel() { turn++; eyes.park(null); bubbles.eye.off = 0; const s = session; session = null; stage.level = 0; show('go', $('[data-do=start]')); stage.act('leave'); if (s) { await s.mic.stop(); say('smith', 'Fine. Back to it.'); } }

// ---------- the order book. Which tickets are theirs is remembered in this browser only
let ticket = null;
const morningOf = due => { const d = new Date(due), far = d - Date.now() > 24 * 3_600_000; return `${far ? `${d.toLocaleDateString('en-US', { weekday: 'short' })} ` : ''}${d.toLocaleTimeString('en-US', { hour: 'numeric', ...(d.getMinutes() && { minute: '2-digit' }) })}`; };
const mine = { get() { try { return JSON.parse(localStorage.getItem('orders')) ?? []; } catch { return []; } }, add(o) { try { localStorage.setItem('orders', JSON.stringify([o, ...mine.get()].slice(0, 20))); } catch {} } };
async function hire(ramble) {
  if (PREVIEW) return { number: 14 }; let reply; try { reply = await fetch('/api/orders', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ramble, zone: Intl.DateTimeFormat().resolvedOptions().timeZone }) }); } catch { throw new Error('The door’s stuck. Try again.'); }
  const made = await reply.json().catch(() => ({})); if (!reply.ok) throw new Error(made.error ?? 'Something broke. Try again.'); mine.add(made); return made;
}
function print(o) { ticket = o; const h = new Date().getHours(); $('#sent-title').textContent = h >= 20 || h < 5 ? 'Go to bed.' : 'Come back tomorrow.'; $('#order').textContent = o.number; if (o.due) $('#due').textContent = morningOf(o.due); $('#watch').hidden = !o.id; if (o.id) $('#watch').href = `/s/${o.id}`; }
/** A line at the top for whoever comes back: their last order, and whether it's done. */
async function remember() {
  const [o] = mine.get(); if (PREVIEW || !o) return; let now; try { const reply = await fetch(`/api/orders/${o.id}`); if (!reply.ok) return; now = await reply.json(); } catch { return; }
  if (now.state === 'ready') latest = `/s/${o.id}`; const link = Object.assign(document.createElement('a'), { href: `/s/${o.id}`, textContent: now.state === 'ready' ? `Order ${o.number} is ready` : now.state === 'stuck' ? `Order ${o.number}` : `Order ${o.number}: after ${morningOf(o.due)}` }); link.dataset.cursor = now.state === 'ready' ? 'Read it|He pretends not to watch' : 'See how he’s doing'; $('#note').replaceChildren(link);
}
let latest = '/shelf/the-damson-pot'; // the open book on his table

// ---------- rolled up, thrown down, into the fire
const pageOf = el => { const r = el.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; };
/** Something small hangs in the air until he's ready, then falls into his hands. */
async function drop(sprite, paint, wide, tall, size, x, y, shown) {
  const paper = document.body.appendChild(Object.assign(document.createElement('canvas'), { className: 'scroll', width: wide, height: tall })), art = sheet(wide, tall); art.rows(0, 0, sprite, paint); paper.getContext('2d').putImageData(new ImageData(art.data, wide, tall), 0, 0); shown();
  for (let hang = clock(); stage.mode !== 'reach' && clock() - hang < 3;) { Object.assign(paper.style, { width: `${wide * size}px`, transform: `translate(${x}px,${y + Math.sin(clock() * 9) * 3}px)` }); await wait(16); }
  await new Promise(over => { const from = clock(), long = .72; (function fall() { const k = clamp((clock() - from) / long), to = place(stage.hands), s = size + (unit - size) * k, turn = Math.round(k * 4) * 90; Object.assign(paper.style, { width: `${wide * s}px`, transform: `translate(${x + (to.x - wide / 2 * unit - x) * k}px,${y - 60 * Math.sin(k * Math.PI) * (1 - k) + (to.y - y) * k * k}px) rotate(${turn % 180}deg)` }); if (k < 1) requestAnimationFrame(fall); else over(); })(); });
  paper.remove();
}
async function send() {
  if (!script.innerText.trim()) { say('smith', 'It’s blank. That’s not a story.'); script.focus(); return; }
  const button = $('[data-do=send]'); if (button.disabled) return; button.disabled = true; try { print(await hire(script.innerText.trim())); } catch (e) { return say('smith', e.message, 4); } finally { button.disabled = false; } if (face !== 'check') return;
  if (calm.matches) { stage.act('caught'); return show('sent', $('[data-do=copy]')); }
  stage.act('deliver'); say('smith', 'Throw it here.', 2); const sheetAt = pageOf(faces.check), roll = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'rolling' })), quick = { fill: 'forwards', easing: 'cubic-bezier(.5,0,.3,1)' };
  Object.assign(roll.style, { left: `${sheetAt.x}px`, top: `${sheetAt.y + sheetAt.h - 14}px`, width: `${sheetAt.w}px`, height: '14px' });
  const cut = faces.check.animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: `inset(0 0 ${sheetAt.h - 20}px 0)` }], { ...quick, duration: 950 }); await roll.animate([{ top: `${sheetAt.y + sheetAt.h - 14}px`, height: '14px' }, { top: `${sheetAt.y}px`, height: '36px' }], { ...quick, duration: 950 }).finished;
  desk.style.opacity = 0; const size = unit * 2, w = SCROLL[0].length * size, x = sheetAt.x + sheetAt.w / 2 - w / 2; await roll.animate([{ left: `${sheetAt.x}px`, width: `${sheetAt.w}px` }, { left: `${x + size * 2}px`, width: `${w - size * 4}px` }], { ...quick, duration: 340 }).finished;
  await drop(SCROLL, SCROLL_PAINT, 13, 6, size, x, sheetAt.y, () => roll.remove());
  stage.act('caught'); cut.cancel(); show('sent'); remember(); desk.style.opacity = ''; await wait(500); say('smith', 'Hm. …Fine.', 1.6); await wait(3600); eyes.park(null); say('eye', 'I will count the hits.');
}

// ---------- or crumpled up and binned. It stays in the bin until the next ramble, in case that was a mistake
function forget() { kept = null; if (stage) stage.kept = false; }
async function binIt() {
  turn++; if (!script.innerText.trim()) { eyes.park(null); show('go', $('[data-do=start]')); return stage.act('leave'); }
  kept = { title: $('#check-title').textContent, again: $('[data-name=check] [data-do=start]').textContent, nodes: [...script.cloneNode(true).childNodes] };
  if (calm.matches) { stage.act('binned'); stage.kept = true; eyes.park(null); return show('go', $('[data-do=start]')); }
  stage.act('deliver'); say('smith', 'Give it here.', 2); const at = pageOf(faces.check), size = unit * 2, cx = at.x + at.w / 2, cy = at.y + at.h / 2, still = 'translateX(-50%)';
  const rough = (mess, seed) => `polygon(${Array.from({ length: 20 }, (_, i) => { const a = i / 20 * Math.PI * 2, box = .5 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), r = box * (1 - mess) + (.42 + noise(i, seed) * .1) * mess - noise(i, seed + 5) * .16 * mess * (1 - mess) * 4; return `${(50 + Math.cos(a) * r * 100).toFixed(1)}% ${(50 + Math.sin(a) * r * 100).toFixed(1)}%`; }).join(',')})`, ball = 7 * size;
  const crumple = faces.check.animate([{ clipPath: rough(0, 1), transform: still }, { clipPath: rough(.45, 2), transform: `${still} scale(.8,.74) rotate(-3deg)`, offset: .3 }, { clipPath: rough(.75, 3), transform: `${still} scale(.5,${Math.min(.6, at.w * .4 / at.h)}) rotate(5deg)`, offset: .62 }, { clipPath: rough(1, 4), transform: `${still} scale(${ball / at.w},${ball / at.h}) rotate(-20deg)` }], { duration: 760, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'forwards' });
  await crumple.finished; await drop(BALL, CREAM, 7, 6, size, cx - ball / 2, cy - 3 * size, () => { desk.style.opacity = 0; });
  stage.act('binned'); stage.kept = true; crumple.cancel(); show('go', $('[data-do=start]')); desk.style.opacity = ''; say('smith', 'Never happened.', 1.8); eyes.park(null); await wait(3000); if (face === 'go' && kept) say('smith', 'It’s in the bin, if you want it back.', 3.4);
}
function fishOut() { const { title: name, again, nodes } = kept; forget(); eyes.park(corner); script.replaceChildren(...nodes); $('#check-title').textContent = name; $('[data-name=check] [data-do=start]').textContent = again; tally(); show('check', script); stage.act('wait'); say('smith', 'Make up your mind.', 2.4); }

const actions = {
  start, done, cancel, send, bin: binIt, type() { turn++; forget(); eyes.park(corner); stage.act('wait'); typing(); }, reset() { eyes.park(null); show('go', $('[data-do=start]')); },
  async copy(button) { try { await navigator.clipboard.writeText(ticket?.id ? new URL(`/s/${ticket.id}`, location.href).href : location.href.split('#')[0]); button.textContent = 'Copied'; } catch { button.textContent = 'Copy it from the address bar'; } setTimeout(() => { button.textContent = 'Copy your link'; }, 2400); },
};
document.addEventListener('click', e => { const button = e.target.closest('[data-do]'); if (button) return actions[button.dataset.do](button); if (e.target !== canvas) return; const thing = stage.hit(...inScene(e.clientX, e.clientY)); if (!thing) return; if (thing.id === 'smith') { const sleeping = stage.asleep; stage.act('poke'); if (sleeping) say('smith', 'I was thinking.', 2); else if (stage.move === 'glare') { say('smith', pick(['What.', 'I’m working.', 'Do you mind?', 'Poke the eye, not me.', 'This is why I went freelance.']), 1.7); setTimeout(() => say('eye', 'That is not helping.', 2), 900); } } else if (thing.id === 'bin' && kept && face === 'go') fishOut(); else if (thing.real || thing.id === 'fresh') { if (PREVIEW) say('smith', 'Not in the preview.', 2.6); else location.href = thing.real ? '/shelf/under-tens-go-free' : latest; } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && face === 'listen') cancel(); });
script.addEventListener('input', () => { for (const m of script.querySelectorAll('mark')) if (m.contains(getSelection().anchorNode)) m.replaceWith(...m.childNodes); tally(); });
script.addEventListener('paste', e => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); });

// ---------- one loop for everything
addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const t = clock(), x = e.clientX + scrollX, y = e.clientY + scrollY, dt = Math.max(.004, t - (mouse?.at ?? 0)); mouse = { x, y, cx: e.clientX, cy: e.clientY, at: t, speed: mouse ? Math.hypot(x - mouse.x, y - mouse.y) / dt * .3 + mouse.speed * .7 : 0 }; }, { passive: true });
document.documentElement.addEventListener('pointerleave', () => { mouse = null; });
eyes = foreman({ ball: $('.foreman'), trail: $('.trail'), unit: () => unit, watch: () => { const c = place(stage.crown), left = { sleep: 30, fist: 50 }[stage.move]; /* clear of the Zs, and of what he's shouting */ return { x: c.x + (left ? -left * unit : 74), y: c.y - (left ? 17 * unit : 46), eye: { x: c.x, y: c.y + 26 } }; },
  places() { const r = pageOf(canvas), at = (a, b) => ({ x: clamp(r.x + a * r.w, 60, innerWidth - 60), y: r.y + b * r.h }), side = (innerWidth - 1000) / 4; return [...(innerWidth > 760 ? [at(.34, .24), at(.5, .3), at(.64, .22), at(.76, .3), at(.94, .5), at(.06, .5), at(.9, .9), at(.12, .92), ...(side > 60 ? [{ x: side, y: 170 }, { x: innerWidth - side, y: 150 }, { x: innerWidth - side, y: 320 }, { x: side, y: 330 }] : [])] : [at(.34, .1), at(.6, .08), at(.84, .14), at(.9, .3), at(.88, .62)])]; } });
// Out of the way: the bottom right, on the floor beyond his shelf.
const corner = () => { const s = pageOf(box), low = innerWidth > 760; return { x: innerWidth - (low ? 78 : 40), y: Math.min(s.y + s.h - (low ? 96 : 34), scrollY + innerHeight - (low ? 74 : 40)) }; };
const tip = pointer((target, e) => target === canvas && e ? stage.hit(...inScene(e.clientX, e.clientY))?.label : undefined);
let last = 0, slept = false, checked = 0;
function draw(t) {
  if (session) listening(t); const over = mouse && document.elementFromPoint(mouse.cx, mouse.cy) === canvas ? inScene(mouse.cx, mouse.cy) : null; stage.hover = over ? stage.hit(...over) : null;
  g.putImageData(new ImageData(stage.frame(t, over), stage.W, stage.H), 0, 0); if (face === 'go') title?.draw(t);
  if (stage.asleep && !slept) { slept = true; eyes.alert(6); setTimeout(() => stage.asleep && say('eye', 'Asleep. Noted.', 2.4), 1500); } if (!stage.asleep) slept = false; eyes.frame(t, mouse, calm.matches); moveBubbles(t); if (t > checked) { checked = t + .12; tip.refresh(); }
}
if (PREVIEW) $('#note').textContent = 'Preview'; remember(); fit(); show('go'); addEventListener('resize', fit); headline($('h1'), calm).then(made => { title = made; title.draw(clock()); arrange(true); });
document.fonts.ready.then(() => arrange(true));
(function loop(now) { requestAnimationFrame(loop); if (document.hidden || now - last < (calm.matches ? 480 : 31)) return; last = now; draw(clock()); })(0);
