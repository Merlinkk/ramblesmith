// His shelf: your own stories, a way back to a lost one, and the ones anybody can read.
import { cover, TALL, WIDE } from './cover.js';
import { ask, mine, morningOf } from './tickets.js';

const make = (tag, more = {}, ...inside) => { const { data, ...rest } = more, el = Object.assign(document.createElement(tag), rest); if (data) Object.assign(el.dataset, data); el.append(...inside); return el; };
function thumb(title) { const c = Object.assign(document.createElement('canvas'), { width: WIDE, height: TALL }); c.getContext('2d').putImageData(new ImageData(cover(title), WIDE, TALL), 0, 0); return make('img', { src: c.toDataURL(), alt: '', width: 48, height: 64 }); }
const row = (href, picture, title, detail) => make('li', {}, make('a', { href, data: { cursor: `${title}|Open it` } }, picture, make('span', {}, make('b', { textContent: title }), make('small', { textContent: detail }))));

/** Everything this browser has ordered, with how each is getting on. */
export async function shelfOf() {
  return (await Promise.all(mine.get().map(async o => { try { return { ...o, ...await ask(`/api/orders/${o.id}?brief`) }; } catch (e) { return e.status === 404 ? null : { ...o, state: 'unknown' }; } }))).filter(Boolean);
}

let room = null;
export async function openLibrary() {
  if (!room) {
    const said = make('input', { type: 'text', name: 'words', placeholder: 'damson goat kettle', autocomplete: 'off', autocapitalize: 'none', spellcheck: false, enterKeyHint: 'go' }), oops = make('p', { className: 'oops', role: 'alert' });
    const form = make('form', {}, make('label', {}, 'Lost your link? Type the three words from your ticket.', said), make('button', { type: 'submit', className: 'main', textContent: 'Find it' }), oops);
    form.addEventListener('submit', async e => { e.preventDefault(); oops.textContent = ''; const button = form.querySelector('button'); button.disabled = true; try { const o = await ask('/api/find', { words: said.value }); mine.add(o); location.href = `/s/${o.id}`; } catch (error) { oops.textContent = error.message; said.select(); } finally { button.disabled = false; } });
    const close = make('button', { type: 'button', className: 'cross', ariaLabel: 'Close', innerHTML: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"/></svg>' });
    room = make('dialog', { className: 'library' }, make('div', { className: 'leaf' }, make('h2', { id: 'library-title', textContent: 'His shelf', tabIndex: -1, autofocus: true }), close, make('section', { className: 'yours', hidden: true }, make('h3', { textContent: 'Yours' }), make('ul')), form, make('section', { className: 'anyones', hidden: true }, make('h3', { textContent: 'Anyone can read these' }), make('ul'))));
    room.setAttribute('aria-labelledby', 'library-title'); close.addEventListener('click', () => room.close()); room.addEventListener('click', e => { if (e.target === room) room.close(); }); document.body.append(room);
  }
  room.showModal(); const fill = (name, rows) => { const s = room.querySelector(`.${name}`); s.hidden = !rows.length; s.querySelector('ul').replaceChildren(...rows); };
  const [own, open] = await Promise.all([shelfOf(), ask('/api/shelf').catch(() => [])]);
  fill('yours', own.map(o => o.state === 'ready' ? row(`/s/${o.id}`, thumb(o.title), o.title, `Order ${o.number}`) : row(`/s/${o.id}`, make('i', { textContent: o.number }), `Order ${o.number}`, o.state === 'stuck' ? 'He dropped this one' : o.state === 'working' ? 'He’s on it' : `Ready after ${morningOf(o.due)}`)));
  fill('anyones', open.map(b => row(`/shelf/${b.name}`, thumb(b.title), b.title, `${Math.max(1, Math.round(b.words / 220))} minute read. ${b.blurb}`)));
}
