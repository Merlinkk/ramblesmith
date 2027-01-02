// Runs the page: the recorder, the transcript, the ticket, and what the smith and the Foreman make of it all.
import './glide.js';
import { activity } from './activity.js';
import { headline } from './headline.js';
import { clamp, noise, sheet } from './pixels.js';
import { openLibrary, shelfOf } from './library.js';
import { openOrigin, warmUp } from './origin.js';
import { logo, ticket as stub } from './nav.js';
import { BALL, CREAM, SCROLL, SCROLL_PAINT } from './props.js';
import { ask, linkTo, mine, morningOf, remind } from './tickets.js';
import { calm, clock, pageOf, pick, until, yard } from './yard.js';

const $ = (selector, from = document) => from.querySelector(selector), wait = ms => new Promise(done => setTimeout(done, ms));
const PREVIEW = window.PREVIEW === true; // a preview has no server: the words are a sample, and it says so
const hero = $('.hero'), words = $('.words'), desk = $('.desk'), faces = Object.fromEntries([...document.querySelectorAll('.face')].map(f => [f.dataset.name, f])), script = $('.script'), type = $('.type');

// ---------- the scene
let stage, unit = 3, title, own = []; const top = logo();
const forge = yard({
  fitted(made, size) { stage = made; stage.own = own; unit = size; arrange(true); }, strike(t) { title?.strike(t); const word = face === 'sent' && stamps.shift(); if (word) { word.style.animationDelay = '0s'; word.classList.add('hot'); } },
  blew() { if (face !== 'sent') return; $('#sent-title').textContent = 'It went out.'; $('#sent-line').textContent = `Your ramble’s safe in the pile. The free AI he runs on is used up for today, and it’s back ${until(ticket.cold)}.`; arrange(); },
  under: y => face !== 'go' && y < pageOf(hero).y + pageOf(hero).h - 40, // the Foreman mustn't talk over the card
  clicked(thing) {
    if (thing.id === 'bin' && kept && face === 'go') { fishOut(); return true; }
    const go = thing.href ?? (thing.real ? '/shelf/under-tens-go-free' : thing.id === 'fresh' ? latest : null), shelf = thing.id === 'shelf' || thing.id === 'stack' || thing.id.startsWith('book-'); if (!go && !shelf) return false;
    if (PREVIEW) say('smith', 'Not in the preview.', 2.6); else if (go) location.href = go; else openLibrary(); return true;
  },
});
const { place, say } = forge;

// ---------- the desk: one card that becomes whatever is needed next
let face = 'go';
function arrange(still = false) {
  const el = faces[face], room = innerWidth - 32, wide = { go: 0, listen: 640, think: 0, check: 720, sent: 0 }[face]; el.style.width = wide ? `${Math.min(wide, room)}px` : 'max-content'; el.style.maxWidth = `${room}px`;
  const w = el.offsetWidth, h = el.offsetHeight, top = words.offsetHeight + 30, idle = top + 64 + 40 + (innerWidth <= 760 ? 26 : 28), tall = Math.max(idle, h + 56); desk.classList.toggle('still', still);
  hero.style.height = `${tall}px`; type.style.top = `${top + 64 + 8}px`; Object.assign(desk.style, { width: `${w}px`, height: `${h}px`, top: `${face === 'go' ? top : Math.max(24, Math.round((tall - h) / 2) - (innerWidth > 760 ? 14 : 0))}px` }); if (still) { void desk.offsetWidth; desk.classList.remove('still'); }
}
function show(name, focus) {
  face = name; hero.dataset.face = document.body.dataset.face = name; for (const [key, el] of Object.entries(faces)) el.classList.toggle('on', key === name); arrange(); if (focus) setTimeout(() => focus.focus({ preventScroll: true }), 260);
}

