import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { orderBook } from '../server/orders.js';
import { shop } from '../server/server.js';

const quiet = { info() {}, error() {} }, folders = [], open = []; after(() => { open.forEach(s => s.close()); folders.forEach(f => rmSync(f, { recursive: true, force: true })); });
const folder = () => { const dir = mkdtempSync(join(tmpdir(), 'shelf-')); folders.push(dir); return dir; }, RAMBLE = 'my secret ramble about a lighthouse keeper who writes letters to ships that already sank long before she was even born there';
const book = title => ({ title, blurb: 'b', question: 'q', words: 12, ideas: [{ id: 1, text: 'i', quote: 'letters to ships', main: true }], scenes: [[{ text: 'One.', from: [1] }]], mutter: 'letters, eh', tape: { bubbles: [] }, version: 1, passed: true });
async function open_(deskKey = 'the-key') {
  const ours = folder(); writeFileSync(join(ours, 'the-damson-pot.json'), JSON.stringify({ state: 'ready', book: { ...book('The Damson Pot'), night: [] } }));
  const orders = orderBook(folder()), s = shop({ orders, shelf: ours, deskKey, log: quiet }).listen(0, '127.0.0.1'); open.push(s); await once(s, 'listening'); const at = `http://127.0.0.1:${s.address().port}`;
  const call = async (path, sent, key) => { const r = await fetch(at + path, { headers: { ...(key && { 'x-desk-key': key }) }, ...(sent && { method: 'POST', body: JSON.stringify(sent) }) }); return { status: r.status, got: await r.json() }; };
  const finish = (title, ready = true) => { const o = orders.place(RAMBLE, 'UTC'), f = orders.folder(o.id); f.mark('smith', 'woke', { say: 'w' }); f.save('book.json', JSON.stringify(book(title))); if (ready) orders.update(o.id, { state: 'ready' }); return o; };
  return { orders, call, finish, shelf: async () => (await call('/api/shelf')).got.map(b => b.name), remove: async o => { const { got } = await call('/api/desk', null, 'the-key'); return call('/api/desk', { number: o.number, at: got.find(x => x.number === o.number)?.at }, 'the-key'); } };
}

test('a story goes on the shelf when its writer says so, and comes off the same way', async () => {
  const { call, finish, shelf } = await open_(), o = finish('Return to Sender'), own = async () => (await call(`/api/orders/${o.id}`)).got.share;
  assert.equal(await own(), undefined); assert.deepEqual(await shelf(), ['the-damson-pot']); assert.deepEqual((await call('/api/share', { id: o.id, ramble: false })).got.share, { state: 'up', name: 'return-to-sender' });
  assert.deepEqual(await shelf(), ['return-to-sender', 'the-damson-pot']); assert.deepEqual(await own(), { state: 'up', name: 'return-to-sender' }); await call('/api/share', { id: o.id, ramble: true }); assert.deepEqual(await shelf(), ['return-to-sender', 'the-damson-pot'], 'twice is still one book');
  assert.equal((await call('/api/share', { id: o.id, back: true })).got.share, null); assert.deepEqual(await shelf(), ['the-damson-pot']); assert.equal((await call('/api/shelf/return-to-sender')).status, 404); assert.equal(await own(), undefined);
});
test('strangers never see the ticket, and see the ramble only if the writer said so', async () => {
  const { call, finish } = await open_(), shy = finish('Shy'), bold = finish('Bold'); for (const [o, ramble] of [[shy, 'yes'], [bold, true]]) await call('/api/share', { id: o.id, ramble });
  const [a, b] = await Promise.all(['shy', 'bold'].map(async n => JSON.stringify((await call(`/api/shelf/${n}`)).got))); for (const [text, o] of [[a, shy], [b, bold]]) for (const secret of [o.id, o.words, '"number"', '"zone"']) assert.ok(!text.includes(secret), secret);
  assert.doesNotMatch(a, /secret ramble|letters to ships|letters, eh/); assert.match(a, /One\./); assert.match(b, /secret ramble/); assert.match(b, /letters to ships/);
});
test('the desk needs its key, and stays shut when there isn’t one', async () => {
  const { call, finish } = await open_(), o = finish('T'); await call('/api/share', { id: o.id }); for (const key of [undefined, 'wrong']) assert.equal((await call('/api/desk', null, key)).status, 403);
  assert.equal((await call('/api/desk', { number: 1 }, 'wrong')).status, 403); let last; for (let i = 0; i < 20; i++) last = await call('/api/desk', null, 'wrong'); assert.equal(last.status, 429); assert.equal((await call('/api/desk', null, 'the-key')).status, 200, 'the right key still works');
  const none = await open_(''); for (const key of [undefined, '', 'undefined']) assert.equal((await none.call('/api/desk', null, key)).status, 403);
});
test('the desk can take one down for good, and unfinished or unknown stories can’t go up', async () => {
  const { call, finish, shelf, remove } = await open_(), o = finish('Rude'); for (const id of [finish('Half', false).id, 'aaaaaaaaaaaaaaaa', '../orders', undefined]) assert.equal((await call('/api/share', { id })).status, 409);
  await call('/api/share', { id: o.id }); assert.equal((await call('/api/desk', { number: o.number, at: 5 }, 'the-key')).status, 409); assert.equal((await shelf()).length, 2); assert.equal((await remove(o)).got.share, 'no'); assert.deepEqual(await shelf(), ['the-damson-pot']);
  assert.equal((await call('/api/share', { id: o.id })).status, 409); await call('/api/share', { id: o.id, back: true }); assert.equal((await call('/api/share', { id: o.id })).status, 409, 'no way round it');
});
test('two stories with one title get two places, and neither pushes out ours', async () => {
  const { call, finish, shelf } = await open_(); for (const t of ['The Damson Pot', 'The Damson Pot', '夜']) await call('/api/share', { id: finish(t).id }); assert.deepEqual((await shelf()).toSorted(), ['the-damson-pot', 'the-damson-pot-2', 'the-damson-pot-3', 'untitled']);
});
