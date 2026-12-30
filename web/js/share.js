// Putting your own story on his shelf, and taking it back.
import { ask } from './tickets.js';

const make = (tag, more = {}, ...inside) => { const el = Object.assign(document.createElement(tag), more); el.append(...inside); return el; };
const SAYS = { up: 'It’s on his shelf, where anyone can read it. ', no: 'This one was taken off the shelf. It’s still yours to read here.' };
let room = null;

/** Asks what should be shown. Resolves to { ramble } or null when they'd rather keep it. */
function decide() {
  if (!room) {
    const box = make('input', { type: 'checkbox', name: 'ramble' }), yes = make('button', { type: 'submit', className: 'main', textContent: 'Put it on the shelf' }), no = make('button', { type: 'button', className: 'quiet', textContent: 'Keep it to myself' });
    const form = make('form', {}, make('h2', { id: 'share-title', textContent: 'On his shelf?', tabIndex: -1, autofocus: true }), make('p', { textContent: 'Anyone who visits could read your story and watch its tape. Your ticket and its three words stay private.' }),
      make('label', { className: 'tick-box' }, box, make('span', {}, make('b', { textContent: 'Show my ramble too' }), make('small', { textContent: 'What you actually said, and where it ended up.' }))), make('div', { className: 'row' }, yes, no), make('p', { className: 'fine', textContent: 'It goes up straight away. You can take it down whenever you like.' }));
    room = make('dialog', { className: 'library share' }, make('div', { className: 'leaf' }, form)); room.setAttribute('aria-labelledby', 'share-title'); document.body.append(room);
    no.addEventListener('click', () => room.close()); room.addEventListener('click', e => { if (e.target === room) room.close(); }); form.addEventListener('submit', e => { e.preventDefault(); room.close('yes'); });
  }
  room.querySelector('input').checked = false; room.returnValue = ''; room.showModal(); return new Promise(done => room.addEventListener('close', () => done(room.returnValue === 'yes' ? { ramble: room.querySelector('input').checked } : null), { once: true }));
}

/** Fills `spot` with the right button for this story. say(who, text) lets the two of them comment. */
export function shareBox(spot, id, share, say) {
  const oops = make('p', { className: 'oops', role: 'alert' });
  const send = async (button, more, after) => { button.disabled = true; oops.textContent = ''; try { const { share: now } = await ask('/api/share', { id, ...more }); shareBox(spot, id, now, say); after(); spot.querySelector('button')?.focus(); } catch (e) { oops.textContent = e.message; button.disabled = false; } };
  const button = (text, cursor, press) => { const b = make('button', { type: 'button', className: 'quiet', textContent: text }); b.dataset.cursor = cursor; b.addEventListener('click', () => press(b)); return b; };
  if (!share) return spot.replaceChildren(button('Put it on his shelf', 'Put it on his shelf|So anyone can read it', async b => { const said = await decide(); if (said) send(b, said, () => { say('smith', 'Fine. I’ll make room.', 2.6); setTimeout(() => say('eye', 'I will read it again.', 2.6), 1500); }); }), oops);
  const line = make('p', { className: 'where', role: 'status' }, SAYS[share.state], ...(share.name ? [make('a', { href: `/shelf/${share.name}`, textContent: 'See it there' })] : []));
  spot.replaceChildren(line, ...(share.state === 'no' ? [] : [button('Take it down', 'Take it down|Only you can read it then', b => send(b, { back: true }, () => say('smith', 'Suit yourself.', 2.2)))]), oops);
}
