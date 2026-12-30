// Putting a story on his shelf, where anybody can read it. It goes up as soon as its writer says so, and they can take it down whenever they like. The desk can take one down too, for good.
import { createHash, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { finished } from './reading.js';

const read = path => JSON.parse(readFileSync(path, 'utf8')), names = dir => dir && existsSync(dir) ? readdirSync(dir).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)) : [], same = (a, b) => timingSafeEqual(...[a, b].map(s => createHash('sha256').update(String(s)).digest()));

/** `ours` is the shelf that comes with the site. `key` opens the desk, and without one it stays shut. */
export function sharing({ orders, ours, key, now = Date.now }) {
  const dir = join(orders.dir, 'shelf'), ready = o => o?.state === 'ready' && existsSync(join(orders.folder(o.id).dir, 'book.json'));
  /** What strangers would see. Nothing in it leads back to the ticket, and their own words are left out unless they said yes to that. */
  function open(o) {
    const at = orders.folder(o.id).dir, log = readFileSync(join(at, 'log.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)), book = finished(read(join(at, 'book.json')), log, o.share?.ramble ? o.ramble : '');
    if (!o.share?.ramble) { delete book.ramble; delete book.mutter; book.ideas = []; book.scenes = book.scenes.map(scene => scene.map(({ text }) => ({ text, from: [] }))); }
    return { state: 'ready', placed: o.placed, due: o.due, book };
  }
  const slug = title => { const base = title.normalize('NFKD').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50).replace(/-+$/, '') || 'untitled', taken = new Set([...names(ours), ...names(dir)]); let name = base; for (let n = 2; taken.has(name); n++) name = `${base}-${n}`; return name; };
  const down = o => { if (o.share?.name) rmSync(join(dir, `${o.share.name}.json`), { force: true }); };
  const file = name => /^[a-z0-9-]{1,60}$/.test(name ?? '') ? [ours, dir].filter(Boolean).map(d => join(d, `${name}.json`)).find(existsSync) : undefined;

  const up = () => orders.all().filter(o => o.share?.state === 'up' && ready(o) && file(o.share.name)).sort((a, b) => b.share.at - a.share.at);

  return {
    /** Puts it up. Doing it again only changes whether their ramble goes with it. */
    put(id, ramble) {
      let o = orders.find(id); if (!ready(o) || o.share?.state === 'no') return null; down(o); o = orders.update(id, { share: { state: 'up', ramble: ramble === true, at: now() } });
      const story = open(o), name = slug(story.book.title), to = join(dir, `${name}.json`); mkdirSync(dir, { recursive: true }); writeFileSync(`${to}.part`, JSON.stringify(story)); renameSync(`${to}.part`, to); return orders.update(id, { share: { ...o.share, name } }).share;
    },
    takeBack(id) { const o = orders.find(id); if (!o?.share) return null; down(o); return orders.update(id, { share: o.share.state === 'no' ? o.share : undefined }); },

    opens: said => !!key && typeof said === 'string' && same(said, key),
    /** Everything visitors have put up, newest first. */
    desk: () => up().map(o => ({ number: o.number, at: o.share.at, name: o.share.name, ramble: o.share.ramble, ...open(o) })),
    /** Takes one off for good. `at` makes sure it's still the version that was read. */
    remove(number, at) { const o = orders.all().find(o => o.number === number); if (o?.share?.state !== 'up' || o.share.at !== at) return null; down(o); return orders.update(o.id, { share: { ...o.share, state: 'no', name: undefined } }).share; },

    /** The shelf: the newest from visitors first, then ours. */
    list(most = 30) {
      return [...up().slice(0, most).map(o => o.share.name), ...names(ours)].map(name => { const { book } = read(file(name)); return { name, title: book.title, blurb: book.blurb, words: book.words }; });
    },
    book: name => { const at = file(name); return at ? read(at) : null; },
  };
}
