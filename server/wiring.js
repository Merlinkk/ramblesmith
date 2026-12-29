// Where the outside world is. On a Sprite these are connector addresses with no keys. On a laptop the keys come from the ignored keys/ folder.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { openBrain } from '../forge/brain.js';
import { ears } from './ears.js';

const { DEEPGRAM_URL, DEEPGRAM_KEY, GEMINI_URL, GEMINI_KEY, OPENROUTER_URL, OPENROUTER_KEY, DATA_DIR } = process.env, root = new URL('../', import.meta.url);
const local = async name => (await readFile(new URL(`keys/${name}`, root), 'utf8').catch(() => '')).trim() || undefined;
export const DATA = DATA_DIR ?? fileURLToPath(new URL('data', root)), SHELF = fileURLToPath(new URL('shelf', root));

export async function listener() { const key = DEEPGRAM_URL ? undefined : DEEPGRAM_KEY ?? await local('deepgram_key.txt'); return DEEPGRAM_URL || key ? ears({ url: DEEPGRAM_URL, key }) : null; }
export async function brain() {
  const key = GEMINI_URL ? undefined : GEMINI_KEY ?? await local('google_key.txt'), used = {};
  return openBrain({
    doors: { gemini: { url: GEMINI_URL ?? (key && 'https://generativelanguage.googleapis.com'), key }, openrouter: { url: OPENROUTER_URL, key: OPENROUTER_KEY } },
    onAsk: name => { used[name] = (used[name] ?? 0) + 1; console.info(`  asked ${name} (${used[name]})`); }, onTrouble: ({ job, model, why }) => console.error(`  ${job}: ${model} said no (${why})`),
  });
}
