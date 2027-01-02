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
  $('#stats').hidden = true;
  let all; try { all = await ask(); } catch (e) { $('#list').replaceChildren(); $('form').hidden = false; $('#how').textContent = e.status === 403 && !held ? 'Type the key, or open the link with the key in it.' : e.message; return; }
  key.set(held); $('form').hidden = true; $('#how').textContent = all.length ? `${all.length} ${all.length === 1 ? 'story' : 'stories'} from visitors on his shelf.` : 'Visitors haven’t put anything on his shelf yet.'; $('#list').replaceChildren(...all.map(card));
  dashboard();
}
const label = (tag, textContent) => make(tag, { textContent });
function chart(rows, hourly) {
  const max = Math.max(1, ...rows.map(r => r.views));
  return make('div', { className: 'bars' }, ...rows.map(({at, views}) => {
    const stamp = new Date(at).toISOString(), tick = hourly ? stamp.slice(11,13) : stamp.slice(8,10);
    const bar = make('i', {});
    bar.style.height = `${80 * views / max}px`;
    return make('div', { title: `${stamp.slice(0,13)} UTC · ${views} views` }, label('b', views || '·'), bar, label('small', tick));
  }));
}
async function dashboard() {
  const panel = $('#stats');
  panel.hidden = false;
  panel.textContent = 'Counting visits…';
  try {
    const response = await fetch('/api/desk/stats', { headers: { 'x-desk-key': held } });
    if (!response.ok) throw Error();
    const data = await response.json();
    const total = name => data.totals.find(row => row.event === name) ?? {n:0, browsers:0, amount:0};
    const cards = data.periods.map(({visitors, views}, i) => make('div', {},
      label('small', ['Today','7 days','90 days'][i]), label('strong', visitors), label('span', `${views} views`)));
    const table = rows => make('div', { className: 'scroll' }, make('table', {}, ...rows.map((row,i) =>
      make('tr', {}, ...row.map(value => label(i ? 'td' : 'th', value))))));
    const steps = { record:'Recording started', transcribed:'Transcribed', submitted:'Order placed', opened:'Story opened', read30:'Story visible 30s' };
    panel.replaceChildren(
      make('button', {className:'quiet', textContent:'Refresh', onclick:dashboard}),
      label('h2','Visitors'), make('div', {className:'metrics'}, ...cards),
      label('p',`Since tracking began: ${data.lifetime.views} views · ${data.lifetime.cookies} visitor cookies issued.`),
      label('p',`${data.returning} browsers visited on multiple UTC days. Counts use a 90-day cookie. All times UTC.`),
      label('h2','Page views · 14 days'), chart(data.daily,false),
      label('h2','Page views · 24 hours'), chart(data.hourly,true),
      label('h2','From recording to reading · 90 days'),
      table([['Stage','Browsers','Events'], ...Object.entries(steps).map(([event,title]) => [title,total(event).browsers,total(event).n])]),
      label('p',`Stages count independently, including public stories. ${data.completed} of ${data.orders} saved orders completed across all time.`),
      label('h2','Service · 90 days'),
      label('p',`${total('server start').n} server starts · ${total('HTTP error').n} HTTP 5xx responses · ${total('transcription rejected').n} unsuccessful transcription requests`),
      label('p',`${(total('transcribed').amount / 60).toFixed(1)} minutes transcribed · ${Math.round(total('visible').amount / 60)} minutes of visible page time reported`),
      label('h2','Latest activity'),
      table([['UTC','Browser ID','Activity','Device','Source'], ...data.recent.map(r=>[
        new Date(r.at).toISOString().slice(5,19).replace('T',' '), r.visitor || '—',
        `${steps[r.event] || r.event}${r.value ? ['home','ticket','shelf'].includes(r.event) ? ' · new' : ' · '+r.value+(['visible','transcribed'].includes(r.event)?'s':'') : ''}`,
        `${r.device} ${r.browser}`, r.ref || '—'])]));
  } catch { panel.textContent = 'Analytics unavailable. Reload to try again.'; }
}
$('form').addEventListener('submit', e => { e.preventDefault(); held = $('input').value.trim(); open(); }); open();