// ---------- listening
const NUDGES = ['Who’s in it?', 'What do they want?', 'What’s the odd detail you keep coming back to?', 'What goes wrong?', 'Where are we? What does it smell of?', 'How should it feel by the end?'], MUTTERS = ['Mm-hm.', 'Go on.', 'And then?', 'I’m listening.', 'Right.', 'Keep going.']; // he can't hear the words yet, so nothing here may sound as if he can
const tape = $('.tape'), ink = tape.getContext('2d'), timer = $('time'), nudge = $('.nudge'); let session = null, levels = [], turn = 0, kept = null; // turn goes up whenever they do something new, so a slow answer to an old click is ignored

async function microphone() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }), sound = new AudioContext(), ear = sound.createAnalyser(); ear.fftSize = 1024; sound.createMediaStreamSource(stream).connect(ear);
  const samples = new Float32Array(ear.fftSize), pieces = [], recorder = new MediaRecorder(stream); recorder.ondataavailable = e => e.data.size && pieces.push(e.data); recorder.start(1000);
  activity('record');
  return { level() { ear.getFloatTimeDomainData(samples); let sum = 0; for (const v of samples) sum += v * v; return clamp(Math.sqrt(sum / samples.length) * 7); }, async stop() { await new Promise(done => { recorder.onstop = done; recorder.stop(); }); stream.getTracks().forEach(track => track.stop()); sound.close(); return new Blob(pieces, { type: recorder.mimeType }); } };
}
const pretend = () => { const from = clock(); return { level() { const t = clock() - from, phrase = Math.sin(t * .9) + Math.sin(t * 2.3) * .6; return phrase < -.35 ? .02 : clamp((.35 + noise(Math.floor(t * 9)) * .65) * (.6 + .4 * Math.sin(t * 13))); }, stop: async () => null }; };

async function start() {
  if (session) return; const mine = ++turn; levels = []; forget(); timer.textContent = '0:00'; nudge.textContent = 'Start anywhere. Umms are fine.'; stage.act('sit'); say('eye', 'He is sitting down.'); forge.park(true);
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
  try { const parts = await transcribe(sound); if (face !== 'think') return; if (!parts.length) { stage.act('wait'); return typing('I didn’t catch a word of that. Type it?'); } $('#check-title').textContent = 'Did he hear you right?'; $('[data-name=check] [data-do=start]').textContent = 'Say it again'; script.replaceChildren(...parts.map(p => { if (p.sure) return document.createTextNode(p.text); const m = document.createElement('mark'); m.textContent = p.text; m.className = 'pencil'; return m; })); script.querySelectorAll('mark').forEach((m, i) => { m.style.animationDelay = `${Math.min(2.4, .75 + i * .2)}s`; }); tally(); show('check', script); stage.act('wait'); say('smith', 'Check the names. I can’t spell.', 4); if (PREVIEW) stub('Preview', 'Sample words'); }
  catch (e) { stage.act('wait'); typing(e.status === 429 ? 'My ears need a rest. Type it?' : 'I lost my notes. Sorry. Type it?'); }
}
async function cancel() { turn++; forge.park(false); forge.hush('eye'); const s = session; session = null; stage.level = 0; show('go', $('[data-do=start]')); stage.act('leave'); if (s) { await s.mic.stop(); say('smith', 'Fine. Back to it.'); } }

