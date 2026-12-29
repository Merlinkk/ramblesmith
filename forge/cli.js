// node forge/cli.js samples/ferry.txt [runs/ferry]
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { openBrain } from './brain.js';
import { openOrder } from './log.js';
import { workTheNight } from './night.js';

const [file, dir = file && join('runs', basename(file).replace(/\.\w+$/, ''))] = process.argv.slice(2);
if (!file) { console.error('Usage: node forge/cli.js <ramble.txt> [folder]'); process.exit(1); }
if (existsSync('.env')) process.loadEnvFile('.env');

// With MODEL_URL=desk, questions are left as files for somebody else to answer. It lets the whole night run without a key.
async function desk({ job, system, user, shape = t => t }) {
  const folder = join(dir, 'desk');
  mkdirSync(folder, { recursive: true });
  for (let n = 1; ; n++) {
    const ask = join(folder, `${job}-${n}.ask.md`), answer = ask.replace('.ask.', '.answer.');
    if (existsSync(ask) && existsSync(answer) && readFileSync(ask, 'utf8') === `${system}\n\n---\n\n${user}`) return { made: shape(readFileSync(answer, 'utf8')), model: process.env.MODEL_NAMES ?? 'desk' };
    if (existsSync(ask)) continue;
    writeFileSync(ask, `${system}\n\n---\n\n${user}`);
    console.log(`Waiting for ${answer}`);
    process.exit(3);
  }
}

const { GEMINI_URL, GEMINI_KEY, OPENROUTER_URL, OPENROUTER_KEY } = process.env, used = {};
const ask = process.env.MODEL_URL === 'desk' ? desk : openBrain({
  doors: { gemini: { url: GEMINI_URL, key: GEMINI_KEY }, openrouter: { url: OPENROUTER_URL, key: OPENROUTER_KEY } },
  onAsk: name => { used[name] = (used[name] ?? 0) + 1; },
  onTrouble: ({ job, model, why }) => console.error(`  ${job}: ${model} said no (${why})`),
});

const order = openOrder(dir), book = await workTheNight({ ramble: readFileSync(file, 'utf8').trim(), order, ask });
for (const e of order.read()) console.log(new Date(e.at).toLocaleTimeString(), e.who.padEnd(8), e.say);
console.log(`\n"${book.title}", ${book.words} words. ${join(dir, 'book.md')}`);
console.log('Requests used:', used);
