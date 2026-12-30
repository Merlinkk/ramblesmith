// Puts a finished story on the shelf, where anybody can read it.
// node server/shelve.js <the order's folder> <its ramble, as a text file> <name-for-the-address> [a note about how it was made]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { finished } from './reading.js';

const [folder, ramble, name, note] = process.argv.slice(2); if (!/^[a-z0-9-]{1,60}$/.test(name ?? '')) { console.error('Usage: node server/shelve.js <folder> <ramble.txt> <name-like-this>'); process.exit(1); }
const log = readFileSync(join(folder, 'log.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)), book = finished(JSON.parse(readFileSync(join(folder, 'book.json'), 'utf8')), log, readFileSync(ramble, 'utf8').trim());
const ticket = join(folder, 'order.json'), { due } = existsSync(ticket) ? JSON.parse(readFileSync(ticket, 'utf8')) : {};
mkdirSync('shelf', { recursive: true }); writeFileSync(join('shelf', `${name}.json`), `${JSON.stringify({ state: 'ready', placed: log[0].at, ...(due && { due }), ...(note && { note }), book }, null, 1)}\n`); console.log(`"${book.title}" is on the shelf at /shelf/${name}`);