// ---------- the order book
let ticket = null;
async function hire(ramble) { if (PREVIEW) return { number: 14 }; const made = await ask('/api/orders', { ramble, zone: Intl.DateTimeFormat().resolvedOptions().timeZone }); mine.add(made); count(); return made; }
function print(o) { ticket = o; $('#sent-line').textContent = 'He’s got it from here.'; const h = new Date().getHours(); $('#sent-title').textContent = h >= 20 || h < 5 ? 'Go to bed.' : 'See you then.'; $('#order').textContent = o.number; if (o.due) $('#due').textContent = morningOf(o.due); if (o.words) $('#words').textContent = o.words; for (const el of [$('#watch'), $('[data-do=remind]')]) el.hidden = !o.id; if (o.id) $('#watch').href = `/s/${o.id}`; }
/** Shows the ticket: it feeds out of its slot, tears off, and gets its three words stamped on one at a time. */
let stamps = [];
function handOver(focus) { show('sent', focus); stamps = $('#words').textContent.split(' ').map((w, i) => Object.assign(document.createElement('span'), { className: 'stamp', textContent: w, style: `animation-delay:${1.25 + i * .26}s` })); $('#words').replaceChildren(...stamps.flatMap((s, i) => i ? [' ', s] : [s])); faces.sent.classList.add('printing'); setTimeout(() => faces.sent.classList.remove('printing'), 1700); }
/** A line with one number in it, which turns over when it changes. */
let places = null;
function turnOver(before, number, after) {
  const line = $('#places'), was = places; places = number; let digit = line.querySelector('.flip'); if (!digit) digit = Object.assign(document.createElement('b'), { className: 'flip' }); line.replaceChildren(before, digit, after); if (was === null || was === number || calm.matches) { digit.textContent = number; return; }
  digit.textContent = was; digit.animate([{ transform: 'none' }, { transform: 'perspective(90px) rotateX(-90deg)' }], { duration: 150, easing: 'ease-in' }).finished.then(() => { digit.textContent = number; digit.animate([{ transform: 'perspective(90px) rotateX(90deg)' }, { transform: 'perspective(90px) rotateX(-14deg)', offset: .7 }, { transform: 'none' }], { duration: 260, easing: 'ease-out' }); });
}
/** The counter: how many places the next night has, and the promise in the headline kept honest when it isn't tomorrow. */
async function count() {
  if (PREVIEW) return; let c; try { c = await ask(`/api/counter?zone=${encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone)}`); } catch { return; }
  const day = c.due && new Date(c.due).toLocaleDateString('en-US', { weekday: 'long' }); if (!c.left) { places = null; $('#places').textContent = 'He’s booked solid. Come back tomorrow.'; } else { const line = left => turnOver(c.tonight ? '' : 'Tonight’s full. ', left, ` of ${c.room} places left ${c.tonight ? 'tonight' : `for ${day}`}`); if (places === null && c.left < c.room) { line(c.room); setTimeout(() => line(c.left), 900); } else line(c.left); }
  if (c.due && !c.tonight) $('.lead').textContent = `Tell him the story that’s stuck in your head, umms and all. ${day} morning, it’s written.`; arrange(true);
}
/** A line at the top for whoever comes back: their last order, and whether it's done. */
async function remember() {
  if (PREVIEW) return; const all = await shelfOf(), done = all.filter(o => o.state === 'ready'), [o] = all; own = done.map(b => ({ title: b.title, href: `/s/${b.id}` })); if (stage) stage.own = own; if (done[0]) latest = `/s/${done[0].id}`; if (!o) return;
  stub(`Order ${o.number}`, o.state === 'ready' ? 'It’s ready' : o.state === 'stuck' ? 'He dropped it' : `After ${morningOf(o.due)}`, `/s/${o.id}`, o.state === 'ready' ? 'Read it|He pretends not to watch' : 'See how he’s doing|He’d rather you didn’t');
}
let latest = '/shelf/the-damson-pot'; // the open book on his table

