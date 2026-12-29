// Serves the pages, listens to rambles and takes orders. No recording is ever written down: it goes to Deepgram and is forgotten.
import { existsSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { words } from '../forge/checks.js';
import { goodZone } from './orders.js';
import { reading } from './reading.js';

const WEB = fileURLToPath(new URL('../web/', import.meta.url)), KINDS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml' };
const SOUND = 24 * 1024 * 1024; // ten minutes of talking, with room to spare
const EACH = 12, EVERYONE = 150; // recordings an hour for one visitor, and a day for all of them, so nobody can run up the bill
const ORDERS = 3, LONG = 20_000; // orders a day for one visitor, and letters in a ramble (ten minutes of talking is about nine thousand)

export function shop({ hear, orders, shelf, log = console, now = Date.now }) {
  const heard = new Map(), placed = new Map(); let day = '', today = 0;
  const say = (res, status, body) => { res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' }); res.end(JSON.stringify(body)); };
  const visitor = req => req.headers['fly-client-ip'] ?? req.socket.remoteAddress, ours = req => !req.headers.origin || URL.parse(req.headers.origin)?.host === req.headers.host;
  const newDay = () => { const date = new Date(now()).toISOString().slice(0, 10); if (date !== day) { day = date; today = 0; heard.clear(); placed.clear(); } };
  function mayTalk(who) { newDay(); const t = now(), recent = (heard.get(who) ?? []).filter(v => t - v < 3_600_000); if (recent.length >= EACH || today >= EVERYONE) return false; heard.set(who, [...recent, t]); today++; return true; }
  async function body(req, res, most) { const pieces = []; let size = 0; for await (const piece of req) { size += piece.length; if (size > most) { say(res, 413, { error: 'That’s too long.' }); req.destroy(); return null; } pieces.push(piece); } return Buffer.concat(pieces); }

  async function transcribe(req, res) {
    if (!hear) return say(res, 503, { error: 'His ears aren’t connected.' }); const type = req.headers['content-type'] ?? ''; if (!/^(audio|video)\//.test(type)) return say(res, 415, { error: 'That isn’t a recording.' });
    if (!mayTalk(visitor(req))) return say(res, 429, { error: 'He’s heard enough for now.' }); const sound = await body(req, res, SOUND); if (!sound) return; if (!sound.length) return say(res, 400, { error: 'There’s nothing in it.' });
    try { const { parts, seconds } = await hear(sound, type); log.info(`heard ${Math.round(seconds)}s`); say(res, 200, { parts }); } catch (e) { log.error(e.message); say(res, 502, { error: 'He couldn’t make it out.' }); }
  }

  /** The smith reads these errors out loud, so they're in his words. */
  async function order(req, res) {
    const sent = await body(req, res, 80_000); if (!sent) return; let ask; try { ask = JSON.parse(sent); } catch { return say(res, 400, { error: 'I can’t read that.' }); }
    const ramble = typeof ask?.ramble === 'string' ? ask.ramble.trim() : '', who = visitor(req); newDay();
    if (words(ramble) < 20) return say(res, 400, { error: 'That’s not enough to hammer. Tell me more.' }); if (ramble.length > LONG) return say(res, 413, { error: 'That’s a novel. I do short ones.' }); if ((placed.get(who) ?? 0) >= ORDERS) return say(res, 429, { error: 'That’s plenty from you. Come back tomorrow.' });
    const made = orders.place(ramble, goodZone(ask.zone)); if (!made) return say(res, 503, { error: 'I’m full for three nights. Come back tomorrow.' });
    placed.set(who, (placed.get(who) ?? 0) + 1); log.info(`order ${made.number}, due ${new Date(made.due).toISOString()}`); say(res, 201, { id: made.id, number: made.number, due: made.due });
  }

  function look(res, kind, name) {
    if (kind === 'orders') { const found = orders.find(name); return found ? say(res, 200, reading(found, orders.folder(name).dir)) : say(res, 404, { error: 'No such order.' }); }
    const file = shelf && /^[a-z0-9-]{1,60}$/.test(name) && join(shelf, `${name}.json`); return file && existsSync(file) ? say(res, 200, JSON.parse(readFileSync(file, 'utf8'))) : say(res, 404, { error: 'It isn’t on the shelf.' });
  }

  async function page(req, res, path) {
    const file = /^\/(s|shelf)\/[\w-]+$/.test(path) ? join(WEB, 'story.html') : normalize(join(WEB, path.endsWith('/') ? `${path}index.html` : path)), kind = KINDS[extname(file)]; if (!file.startsWith(WEB.endsWith(sep) ? WEB : WEB + sep) || !kind) return say(res, 404, { error: 'Nothing here.' });
    try { const found = await readFile(file); res.writeHead(200, { 'content-type': kind, 'cache-control': extname(file) === '.woff2' ? 'max-age=31536000' : 'no-cache', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', ...(path.startsWith('/s/') && { 'x-robots-tag': 'noindex' }) }); res.end(req.method === 'HEAD' ? undefined : found); } catch { say(res, 404, { error: 'Nothing here.' }); }
  }

  async function answer(req, res) {
    let path; try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { return say(res, 400, { error: 'Bad address.' }); }
    if (req.method === 'POST') { if (!ours(req)) return say(res, 403, { error: 'Only from this page.' }); return path === '/api/transcribe' ? transcribe(req, res) : path === '/api/orders' ? order(req, res) : say(res, 404, { error: 'Nothing here.' }); }
    if (!['GET', 'HEAD'].includes(req.method)) return say(res, 405, { error: 'No.' }); const [, kind, name] = path.match(/^\/api\/(orders|shelf)\/([\w-]+)$/) ?? []; return kind ? look(res, kind, name) : page(req, res, path);
  }
  return createServer((req, res) => { Promise.resolve(answer(req, res)).catch(e => { log.error(e.message); if (!res.headersSent) say(res, 500, { error: 'Something broke.' }); }); });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { brain, DATA, listener, SHELF } = await import('./wiring.js'), { orderBook } = await import('./orders.js'), { shift } = await import('./shift.js'), { HOST = '127.0.0.1', PORT = 4780, SHIFT } = process.env, orders = orderBook(DATA), hear = await listener();
  if (!hear) console.error('No ears: set DEEPGRAM_KEY, or DEEPGRAM_URL on a Sprite. People can still type.');
  shop({ hear, orders, shelf: SHELF }).listen(+PORT, HOST, () => console.log(`He's listening at http://${HOST === '127.0.0.1' ? 'localhost' : HOST}:${PORT}`));
  // On a laptop the server works the night shift itself. A Sprite sleeps between visitors, so there an automation does it, with SHIFT=off here.
  if (SHIFT !== 'off') { const ask = await brain(), look = async () => { if (orders.waiting().length) await shift({ orders, ask }).catch(e => console.error(e.message)); setTimeout(look, 60_000); }; look(); }
}
