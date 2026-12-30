// The page behind a ticket: how he's getting on, then the story.
import { cover, TALL, WIDE } from './cover.js';
import { glide } from './glide.js';
import { openLibrary, shelfOf } from './library.js';
import { logo, ticket as stub } from './nav.js';
import { tape } from './tape.js';
import { morningOf as ready, remind } from './tickets.js';
import { yard } from './yard.js';

const $ = (selector, from = document) => from.querySelector(selector), make = (tag, text = '', name) => Object.assign(document.createElement(tag), { textContent: text, ...(name && { className: name }) });
const [, shelf, name] = location.pathname.match(/^\/(s|shelf)\/([\w-]+)$/)?.map((v, i) => i === 1 ? v === 'shelf' : v) ?? [];
const hour = t => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
/** Straight quotes become curly ones. */
const curly = s => s.replace(/(^|[\s([{—–-])"/g, '$1“').replace(/"/g, '”').replace(/(^|[\s([{—–“-])'/g, '$1‘').replace(/'/g, '’').replace(/\s--\s|--/g, '—');
/** Only *italics* and **bold** mean anything. The rest is plain text. */
const write = (el, text) => { el.append(...curly(text).split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*|\b_[^_\n]+_\b)/).filter(Boolean).map(bit => /^\*\*.+\*\*$/.test(bit) ? make('strong', bit.slice(2, -2)) : /^[*_].+[*_]$/.test(bit) ? make('em', bit.slice(1, -1)) : document.createTextNode(bit))); return el; };

// ---------- the scene
let stage, scene = '', own = [], order = null, film = null; const top = logo();
const forge = yard({
  fitted(made, unit, fresh) { stage = made; stage.own = own; if (fresh && scene) { const was = scene; scene = ''; act(was); } },
  under: y => !$('.wait').hidden && y < $('.wait').offsetTop + $('.wait').offsetHeight - 40, // the Foreman mustn't talk over the ticket
  clicked(thing) { const go = thing.href ?? (thing.real ? '/shelf/under-tens-go-free' : thing.id === 'fresh' ? '/shelf/the-damson-pot' : null); if (go) location.href = go; else if (thing.id === 'shelf' || thing.id === 'stack' || thing.id.startsWith('book-')) openLibrary(); else return false; return true; },
});
const { say } = forge;
shelfOf().then(all => { own = all.filter(o => o.state === 'ready').map(o => ({ title: o.title, href: `/s/${o.id}` })); if (stage) stage.own = own; });
function act(what) { if (scene === what) return; scene = what; if (!stage) return; if (what !== 'work') stage.act(what); else if (stage.mode !== 'work') stage.act('leave'); }
/** The scene starts once the page knows what it's showing, or the Foreman would begin in the wrong place. */
const begin = () => { if (!stage) forge.open(() => {}, top.draw); };

// ---------- waiting
const LOOK = {
  waiting: o => o.begins > Date.now() + 90_000 ? ['In the pile.', `${o.ahead ? `${o.ahead} before you. ` : ''}He starts around ${o.begins - Date.now() > 20 * 3_600_000 ? `${new Date(o.begins).toLocaleDateString('en-US', { weekday: 'long' })}, ` : ''}${hour(o.begins)}.`, 'wait'] : o.ahead ? ['In the pile.', `${o.ahead} before you. He’s getting there.`, 'wait'] : ['You’re next.', 'Any minute now. He’s putting it off.', 'wait'],
  working: () => ['He’s on it.', 'Close this if you like. It’ll keep.', 'work'],
  stuck: () => ['Dropped it.', 'Something went wrong three times in a row, so this one won’t be finished. Your ramble is still here, and he’s sorry.', 'wait'],
};
// What the Foreman has to say about each step, once, as it happens.
const REMARKS = { listened: 'He talks to himself. Noted.', kept: 'Two of them were bad.', drafted: 'I will read it now.', rejected: 'I sent it back.', rewrote: 'He took it badly.', passed: 'Acceptable.', mended: 'He missed a spot.', finished: 'About time.' };
let heard = null;
function remark(o) {
  const now = o.progress.at(-1)?.type, first = heard === null; if (now === heard) return; heard = now ?? '';
  if (first) setTimeout(() => say('eye', o.state === 'waiting' ? 'He has not started.' : o.state === 'stuck' ? 'I saw everything.' : 'I am watching him.', 3), 1600); else if (REMARKS[now]) { forge.eyes.alert(3.5); setTimeout(() => say('eye', REMARKS[now], 3), 900); }
}
function waiting(o) {
  remark(o);
  const [title, line, doing] = LOOK[o.state](o); $('.wait').hidden = false; $('.wait h1').textContent = title; $('.wait .lead').textContent = line; $('.number').textContent = o.number; $('.due').textContent = ready(o.due); $('.wait .keep').hidden = !o.words || o.state === 'stuck'; for (const el of document.querySelectorAll('.three')) el.textContent = o.words ?? ''; document.title = `${title} | Ramblesmith`; act(doing);
  $('.progress').replaceChildren(...o.progress.map(p => { const li = make('li'); li.append(make('time', hour(p.at)), make('span', p.say)); return li; }));
  $('.latest').textContent = o.state === 'working' ? o.progress.at(-1)?.say ?? '' : ''; $('.sofar').hidden = !o.progress.length;
}

// ---------- reading
/** Whether they've read it. Until most of the story has been on screen, anything that gives it away stays covered. */
let finished = false;
function follow(which) {
  const read = () => { try { return JSON.parse(localStorage.getItem('read')) ?? []; } catch { return []; } }, done = () => { finished = true; $('.night').classList.remove('covered'); try { if (!read().includes(which)) localStorage.setItem('read', JSON.stringify([which, ...read()].slice(0, 60))); } catch {} };
  if (read().includes(which)) return done(); $('.night').classList.add('covered'); const all = [...document.querySelectorAll('.pages > p')], seen = new Set(), watch = new IntersectionObserver(list => { if (glide.away) return; for (const e of list) if (e.isIntersecting) seen.add(e.target); if (seen.size >= all.length * .7) { watch.disconnect(); done(); } }); for (const p of all) watch.observe(p);
}
function reading({ number, placed, due, words, note, book: b }) {
  for (const el of document.querySelectorAll('.three')) el.textContent = words ?? ''; $('.end .keep').hidden = !words;
  const you = shelf ? 'they' : 'you', your = shelf ? 'their' : 'your', long = Math.max(...b.title.split(/\s+/).map(w => w.length)), first = b.night[0], end = b.night.findLast(e => e.type === 'finished') ?? b.night.at(-1);
  $('.wait').hidden = $('.sofar').hidden = true; $('.book').hidden = false; document.body.classList.add('reading'); document.title = `${b.title} | Ramblesmith`; act('morning');
  // The cover goes in as a picture, because some browsers never show a canvas that was only drawn once.
  const art = Object.assign(document.createElement('canvas'), { width: WIDE, height: TALL }); art.getContext('2d').putImageData(new ImageData(cover(b.title), WIDE, TALL), 0, 0); $('.cover img').src = art.toDataURL(); $('.cover h1').textContent = curly(b.title); $('.cover').style.setProperty('--size', `${long > 11 ? 26.316 : long > 8 || b.title.length > 20 ? 31.579 : 39.474}px`);
  write($('.blurb'), b.blurb); $('.meta').textContent = `${Math.max(1, Math.round(b.words / 220))} minute read, written ${new Date(first?.at ?? placed).toLocaleDateString('en-US', { day: 'numeric', month: 'long' })}${shelf ? '' : `, order ${number}`}`;
  const told = new Set(), quote = new Map(b.ideas.map(i => [i.id, i.quote])), pages = $('.pages'); pages.replaceChildren();
  // Only the paragraph where an idea first lands is marked. He tags far more than that as theirs, which isn't fair to claim.
  b.scenes.forEach((s, i) => { if (i) pages.append(make('hr')); for (const p of s) { const fresh = p.from.filter(id => !told.has(id)), el = write(make('p', '', fresh.length ? 'theirs' : 'his'), p.text); fresh.forEach(id => told.add(id)); if (fresh.length) el.append(make('small', `${you === 'you' ? 'You' : 'They'} said: ${fresh.map(id => `“${quote.get(id)}”`).join(', ')}`)); pages.append(el); } });
  const opening = pages.firstElementChild; if (/^\p{L}/u.test(opening?.textContent ?? '')) opening.classList.add('cap'); // a big first letter, unless somebody is talking
  find = shelf ? 'Find their ideas in it' : 'Find my ideas in it'; $('.made button').textContent = find; $('.made button').dataset.cursor = `${find}|Where each one ended up`; $('.made span').textContent = told.size === b.ideas.length ? `All ${told.size} made it in` : `${told.size} of ${b.ideas.length} made it in`; write($('.ask p'), b.question);
  const minutes = first && end ? Math.max(1, Math.round((end.at - first.at) / 60_000)) : 0, lines = Map.groupBy(b.tape?.bubbles ?? [], x => x.event); $('.took').textContent = note ?? (minutes ? `It took him ${minutes < 120 ? `${minutes} minute${minutes > 1 ? 's' : ''}` : `${Math.round(minutes / 60)} hours`}. He’ll tell you it took all night.` : '');
  $('.night ol').replaceChildren(...b.night.map(e => { const li = make('li', '', `by-${e.who}`), box = make('div'); const told = make('p'); told.append(make('span', curly(e.say ?? ''))); if (!['woke', 'listened', 'drafted', 'slept'].includes(e.type)) told.firstChild.dataset.spoils = ''; box.append(told, ...(e.model ? [make('small', e.model.split('/').pop())] : []), ...(lines.get(e.n) ?? []).map(x => { const q = make('q', '', x.who === 'foreman' ? 'eye' : ''), said = make('span', curly(x.line)); if (x.spoils) said.dataset.spoils = ''; q.append(said); return q; })); li.append(make('time', hour(e.at)), box); return li; }));
  film = tape($('.cctv'), { book: shelf ? { ...b, night: b.night.map(e => ({ ...e, safe: e.safe?.replace('your ramble', 'the ramble') })) } : b, due, covered: () => !finished }); follow(name);
  $('.said summary').textContent = shelf ? 'What they actually said' : 'What you actually said'; $('.said p').textContent = b.ramble; setTimeout(() => say('smith', shelf ? 'Go on. That one’s finished.' : 'Here. Read it quietly.', 6), 700); setTimeout(() => say('eye', b.passed ? 'It is acceptable.' : 'I did not approve this.', 3), 5200);
}
function lost(title, line) { $('.wait').hidden = false; $('.wait .ticket').hidden = true; $('.wait h1').textContent = title; $('.wait .lead').textContent = line; act('wait'); begin(); }

let shown = '', find = '';
async function look() {
  let o; try { const reply = await fetch(`/api/${shelf ? 'shelf' : 'orders'}/${name}`); if (reply.status === 404) return lost('Never heard of it.', 'Check the link. It’s long, and every letter counts.'); if (!reply.ok) throw 0; o = await reply.json(); } catch { if (!shown) lost('The door’s stuck.', 'Trying again in a moment.'); return void setTimeout(look, 10_000); }
  $('.wait .ticket').hidden = false; if (o.state === 'ready') { shown = 'book'; order = { ...o, id: name }; reading(o); return begin(); } shown = o.state; order = { ...o, id: name }; waiting(o); begin(); if (o.state !== 'stuck') setTimeout(look, o.state === 'working' ? 8_000 : 30_000);
}
name ? look() : lost('Never heard of it.', 'Check the link. It’s long, and every letter counts.');
document.addEventListener('click', async e => {
  const button = e.target.closest('[data-do]'); if (!button) return;
  if (button.dataset.do === 'made') { const on = button.getAttribute('aria-pressed') !== 'true'; button.setAttribute('aria-pressed', on); button.textContent = on ? 'Just the story' : find; $('.pages').classList.toggle('shown', on); return; }
  if (button.dataset.do === 'watch') { await glide.to($('.night'), { offset: 24 }); film?.play(); return; }
  const was = button.textContent; if (button.dataset.do === 'remind') { remind(order); button.textContent = 'Saved'; setTimeout(() => { button.textContent = was; }, 2400); return; }
  try { await navigator.clipboard.writeText(location.href); button.textContent = 'Copied'; } catch { button.textContent = 'Copy it from the address bar'; } setTimeout(() => { button.textContent = was; }, 2400);
});
stub('Got another one?', 'Ramble again', '/', 'Another one?|He sighs quietly');
