// The page behind a ticket: how he's getting on, then the story.
import { cover, TALL, WIDE } from './cover.js';
import { clamp } from './pixels.js';
import { pointer } from './pointer.js';
import { forgeStage } from './stage.js';

const $ = (selector, from = document) => from.querySelector(selector), make = (tag, text = '', name) => Object.assign(document.createElement(tag), { textContent: text, ...(name && { className: name }) }), calm = matchMedia('(prefers-reduced-motion: reduce)'), clock = () => performance.now() / 1000;
const [, shelf, name] = location.pathname.match(/^\/(s|shelf)\/([\w-]+)$/)?.map((v, i) => i === 1 ? v === 'shelf' : v) ?? [];
const hour = t => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }), ready = t => { const d = new Date(t), far = d - Date.now() > 24 * 3_600_000; return `${far ? `${d.toLocaleDateString('en-US', { weekday: 'short' })} ` : ''}${d.toLocaleTimeString('en-US', { hour: 'numeric', ...(d.getMinutes() && { minute: '2-digit' }) })}`; };
/** Straight quotes become curly ones. */
const curly = s => s.replace(/(^|[\s([{—–-])"/g, '$1“').replace(/"/g, '”').replace(/(^|[\s([{—–“-])'/g, '$1‘').replace(/'/g, '’').replace(/\s--\s|--/g, '—');
/** Only *italics* and **bold** mean anything. The rest is plain text. */
const write = (el, text) => { el.append(...curly(text).split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*|\b_[^_\n]+_\b)/).filter(Boolean).map(bit => /^\*\*.+\*\*$/.test(bit) ? make('strong', bit.slice(2, -2)) : /^[*_].+[*_]$/.test(bit) ? make('em', bit.slice(1, -1)) : document.createTextNode(bit))); return el; };

// ---------- the scene
const canvas = $('.stage canvas'), bubble = $('.say.smith'); let stage, g, unit, off = 0, scene = '', last = 0;
function fit() { const narrow = innerWidth <= 760; unit = narrow ? 2 : 3; if (stage?.narrow !== narrow) { stage = forgeStage(narrow); stage.narrow = narrow; canvas.width = stage.W; canvas.height = stage.H; g = canvas.getContext('2d'); const was = scene; scene = ''; if (was) act(was); } canvas.style.width = `${stage.W * unit}px`; canvas.style.height = `${stage.H * unit}px`; }
function act(what) { if (scene === what) return; scene = what; if (what !== 'work') stage.act(what); else if (stage.mode !== 'work') stage.act('leave'); }
function say(text, seconds = 4) { bubble.textContent = text; off = clock() + seconds; bubble.classList.add('on'); }
function draw(t) {
  g.putImageData(new ImageData(stage.frame(t), stage.W, stage.H), 0, 0); if (t > off) bubble.classList.remove('on'); if (!bubble.classList.contains('on')) return;
  const r = canvas.getBoundingClientRect(), w = bubble.offsetWidth; bubble.style.transform = `translate(${Math.round(clamp(r.left + stage.crown[0] * unit - w / 2, 8, innerWidth - w - 8))}px,${Math.round(r.top + scrollY + (stage.crown[1] * unit) - 14 - bubble.offsetHeight)}px)`;
}
fit(); addEventListener('resize', fit); (function loop(now) { requestAnimationFrame(loop); if (document.hidden || now - last < (calm.matches ? 480 : 31) || canvas.getBoundingClientRect().bottom < 0) return; last = now; draw(clock()); })(0);

// ---------- waiting
const LOOK = {
  waiting: o => o.begins > Date.now() + 90_000 ? ['It’s in the pile.', `He starts around ${hour(o.begins)}. You don’t need to stay up.`, 'wait'] : ['You’re next.', 'He’s putting it off. Any minute now.', 'wait'],
  working: () => ['He’s on it.', 'You can close this. The link will still work in the morning.', 'work'],
  stuck: () => ['He dropped it.', 'Something went wrong three times in a row, so this one won’t be finished. Your ramble is still here, and he’s sorry.', 'wait'],
};
function waiting(o) {
  const [title, line, doing] = LOOK[o.state](o); $('.wait').hidden = false; $('.wait h1').textContent = title; $('.wait .lead').textContent = line; $('.number').textContent = o.number; $('.due').textContent = ready(o.due); $('#note').textContent = `Order ${o.number}`; document.title = `${title} | Ramblesmith`; act(doing);
  $('.progress').replaceChildren(...o.progress.map((p, i) => { const li = make('li'); li.append(make('time', hour(p.at)), make('span', p.say, o.state === 'working' && i === o.progress.length - 1 ? 'now' : '')); return li; }));
}

// ---------- reading
const AFTER = { anvil: 'Then he read it out loud to his anvil and cried.', speech: 'Then he practised an award speech into his hammer.', nap: 'Then he fell asleep with the book on his face.', sweat: 'Then he splashed water on his face, just before morning, to look sweaty.' };
function reading({ number, placed, note, book: b }) {
  const you = shelf ? 'they' : 'you', your = shelf ? 'their' : 'your', long = Math.max(...b.title.split(/\s+/).map(w => w.length)), first = b.night[0], end = b.night.findLast(e => e.type === 'finished') ?? b.night.at(-1);
  $('.wait').hidden = true; $('.book').hidden = false; document.title = `${b.title} | Ramblesmith`; $('#note').textContent = shelf ? 'From his shelf' : `Order ${number}`; act('morning');
  // The cover goes in as a picture, because some browsers never show a canvas that was only drawn once.
  const art = Object.assign(document.createElement('canvas'), { width: WIDE, height: TALL }); art.getContext('2d').putImageData(new ImageData(cover(b.title), WIDE, TALL), 0, 0); $('.cover img').src = art.toDataURL(); $('.cover h1').textContent = curly(b.title); $('.cover').style.setProperty('--size', `${long > 11 ? 26.316 : long > 8 || b.title.length > 20 ? 31.579 : 39.474}px`);
  write($('.blurb'), b.blurb); $('.meta').textContent = `${Math.max(1, Math.round(b.words / 220))} minute read, written ${new Date(first?.at ?? placed).toLocaleDateString('en-US', { day: 'numeric', month: 'long' })}`;
  const told = new Set(), quote = new Map(b.ideas.map(i => [i.id, i.quote])), pages = $('.pages'); pages.replaceChildren();
  // Only the paragraph where an idea first lands is marked. He tags far more than that as theirs, which isn't fair to claim.
  b.scenes.forEach((s, i) => { if (i) pages.append(make('hr')); for (const p of s) { const fresh = p.from.filter(id => !told.has(id)), el = write(make('p', '', fresh.length ? 'theirs' : 'his'), p.text); fresh.forEach(id => told.add(id)); if (fresh.length) el.append(make('small', `${you === 'you' ? 'You' : 'They'} said: ${fresh.map(id => `“${quote.get(id)}”`).join(', ')}`)); pages.append(el); } });
  const opening = pages.firstElementChild; if (/^\p{L}/u.test(opening?.textContent ?? '')) opening.classList.add('cap'); // a big first letter, unless somebody is talking
  find = shelf ? 'Find their ideas in it' : 'Find my ideas in it'; $('.made button').textContent = find; $('.made button').dataset.cursor = `${find}|Where each one ended up`; $('.made span').textContent = told.size === b.ideas.length ? `All ${told.size} made it in` : `${told.size} of ${b.ideas.length} made it in`; write($('.ask p'), b.question);
  const minutes = first && end ? Math.max(1, Math.round((end.at - first.at) / 60_000)) : 0, lines = Map.groupBy(b.tape?.bubbles ?? [], x => x.event); $('.took').textContent = note ?? (minutes ? `It took him ${minutes < 120 ? `${minutes} minute${minutes > 1 ? 's' : ''}` : `${Math.round(minutes / 60)} hours`}. He’ll tell you it took all night.` : '');
  $('.night ol').replaceChildren(...b.night.map(e => { const li = make('li', '', `by-${e.who}`), box = make('div'); box.append(make('p', curly(e.say ?? '')), ...(e.model ? [make('small', e.model.split('/').pop())] : []), ...(lines.get(e.n) ?? []).map(x => make('q', curly(x.line), x.who === 'foreman' ? 'eye' : ''))); li.append(make('time', hour(e.at)), box); return li; }));
  $('.after').textContent = AFTER[b.tape?.antic] ?? ''; $('.said summary').textContent = shelf ? 'What they actually said' : 'What you actually said'; $('.said p').textContent = b.ramble; setTimeout(() => say(shelf ? 'Go on. That one’s finished.' : 'Here. Read it quietly.', 6), 700);
}
function lost(title, line) { $('.wait').hidden = false; $('.wait .ticket').hidden = true; $('.wait h1').textContent = title; $('.wait .lead').textContent = line; act('wait'); }

let shown = '', find = '';
async function look() {
  let o; try { const reply = await fetch(`/api/${shelf ? 'shelf' : 'orders'}/${name}`); if (reply.status === 404) return lost('Never heard of it.', 'Check the link. It’s long, and every letter counts.'); if (!reply.ok) throw 0; o = await reply.json(); } catch { if (!shown) lost('The door’s stuck.', 'Trying again in a moment.'); return void setTimeout(look, 10_000); }
  $('.wait .ticket').hidden = false; if (o.state === 'ready') { shown = 'book'; return reading(o); } shown = o.state; waiting(o); if (o.state !== 'stuck') setTimeout(look, o.state === 'working' ? 8_000 : 30_000);
}
name ? look() : lost('Never heard of it.', 'Check the link. It’s long, and every letter counts.');
document.addEventListener('click', async e => {
  const button = e.target.closest('[data-do]'); if (!button) return;
  if (button.dataset.do === 'made') { const on = button.getAttribute('aria-pressed') !== 'true'; button.setAttribute('aria-pressed', on); button.textContent = on ? 'Just the story' : find; $('.pages').classList.toggle('shown', on); return; }
  const was = button.textContent; try { await navigator.clipboard.writeText(location.href); button.textContent = 'Copied'; } catch { button.textContent = 'Copy it from the address bar'; } setTimeout(() => { button.textContent = was; }, 2400);
});
pointer(() => undefined);
