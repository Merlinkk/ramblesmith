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
  $('#moderation').hidden = true;
  let all; try { all = await ask(); } catch (e) { $('#list').replaceChildren(); $('form').hidden = false; $('#how').textContent = e.status === 403 && !held ? 'Type the key, or open the link with the key in it.' : e.message; return; }
  key.set(held); $('form').hidden = true; $('#how').textContent = all.length ? `${all.length} ${all.length === 1 ? 'story' : 'stories'} from visitors on his shelf.` : 'Visitors haven’t put anything on his shelf yet.'; $('#list').replaceChildren(...all.map(card));
  $('#moderation').hidden = false;
  dashboard();
}
const label = (tag, textContent) => make(tag, { textContent });
const block = (className, ...items) => make('div', {className}, ...items);
const count = (n, unit) => `${n.toLocaleString()} ${unit}${n === 1 ? '' : 's'}`;
const duration = s => s < 60 ? `${s}s` : `${Math.floor(s/60)}m ${s%60}s`;
const stamp = at => new Date(at).toLocaleString('en-GB', {timeZone:'UTC',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
function traffic(data) {
  const plot = block('desk-plot'), summary = label('p','');
  const tabs = ['14 days','24 hours'].map((text,i) => make('button',{textContent:text, onclick:()=>draw(i)}));
  function draw(hourly) {
    tabs.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===hourly)));
    const rows = hourly ? data.hourly : data.daily;
    const max = Math.max(...rows.map(r=>r.views));
    summary.textContent = `${count(rows.reduce((n,r)=>n+r.views,0),'page view')} · ${hourly?'By hour':'By day'} in UTC`;
    plot.replaceChildren(...rows.map(({at,views},i)=>{
      const date = stamp(at), tick = hourly ? date.slice(-5,-3) : date.split(' ')[0];
      const title = `${date} UTC · ${count(views,'view')}`;
      const bar = block('desk-fill');
      bar.style.height = `${views ? Math.max(4,100*views/max) : 0}%`;
      return make('div',{title, ariaLabel:title},label('b',views || ''),block('desk-track',bar),
        label('small',hourly && i%3 ? '' : tick));
    }));
    if (!max) plot.replaceChildren(label('p','No page views in this period.'));
  }
  draw(0);
  return block('desk-panel',block('desk-head',label('h2','Traffic'),block('desk-tabs',...tabs)),summary,plot);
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
    const cards = data.periods.map(({visitors,views},i)=>block('desk-panel',
      label('small',['Today','Last 7 days','Last 90 days'][i]),label('strong',visitors.toLocaleString()),
      label('span',`${visitors===1?'visitor':'visitors'} · ${count(views,'view')}`)));
    const table = rows => block('desk-table',make('table',{},...rows.map((row,i)=>
      make('tr',{},...row.map(value=>label(i?'td':'th',value))))));
    const steps = {record:'Started recording',transcribed:'Audio transcribed',submitted:'Submitted an order',opened:'Opened a story',read30:'Kept story open for 30s'};
    const pages = {home:'Visited homepage',ticket:'Visited ticket page',shelf:'Visited public story'};
    function describe({event,value}) {
      if (pages[event]) return pages[event] + (value ? ' · first visit' : '');
      if (event==='visible') return `Page visible for ${duration(value)}`;
      if (event==='transcribed') return `Transcribed ${duration(value)} of audio`;
      if (event==='server start') return 'Server started';
      return steps[event] || `${event} · HTTP ${value}`;
    }
    const feed = block('desk-feed');
    const filter = make('select',{ariaLabel:'Filter activity'},...['All activity','Visitor activity','Service events'].map(text=>label('option',text)));
    function showFeed() {
      const rows = data.recent.filter(r=>!filter.selectedIndex || (filter.selectedIndex===2)===['server start','HTTP error','transcription rejected'].includes(r.event));
      feed.replaceChildren(rows.length ? table([['Time (UTC)','What happened','Visitor ID','Device & browser','Source'],...rows.map(r=>[
        stamp(r.at),describe(r),r.visitor || '—',[r.device,r.browser].filter(Boolean).join(' · ') || '—',r.ref || '—'])]) : label('p','No recent activity in this category.'));
    }
    filter.onchange = showFeed;
    showFeed();
    const stat = (name,value)=>block('desk-stat',label('span',name),label('b',value));
    panel.replaceChildren(
      block('desk-head',label('h2','Unique visitors'),block('desk-tools',label('small',`Updated ${stamp(Date.now())} UTC`),make('button',{textContent:'↻ Refresh',onclick:dashboard}))),
      block('desk-metrics',...cards),
      label('p',`Each browser counts once per period. ${count(data.returning,'browser')} returned on another day in the last 90 days.`),
      traffic(data),
      block('desk-pair',
        block('desk-panel',label('h2','Story activity'),label('p','Last 90 days · Includes public stories'),
          table([['Action','Visitors','Times'],...Object.entries(steps).map(([event,title])=>[title,total(event).browsers,total(event).n])]),
          label('p',`All time: ${data.completed} of ${data.orders} saved orders completed.`)),
        block('desk-panel',label('h2','Service activity'),label('p','Last 90 days · Recorded by the app'),
          stat('Server starts',total('server start').n),stat('Server errors (5xx)',total('HTTP error').n),
          stat('Unsuccessful transcription requests',total('transcription rejected').n),
          stat('Audio transcribed',duration(total('transcribed').amount)),stat('Reported time on site',duration(total('visible').amount)),
          label('p','Server starts include deployments. Outages are not measured here.'))),
      block('desk-panel',block('desk-head',label('h2','Latest activity'),filter),
        label('p','Up to 100 events, newest first. Matching IDs indicate the same browser.'),feed),
      label('p',`Since tracking began: ${count(data.lifetime.views,'page view')} · ${count(data.lifetime.cookies,'visitor cookie')} issued. Cookies expire after 90 days.`));
  } catch { panel.textContent = 'Analytics unavailable. Reload to try again.'; }
}
$('form').addEventListener('submit', e => { e.preventDefault(); held = $('input').value.trim(); open(); }); open();
