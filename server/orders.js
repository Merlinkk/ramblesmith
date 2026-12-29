// The order book. Each order is a folder, holding the ramble, every step of the night, and the finished story.
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { STORIES_A_DAY } from '../forge/brain.js';
import { openOrder } from '../forge/log.js';

const HOUR = 3_600_000, DAY = 24 * HOUR, SHIFT = 8 * HOUR; // he starts at eleven for a seven o'clock morning
const partsIn = (zone, t) => Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(t).map(p => [p.type, Number(p.value)]));
const offset = (zone, t) => { const p = partsIn(zone, t); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(t / 1000) * 1000; };
export const goodZone = zone => { try { new Intl.DateTimeFormat('en-US', { timeZone: zone }); return typeof zone === 'string' && zone ? zone : 'UTC'; } catch { return 'UTC'; } };

/** The next seven in the morning where they live, at least an hour and a half away so he has time to do it. */
export function morning(t, zone) {
  const p = partsIn(zone, t);
  for (let ahead = 0; ; ahead++) { const wall = Date.UTC(p.year, p.month - 1, p.day + ahead, 7), due = wall - offset(zone, wall - offset(zone, wall)); if (due - t >= 1.5 * HOUR) return due; }
}
/** Gemini counts its free allowance by the day in California. */
export const allowanceDay = t => { const p = partsIn('America/Los_Angeles', t); return `${p.year}-${p.month}-${p.day}`; };
export const nextAllowance = t => { let next = t; while (allowanceDay(next) === allowanceDay(t)) next += HOUR / 4; return next; };

export function orderBook(dir, { now = Date.now, room = STORIES_A_DAY, nights = 3 } = {}) {
  const home = join(dir, 'orders'); mkdirSync(home, { recursive: true });
  const file = id => join(home, id, 'order.json'), good = id => /^[\w-]{16}$/.test(id ?? '');
  const write = order => { writeFileSync(`${file(order.id)}.part`, JSON.stringify(order, null, 2)); renameSync(`${file(order.id)}.part`, file(order.id)); return order; };
  const find = id => good(id) && existsSync(file(id)) ? JSON.parse(readFileSync(file(id), 'utf8')) : null;
  const all = () => readdirSync(home).filter(good).map(find).filter(Boolean).sort((a, b) => a.number - b.number);

  return {
    dir, find, all, folder: id => openOrder(join(home, id), now),
    update: (id, more) => write({ ...find(id), ...more }),
    /** Takes a ramble in, or returns null when he's booked solid. */
    place(ramble, zone) {
      const t = now(), orders = all(), booked = {}; for (const o of orders) if (o.state !== 'stuck') { const day = allowanceDay(o.begins); booked[day] = (booked[day] ?? 0) + 1; }
      for (let wait = 0, due = morning(t, zone); wait < nights; wait++, due = morning(due + DAY - 2 * HOUR, zone)) {
        const begins = Math.max(t, due - SHIFT); if ((booked[allowanceDay(begins)] ?? 0) >= room) continue;
        const id = randomBytes(12).toString('base64url'), order = { id, number: (orders.at(-1)?.number ?? 0) + 1, state: 'waiting', placed: t, begins, due, zone, tries: 0, ramble }; mkdirSync(join(home, id)); return write(order);
      }
      return null;
    },
    /** What he should be working on, oldest first. Anything still marked as being worked on was cut off by a crash. */
    waiting: every => all().filter(o => o.state === 'working' || (o.state === 'waiting' && (every || o.begins <= now()))),
  };
}
