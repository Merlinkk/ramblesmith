// Serves the pages, listens to rambles and takes orders. No recording is ever written down: it goes to Deepgram and is forgotten.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, constants } from 'node:zlib';
import { words } from '../forge/checks.js';
import { goodZone } from './orders.js';
import { reading } from './reading.js';

const WEB = process.env.WEB_DIR ? resolve(process.env.WEB_DIR) : fileURLToPath(new URL('../web/', import.meta.url)), // the live site sets WEB_DIR to dist, which npm run build makes
  KINDS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml' };
const SOUND = 24 * 1024 * 1024; // ten minutes of talking, with room to spare
const EACH = 12, EVERYONE = 60; // recordings an hour for one visitor, and a day for all of them. Sixty of the longest would cost under $5
const GUESSES = 20, GUESSED = 1000; // tries at a ticket's three words: an hour for one visitor, and a day for all of them. There are over 15 million to guess from
const ORDERS = 3, LONG = 20_000; // orders a day for one visitor, and letters in a ramble (ten minutes of talking is about nine thousand)

export function shop({ hear, orders, shelf, log = console, now = Date.now }) {
  const heard = new Map(), placed = new Map(), guesses = new Map(); let day = '', today = 0, tried = 0;
  const takes = req => /\bbr\b/.test(req.headers['accept-encoding'] ?? '');
  const say = (res, status, body) => { let text = JSON.stringify(body); const small = text.length > 2000 && takes(res.req); if (small) text = brotliCompressSync(text, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }); res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', vary: 'accept-encoding', ...(small && { 'content-encoding': 'br' }) }); res.end(text); };
  const visitor = req => req.headers['fly-client-ip'] ?? req.socket.remoteAddress, ours = req => !req.headers.origin || URL.parse(req.headers.origin)?.host === req.headers.host;
  const newDay = () => { const date = new Date(now()).toISOString().slice(0, 10); if (date !== day) { day = date; today = tried = 0; heard.clear(); placed.clear(); guesses.clear(); } };
  /** True, and counted, unless they've done this too often in the last hour. */
  function may(book, who, most) { const t = now(), recent = (book.get(who) ?? []).filter(v => t - v < 3_600_000); if (recent.length >= most) return false; book.set(who, [...recent, t]); return true; }
  async function body(req, res, most) { const pieces = []; let size = 0; for await (const piece of req) { size += piece.length; if (size > most) { say(res, 413, { error: 'That’s too long.' }); req.destroy(); return null; } pieces.push(piece); } return Buffer.concat(pieces); }

  async function transcribe(req, res) {
    if (!hear) return say(res, 503, { error: 'His ears aren’t connected.' }); const type = req.headers['content-type'] ?? ''; if (!/^(audio|video)\//.test(type)) return say(res, 415, { error: 'That isn’t a recording.' });
    newDay(); if (today >= EVERYONE || !may(heard, visitor(req), EACH)) return say(res, 429, { error: 'He’s heard enough for now.' }); today++; const sound = await body(req, res, SOUND); if (!sound) return; if (!sound.length) return say(res, 400, { error: 'There’s nothing in it.' });
    try { const { parts, seconds } = await hear(sound, type); log.info(`heard ${Math.round(seconds)}s`); say(res, 200, { parts }); } catch (e) { log.error(e.message); say(res, 502, { error: 'He couldn’t make it out.' }); }
  }

  /** The smith reads these errors out loud, so they're in his words. */
  async function order(req, res) {
    const sent = await body(req, res, 80_000); if (!sent) return; let ask; try { ask = JSON.parse(sent); } catch { return say(res, 400, { error: 'I can’t read that.' }); }
    const ramble = typeof ask?.ramble === 'string' ? ask.ramble.trim() : '', who = visitor(req); newDay();
    if (words(ramble) < 20) return say(res, 400, { error: 'That’s not enough to hammer. Tell me more.' }); if (ramble.length > LONG) return say(res, 413, { error: 'That’s a novel. I do short ones.' }); if ((placed.get(who) ?? 0) >= ORDERS) return say(res, 429, { error: 'That’s plenty from you. Come back tomorrow.' });
    const made = orders.place(ramble, goodZone(ask.zone)); if (!made) return say(res, 503, { error: 'I’m booked solid. Come back tomorrow.' });
    placed.set(who, (placed.get(who) ?? 0) + 1); log.info(`order ${made.number}, due ${new Date(made.due).toISOString()}`); say(res, 201, { id: made.id, number: made.number, words: made.words, due: made.due });
  }

  /** Three words in, their story out. The smith reads these errors out loud too. */
  async function lost(req, res) {
    const sent = await body(req, res, 2000); if (!sent) return; let said; try { said = JSON.parse(sent).words; } catch { return say(res, 400, { error: 'I can’t read that.' }); }
    newDay(); if (tried >= GUESSED || !may(guesses, visitor(req), GUESSES)) return say(res, 429, { error: 'Stop guessing. Try again in an hour.' }); tried++;
    const found = orders.named(said); return found ? say(res, 200, { id: found.id, number: found.number, words: found.words, due: found.due }) : say(res, 404, { error: 'Doesn’t ring a bell. Check the three words.' });
  }
  /** The counter: when a ramble handed in now would be ready, and how many places that night has left. */
  const counter = (res, zone) => { const free = orders.opening(goodZone(zone)); say(res, 200, free ? { left: free.left, room: free.room, due: free.due, tonight: free.wait === 0 } : { left: 0 }); };
  const onShelf = () => shelf && existsSync(shelf) ? readdirSync(shelf).filter(f => f.endsWith('.json')).map(f => { const { book } = JSON.parse(readFileSync(join(shelf, f), 'utf8')); return { name: f.slice(0, -5), title: book.title, blurb: book.blurb, words: book.words }; }) : [];

  function look(res, kind, name, brief) {
    if (kind === 'orders') { const found = orders.find(name); return found ? say(res, 200, reading(found, orders.folder(name).dir, { ahead: orders.ahead(found), brief })) : say(res, 404, { error: 'No such order.' }); }
    const file = shelf && /^[a-z0-9-]{1,60}$/.test(name) && join(shelf, `${name}.json`); return file && existsSync(file) ? say(res, 200, JSON.parse(readFileSync(file, 'utf8'))) : say(res, 404, { error: 'It isn’t on the shelf.' });
  }

  async function page(req, res, path) {
    const file = /^\/(s|shelf)\/[\w-]+$/.test(path) ? join(WEB, 'story.html') : normalize(join(WEB, path.endsWith('/') ? `${path}index.html` : path)), kind = KINDS[extname(file)]; if (!file.startsWith(WEB.endsWith(sep) ? WEB : WEB + sep) || !kind) return say(res, 404, { error: 'Nothing here.' });
    const small = takes(req) && existsSync(`${file}.br`), named = extname(file) === '.woff2' || /-[\w-]{8}\.(js|css)$/.test(file); // files named after their contents never change, so they can be kept
    try { const found = await readFile(small ? `${file}.br` : file); res.writeHead(200, { 'content-type': kind, vary: 'accept-encoding', ...(small && { 'content-encoding': 'br' }), 'cache-control': named ? 'public, max-age=31536000, immutable' : 'no-cache', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', ...(path.startsWith('/s/') && { 'x-robots-tag': 'noindex' }) }); res.end(req.method === 'HEAD' ? undefined : found); } catch { say(res, 404, { error: 'Nothing here.' }); }
  }

  async function answer(req, res) {
    let path, asked; try { const url = new URL(req.url, 'http://x'); path = decodeURIComponent(url.pathname); asked = url.searchParams; } catch { return say(res, 400, { error: 'Bad address.' }); }
    if (req.method === 'POST') { if (!ours(req)) return say(res, 403, { error: 'Only from this page.' }); return path === '/api/transcribe' ? transcribe(req, res) : path === '/api/orders' ? order(req, res) : path === '/api/find' ? lost(req, res) : say(res, 404, { error: 'Nothing here.' }); }
    if (!['GET', 'HEAD'].includes(req.method)) return say(res, 405, { error: 'No.' }); const [, kind, name] = path.match(/^\/api\/(orders|shelf)\/([\w-]+)$/) ?? []; if (kind) return look(res, kind, name, asked.has('brief')); return path === '/api/counter' ? counter(res, asked.get('zone')) : path === '/api/shelf' ? say(res, 200, onShelf()) : page(req, res, path);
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
