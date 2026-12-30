// The desk: what visitors have put on the shelf, and a way to take it off. The key comes in the link after a #, which browsers never send anywhere.
const make = (tag, more = {}, ...inside) => { const el = Object.assign(document.createElement(tag), more); el.append(...inside); return el; }, $ = s => document.querySelector(s);
const key = { get: () => { try { return localStorage.getItem('desk') ?? ''; } catch { return ''; } }, set: v => { try { localStorage.setItem('desk', v); } catch {} } }; let held = decodeURIComponent(location.hash.slice(1)) || key.get(); if (location.hash) history.replaceState(null, '', location.pathname);
async function ask(sent) { const r = await fetch('/api/desk', { headers: { 'x-desk-key': held, ...(sent && { 'content-type': 'application/json' }) }, ...(sent && { method: 'POST', body: JSON.stringify(sent) }) }), got = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(got.error ?? 'Something broke. Try again.'), { status: r.status }); return got; }
const story = book => make('div', { className: 'text' }, ...book.scenes.flatMap((s, i) => [...(i ? [make('hr')] : []), ...s.map(p => make('p', { textContent: p.text }))]));
function card(o) {
  const oops = make('p', { className: 'oops', role: 'alert' }), off = make('button', { type: 'button', className: 'main', textContent: 'Take it off' }); let sure = false;
  off.addEventListener('click', async () => { if (!sure) { sure = true; off.textContent = 'For good? Press again'; return; } off.disabled = true; oops.textContent = ''; try { await ask({ number: o.number, at: o.at }); await open(); } catch (e) { oops.textContent = e.message; off.disabled = false; } });
  return make('article', {}, make('h3', { textContent: o.book.title }), make('p', { className: 'blurb', textContent: o.book.blurb }), make('p', { className: 'meta', textContent: `${new Date(o.at).toLocaleString('en-US', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })}. ${o.book.words.toLocaleString('en-US')} words. ${o.ramble ? 'Their ramble shows too.' : 'Their ramble is hidden.'}` }), make('details', {}, make('summary', { textContent: 'Read it' }), story(o.book)),
    ...(o.ramble ? [make('details', {}, make('summary', { textContent: 'What they said' }), make('div', { className: 'text' }, make('p', { textContent: o.book.ramble })))] : []), make('div', { className: 'row' }, off, make('a', { className: 'quiet', href: `/shelf/${o.name}`, textContent: 'See it on the shelf' })), oops);
}
async function open() {
  let all; try { all = await ask(); } catch (e) { $('#list').replaceChildren(); $('form').hidden = false; $('#how').textContent = e.status === 403 && !held ? 'Type the key, or open the link with the key in it.' : e.message; return; }
  key.set(held); $('form').hidden = true; $('#how').textContent = all.length ? `${all.length} ${all.length === 1 ? 'story' : 'stories'} from visitors on his shelf.` : 'Visitors haven’t put anything on his shelf yet.'; $('#list').replaceChildren(...all.map(card));
}
$('form').addEventListener('submit', e => { e.preventDefault(); held = $('input').value.trim(); open(); }); open();