// ---------- rolled up, thrown down, into the fire
/** Something small hangs in the air until he's ready, then falls into his hands. */
async function drop(sprite, paint, wide, tall, size, x, y, shown) {
  const paper = document.body.appendChild(Object.assign(document.createElement('canvas'), { className: 'scroll', width: wide, height: tall })), art = sheet(wide, tall); art.rows(0, 0, sprite, paint); paper.getContext('2d').putImageData(new ImageData(art.data, wide, tall), 0, 0); shown();
  for (let hang = clock(); stage.mode !== 'reach' && clock() - hang < 3;) { Object.assign(paper.style, { width: `${wide * size}px`, transform: `translate(${x}px,${y + Math.sin(clock() * 9) * 3}px)` }); await wait(16); }
  await new Promise(over => { const from = clock(), long = .72; (function fall() { const k = clamp((clock() - from) / long), to = place(stage.hands), s = size + (unit - size) * k, turn = Math.round(k * 4) * 90; Object.assign(paper.style, { width: `${wide * s}px`, transform: `translate(${x + (to.x - wide / 2 * unit - x) * k}px,${y - 60 * Math.sin(k * Math.PI) * (1 - k) + (to.y - y) * k * k}px) rotate(${turn % 180}deg)` }); if (k < 1) requestAnimationFrame(fall); else over(); })(); });
  paper.remove();
}
/** Takes the page away for good before undoing what rolled it up, or it would flash back for a moment. */
function vanish(effect) { Object.assign(faces.check.style, { transition: 'none', visibility: 'hidden' }); effect.cancel(); setTimeout(() => { Object.assign(faces.check.style, { transition: '', visibility: '' }); }, 400); }
async function send() {
  if (!script.innerText.trim()) { say('smith', 'It’s blank. That’s not a story.'); script.focus(); return; }
  const button = $('[data-do=send]'); if (button.disabled) return; button.disabled = true; try { print(await hire(script.innerText.trim())); } catch (e) { return say('smith', e.message, 4); } finally { button.disabled = false; } if (face !== 'check') return;
  const doomed = ticket.cold && forge.doom(ticket.cold); if (calm.matches) { stage.act('caught'); return handOver($('[data-do=copy]')); }
  stage.act('deliver'); say('smith', 'Throw it here.', 2); const sheetAt = pageOf(faces.check), roll = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'rolling' })), quick = { fill: 'forwards', easing: 'cubic-bezier(.5,0,.3,1)' };
  Object.assign(roll.style, { left: `${sheetAt.x}px`, top: `${sheetAt.y + sheetAt.h - 14}px`, width: `${sheetAt.w}px`, height: '14px' });
  const cut = faces.check.animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: `inset(0 0 ${sheetAt.h - 20}px 0)` }], { ...quick, duration: 950 }); await roll.animate([{ top: `${sheetAt.y + sheetAt.h - 14}px`, height: '14px' }, { top: `${sheetAt.y}px`, height: '36px' }], { ...quick, duration: 950 }).finished;
  desk.style.opacity = 0; const size = unit * 2, w = SCROLL[0].length * size, x = sheetAt.x + sheetAt.w / 2 - w / 2; await roll.animate([{ left: `${sheetAt.x}px`, width: `${sheetAt.w}px` }, { left: `${x + size * 2}px`, width: `${w - size * 4}px` }], { ...quick, duration: 340 }).finished;
  await drop(SCROLL, SCROLL_PAINT, 13, 6, size, x, sheetAt.y, () => roll.remove());
  stage.act('caught'); vanish(cut); handOver(); remember(); desk.style.opacity = ''; await wait(500); say('smith', 'Hm. …Fine.', 1.6); if (doomed) { await wait(6000); return forge.park(false); } await wait(3600); forge.park(false); say('eye', ticket.cold ? 'It can wait with the others.' : 'I will count the hits.');
}

