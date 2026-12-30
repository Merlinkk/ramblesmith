// Tickets, and the ways back to a story: this browser remembers them, three words open them anywhere, and a calendar can hold the link.
const DAY = 24 * 3_600_000;
export const mine = {
  get() { try { const kept = JSON.parse(localStorage.getItem('orders')); return Array.isArray(kept) ? kept.filter(o => o?.id) : []; } catch { return []; } },
  add(o) { try { localStorage.setItem('orders', JSON.stringify([o, ...mine.get().filter(k => k.id !== o.id)].slice(0, 20))); } catch {} },
};
/** "7 AM", or "Fri 7 AM" when it isn't the very next morning. */
export function morningOf(due) { const d = new Date(due); return `${d - Date.now() > DAY ? `${d.toLocaleDateString('en-US', { weekday: 'short' })} ` : ''}${d.toLocaleTimeString('en-US', { hour: 'numeric', ...(d.getMinutes() && { minute: '2-digit' }) })}`; }
export const linkTo = o => new URL(`/s/${o.id}`, location.href).href;
export async function ask(path, sent) {
  let reply; try { reply = await fetch(path, sent && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(sent) }); } catch { throw new Error('The door’s stuck. Try again.'); }
  const got = await reply.json().catch(() => ({})); if (!reply.ok) throw Object.assign(new Error(got.error ?? 'Something broke. Try again.'), { status: reply.status }); return got;
}
/** Saves a calendar entry for the moment it's ready, with the link and the three words inside. */
export function remind(o) {
  const stamp = t => new Date(t).toISOString().replace(/[-:]|\.\d+/g, ''), safe = s => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n'), lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Ramblesmith//EN', 'BEGIN:VEVENT', `UID:${o.id}@ramblesmith`, `DTSTAMP:${stamp(Date.now())}`, `DTSTART:${stamp(o.due)}`, `DTEND:${stamp(o.due + 600_000)}`, 'SUMMARY:Your story is ready', `URL:${linkTo(o)}`, `DESCRIPTION:${safe(`Read it here: ${linkTo(o)}\nOr give him these three words: ${o.words ?? ''}`)}`, 'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:Your story is ready', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'];
  const file = URL.createObjectURL(new Blob([`${lines.join('\r\n')}\r\n`], { type: 'text/calendar' })); Object.assign(document.createElement('a'), { href: file, download: 'your-story.ics' }).click(); setTimeout(() => URL.revokeObjectURL(file), 10_000);
}
