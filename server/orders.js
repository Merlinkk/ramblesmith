// The order book. Each order is a folder, holding the ramble, every step of the night, and the finished story.
import { randomBytes, randomInt } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { STORIES_A_DAY } from '../forge/brain.js';
import { openOrder } from '../forge/log.js';
import { tidy, WORDS } from './words.js';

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

export function orderBook(dir, { now = Date.now, room = STORIES_A_DAY, nights = 5 } = {}) {
  const home = join(dir, 'orders'); mkdirSync(home, { recursive: true });
  const file = id => join(home, id, 'order.json'), good = id => /^[\w-]{16}$/.test(id ?? '');
  const write = order => { writeFileSync(`${file(order.id)}.part`, JSON.stringify(order, null, 2)); renameSync(`${file(order.id)}.part`, file(order.id)); return order; };
  const find = id => good(id) && existsSync(file(id)) ? JSON.parse(readFileSync(file(id), 'utf8')) : null;
  const all = () => readdirSync(home).filter(good).map(find).filter(Boolean).sort((a, b) => a.number - b.number);

  // The fire goes out when the day's free AI is used up, and comes back when the allowance does.
  const ash = join(dir, 'fire.json'), cold = () => { try { const { back } = JSON.parse(readFileSync(ash, 'utf8')); return back > now() ? back : 0; } catch { return 0; } };

  const password = taken => { for (;;) { const said = Array.from({ length: 3 }, () => WORDS[randomInt(WORDS.length)]); if (new Set(said).size === 3 && !taken.has(said.join(' '))) return said.join(' '); } };
  { const early = all(), taken = new Set(early.map(o => o.words)); for (const o of early) if (!o.words) { o.words = password(taken); taken.add(o.words); write(o); } } // orders from before tickets had words
  /** The first night with a free place, or null when he's booked solid. */
  function opening(zone) {
    const t = now(), booked = {}; for (const o of all()) if (o.state !== 'stuck') { const day = allowanceDay(o.begins); booked[day] = (booked[day] ?? 0) + 1; }
    for (let wait = 0, due = morning(t, zone); wait < nights; wait++, due = morning(due + DAY - 2 * HOUR, zone)) { const begins = Math.max(t, due - SHIFT); if (begins < cold()) continue; const left = room - (booked[allowanceDay(begins)] ?? 0); if (left > 0) return { begins, due, left, room, wait }; }
    return null;
  }

  return {
    dir, find, all, opening, /** When the heat comes back, or 0 while there's some. */ cold, folder: id => openOrder(join(home, id), now),
    update: (id, more) => write({ ...find(id), ...more }),
    /** No heat until then. Whatever he should have written by then is ready an hour after it's back. */
    goOut(back) { writeFileSync(`${ash}.part`, JSON.stringify({ back })); renameSync(`${ash}.part`, ash); for (const o of all()) if (o.state === 'waiting' && o.begins < back) write({ ...o, begins: back, due: Math.max(o.due, back + HOUR) }); },
    /** Takes a ramble in, or returns null when he's booked solid. */
    place(ramble, zone) {
      const free = opening(zone), orders = all(); if (!free) return null; const id = randomBytes(12).toString('base64url');
      const order = { id, number: (orders.at(-1)?.number ?? 0) + 1, words: password(new Set(orders.map(o => o.words))), state: 'waiting', placed: now(), begins: free.begins, due: free.due, zone, tries: 0, ramble }; mkdirSync(join(home, id)); return write(order);
    },
    /** The order those three words belong to. */
    named(said) { const words = tidy(said); return (words && all().find(o => o.words === words)) || null; },
    /** How many people he has to get through before this one. */
    ahead: order => order.state === 'waiting' ? all().filter(o => o.number < order.number && (o.state === 'working' || (o.state === 'waiting' && o.begins <= order.begins))).length : 0,
    /** What he should be working on, oldest first. Anything still marked as being worked on was cut off by a crash. */
    waiting: every => all().filter(o => o.state === 'working' || (o.state === 'waiting' && (every || o.begins <= now()))),
  };
}