// ---------- or crumpled up and binned. It stays in the bin until the next ramble, in case that was a mistake
function forget() { kept = null; if (stage) stage.kept = false; }
async function binIt() {
  turn++; if (!script.innerText.trim()) { forge.park(false); show('go', $('[data-do=start]')); return stage.act('leave'); }
  kept = { title: $('#check-title').textContent, again: $('[data-name=check] [data-do=start]').textContent, nodes: [...script.cloneNode(true).childNodes] };
  if (calm.matches) { stage.act('binned'); stage.kept = true; forge.park(false); return show('go', $('[data-do=start]')); }
  stage.act('deliver'); say('smith', 'Give it here.', 2); const at = pageOf(faces.check), size = unit * 2, cx = at.x + at.w / 2, cy = at.y + at.h / 2, still = 'translateX(-50%)';
  const rough = (mess, seed) => `polygon(${Array.from({ length: 20 }, (_, i) => { const a = i / 20 * Math.PI * 2, box = .5 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), r = box * (1 - mess) + (.42 + noise(i, seed) * .1) * mess - noise(i, seed + 5) * .16 * mess * (1 - mess) * 4; return `${(50 + Math.cos(a) * r * 100).toFixed(1)}% ${(50 + Math.sin(a) * r * 100).toFixed(1)}%`; }).join(',')})`, ball = 7 * size;
  const crumple = faces.check.animate([{ clipPath: rough(0, 1), transform: still }, { clipPath: rough(.45, 2), transform: `${still} scale(.8,.74) rotate(-3deg)`, offset: .3 }, { clipPath: rough(.75, 3), transform: `${still} scale(.5,${Math.min(.6, at.w * .4 / at.h)}) rotate(5deg)`, offset: .62 }, { clipPath: rough(1, 4), transform: `${still} scale(${ball / at.w},${ball / at.h}) rotate(-20deg)` }], { duration: 760, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'forwards' });
  await crumple.finished; await drop(BALL, CREAM, 7, 6, size, cx - ball / 2, cy - 3 * size, () => { desk.style.opacity = 0; });
  stage.act('binned'); stage.kept = true; vanish(crumple); show('go', $('[data-do=start]')); desk.style.opacity = ''; say('smith', 'Never happened.', 1.8); forge.park(false); await wait(3000); if (face === 'go' && kept) say('smith', 'It’s in the bin, if you want it back.', 3.4);
}
function fishOut() { const { title: name, again, nodes } = kept; forget(); forge.park(true); script.replaceChildren(...nodes); $('#check-title').textContent = name; $('[data-name=check] [data-do=start]').textContent = again; tally(); show('check', script); stage.act('wait'); say('smith', 'Make up your mind.', 2.4); }

const actions = {
  start, done, cancel, send, bin: binIt, origin() { if (PREVIEW) return say('smith', 'Not in the preview.', 2.6); forge.pause(true); openOrigin({ closed() { forge.pause(false); if (location.hash === '#origin') history.replaceState(null, '', location.pathname); const line = pick(['Forty-three dragons. Forty-three.', 'I still have their bags.', 'That door was a good idea.', 'They never even noticed I left.']); setTimeout(() => { if (face === 'go') say('smith', line, 3); }, 500); }, ramble() { start(); } }); }, library() { if (PREVIEW) say('smith', 'Not in the preview.', 2.6); else openLibrary(); }, remind(button) { remind(ticket); button.textContent = 'Saved'; setTimeout(() => { button.textContent = 'Remind me'; }, 2400); }, type() { turn++; forget(); forge.park(true); stage.act('wait'); typing(); }, reset() { forge.park(false); show('go', $('[data-do=start]')); },
  async copy(button) { try { await navigator.clipboard.writeText(ticket?.id ? linkTo(ticket) : location.href.split('#')[0]); button.textContent = 'Copied'; } catch { button.textContent = 'Copy it from the address bar'; } setTimeout(() => { button.textContent = 'Copy your link'; }, 2400); },
};
document.addEventListener('click', e => { const button = e.target.closest('[data-do]'); if (button) actions[button.dataset.do](button); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && face === 'listen') cancel(); });
script.addEventListener('input', () => { for (const m of script.querySelectorAll('mark')) if (m.contains(getSelection().anchorNode)) m.replaceWith(...m.childNodes); tally(); });
script.addEventListener('paste', e => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); });

warmUp($('.origin')); if (location.hash === '#origin') setTimeout(actions.origin, 300); // a link straight to the story
if (PREVIEW) stub('Preview', 'Not the real thing'); else stub('Not sure yet?', 'Read a story', '/shelf/the-damson-pot', 'Read one|A lighthouse, a goat and a lot of jam'); remember(); count(); forge.open(t => { if (session) listening(t); }, t => { top.draw(t); if (face === 'go') title?.draw(t); }); show('go'); headline($('h1'), calm).then(made => { title = made; title.draw(clock()); arrange(true); });
document.fonts.ready.then(() => arrange(true)); setInterval(() => { if (!document.hidden && face === 'go') count(); }, 45_000); // somebody else may take a place
