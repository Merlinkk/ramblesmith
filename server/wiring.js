// Where the outside world is. On a Sprite these are connector addresses, with our own keys in KEYS_FILE only as a backup. On a laptop the keys come from the ignored keys/ folder.
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { openBrain } from '../forge/brain.js';
import { ears } from './ears.js';

if (process.env.KEYS_FILE && existsSync(process.env.KEYS_FILE)) process.loadEnvFile(process.env.KEYS_FILE);
const { DEEPGRAM_URL, DEEPGRAM_KEY, GEMINI_URL, GEMINI_KEY, OPENROUTER_URL, OPENROUTER_KEY, DESK_KEY, DATA_DIR } = process.env, root = new URL('../', import.meta.url);
const local = async name => (await readFile(new URL(`keys/${name}`, root), 'utf8').catch(() => '')).trim() || undefined;
export const DATA = DATA_DIR ?? fileURLToPath(new URL('data', root)), SHELF = fileURLToPath(new URL('shelf', root));

/** Opens the desk, where stories can be taken off the shelf. */
export const deskKey = async () => DESK_KEY ?? await local('desk_key.txt');
export async function listener() { if (DEEPGRAM_URL) return ears({ url: DEEPGRAM_URL, backup: DEEPGRAM_KEY }); const key = DEEPGRAM_KEY ?? await local('deepgram_key.txt'); return key ? ears({ key }) : null; }
export async function brain() {
  const GOOGLE = 'https://generativelanguage.googleapis.com', key = GEMINI_KEY ?? (GEMINI_URL ? undefined : await local('google_key.txt')), own = key && { url: GOOGLE, key }, used = {};
  return openBrain({
    doors: { gemini: GEMINI_URL ? { url: GEMINI_URL, backup: own } : own ?? {}, openrouter: { url: OPENROUTER_URL, key: OPENROUTER_KEY } },
    onAsk: name => { used[name] = (used[name] ?? 0) + 1; console.info(`  asked ${name} (${used[name]})`); }, onTrouble: ({ job, model, why }) => console.error(`  ${job}: ${model} said no (${why})`),
  });
}
