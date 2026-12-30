// The night shift: writes every order that's due, one at a time, and can be stopped and started without losing its place.
// npm run night          the ones that are due
// npm run night -- --now  every order that's waiting
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { workTheNight } from '../forge/night.js';
import { nextAllowance, orderBook } from './orders.js';

const HOUR = 3_600_000, TRIES = 3;

/** Only one shift at a time, or two of them would write the same story and use up the allowance twice. */
function clockIn(dir) {
  mkdirSync(dir, { recursive: true }); const lock = join(dir, 'shift.lock');
  const alive = () => { try { const pid = Number(readFileSync(lock, 'utf8')); if (Date.now() - statSync(lock).mtimeMs > 6 * HOUR) return false; process.kill(pid, 0); return true; } catch { return false; } };
  for (let go = 0; go < 2; go++) { try { writeFileSync(lock, String(process.pid), { flag: 'wx' }); return () => rmSync(lock, { force: true }); } catch (e) { if (e.code !== 'EEXIST' || alive()) return null; rmSync(lock, { force: true }); } }
  return null;
}

export async function shift({ orders, ask, now = Date.now, every = false, log = console, work = workTheNight }) {
  if (!every && orders.cold()) { log.info(`No heat until ${new Date(orders.cold()).toISOString()}.`); return []; }
  const clockOut = clockIn(orders.dir), done = []; if (!clockOut) { log.info('Somebody is already on shift.'); return done; }
  try {
    for (const { id, number, ramble, tries, busy = 0, begins: booked } of orders.waiting(every)) {
      // Started early, it uses up today's allowance and not that night's, so the night gets its place back.
      orders.update(id, { state: 'working', tries: tries + 1, begins: Math.min(booked, now()) }); log.info(`Order ${number}: starting.`);
      try { const book = await work({ ramble, order: orders.folder(id), ask }); orders.update(id, { state: 'ready', finished: now() }); done.push(id); log.info(`Order ${number}: "${book.title}", ${book.words} words.`); }
      catch (e) {
        log.error(`Order ${number}: ${e.message}`);
        // Neither of these is anybody's fault, so they cost no tries. Without heat, the whole pile waits until it's back. When everything's only busy, he looks again in half an hour.
        if (e.spent) { orders.update(id, { state: 'waiting', tries }); orders.goOut(nextAllowance(now())); break; }
        if (e.busy && busy < 40) { orders.update(id, { state: 'waiting', tries, busy: busy + 1, begins: now() + HOUR / 2 }); break; }
        orders.update(id, { state: tries + 1 >= TRIES ? 'stuck' : 'waiting', begins: now() + HOUR, why: e.message });
      }
    }
  } finally { clockOut(); }
  return done;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { brain, DATA } = await import('./wiring.js'), ask = await brain(); await shift({ orders: orderBook(DATA), ask, every: process.argv.includes('--now') });
}
