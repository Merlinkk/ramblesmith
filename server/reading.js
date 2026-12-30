// What a ticket shows: how far he's got, and the story once it's done. While he works it gives nothing away.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { titled } from '../forge/checks.js';

const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`, thousands = n => Number(n).toLocaleString('en-US');
const SAFE = {
  woke: () => 'He read your ramble.', listened: e => `He found ${many(e.ideas?.length ?? 0, 'idea')} in it.`, planned: () => 'He planned three different stories.', kept: () => 'The Foreman binned two of them.', drafted: e => `He finished a first draft, ${thousands(e.words)} words.`,
  rejected: () => 'The Foreman sent it back.', rewrote: e => `He rewrote it. Draft ${e.version}, ${thousands(e.words)} words.`, passed: () => 'The Foreman let it through.', mended: () => 'He mended the small things.', finished: () => 'He put a cover on it.',
};
const lines = path => existsSync(path) ? readFileSync(path, 'utf8').split('\n').filter(Boolean).flatMap(l => { try { return [JSON.parse(l)]; } catch { return []; } }) : [];

/** The parts of a finished night that go on the page. */
export function finished(book, log, ramble) {
  const { title, blurb, question, words, ideas, scenes, mutter, tape, version, passed } = book;
  // What sits behind each moment on the tape. It gives the story away, so the page keeps it covered until they've finished reading.
  const notes = e => ({ planned: e.plans?.map(p => `${p.name}: ${p.wants}`), rejected: e.fixes, passed: e.fixes, mended: e.fixes, guessed: Number.isFinite(e.sure) ? [`He was ${e.sure}% sure.`] : undefined })[e.type]?.filter(Boolean).slice(0, 5);
  return { title: titled(title), blurb, question, words, ideas: ideas.map(({ id, text, quote }) => ({ id, text, quote })), scenes, mutter, version, passed, tape, ramble, night: log.map(e => ({ n: e.n, at: e.at, who: e.who, type: e.type, say: e.say?.replace(title, titled(title)), safe: SAFE[e.type]?.(e), notes: notes(e), words: e.words, version: e.version, model: e.model })) };
}
export function reading(order, dir, { ahead = 0, brief = false, cold = 0 } = {}) {
  const { number, state, placed, begins, due, ramble, words, share } = order, log = lines(join(dir, 'log.jsonl')), at = join(dir, 'book.json'), ready = state === 'ready' && existsSync(at);
  if (brief) return { number, state: ready ? 'ready' : state === 'ready' ? 'working' : state, due, words, ...(ready && { title: titled(JSON.parse(readFileSync(at, 'utf8')).title) }) };
  return { number, state: ready ? 'ready' : state === 'ready' ? 'working' : state, placed, begins, due, words, ahead, ...(cold && { cold }), progress: log.filter(e => SAFE[e.type]).map(e => ({ at: e.at, type: e.type, say: SAFE[e.type](e) })), ...(ready && share && { share: { state: share.state, name: share.name } }), ...(ready && { book: finished(JSON.parse(readFileSync(at, 'utf8')), log, ramble) }) };
}
