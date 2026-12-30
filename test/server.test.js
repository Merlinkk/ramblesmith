import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, test } from 'node:test';
import { ears, parts } from '../server/ears.js';
import { shop } from '../server/server.js';

const quiet = { info() {}, error() {} }, open = []; after(() => open.forEach(s => s.close()));
async function run(hear, more) { const s = shop({ hear, log: quiet, ...more }).listen(0, '127.0.0.1'); open.push(s); await once(s, 'listening'); return `http://127.0.0.1:${s.address().port}`; }
const post = (at, body = 'sound', headers = {}) => fetch(`${at}/api/transcribe`, { method: 'POST', headers: { 'content-type': 'audio/webm;codecs=opus', ...headers }, body });
const word = (w, confidence = .99, punctuated_word = w) => ({ word: w.toLowerCase(), punctuated_word, confidence });

test('doubtful words stand alone, umms are never doubtful, paragraphs survive', () => {
  assert.deepEqual(parts({ words: [word('Um', .3, 'Um,'), word('Isa', .4, 'Isa,'), word('waits', .9, 'waits.'), word('Then', .99), word('nothing', .99, 'nothing.')], paragraphs: { paragraphs: [{ num_words: 3 }, { num_words: 2 }] } }), [{ text: 'Um, ', sure: true }, { text: 'Isa', sure: false }, { text: ', waits.\n\nThen nothing.', sure: true }]);
  assert.deepEqual(parts(undefined), []);
});
test('Deepgram is asked for umms, and the key only goes in the header', async () => {
  let seen; const hear = ears({ key: 'k', fetcher: async (url, o) => { seen = { url, o }; return Response.json({ metadata: { duration: 2 }, results: { channels: [{ alternatives: [{ words: [word('hi')] }] }] } }); } });
  assert.deepEqual(await hear(Buffer.from('x'), 'audio/webm'), { seconds: 2, parts: [{ text: 'hi', sure: true }] }); assert.match(seen.url, /filler_words=true/); assert.equal(seen.o.headers.authorization, 'Token k'); assert.doesNotMatch(seen.url, /Token|key/);
  await ears({ url: 'http://sprite.internal/v1/gateway/deepgram/1/', fetcher: async (url, o) => { seen = { url, o }; return Response.json({}); } })(Buffer.from('x'), 'audio/webm'); assert.match(seen.url, /gateway\/deepgram\/1\/v1\/listen/); assert.equal(seen.o.headers.authorization, undefined);
});
test('a recording comes back as words', async () => { const at = await run(async (sound, type) => ({ seconds: 1, parts: [{ text: `${sound} ${type}`, sure: true }] })), r = await post(at); assert.equal(r.status, 200); assert.deepEqual(await r.json(), { parts: [{ text: 'sound audio/webm;codecs=opus', sure: true }] }); });
test('it turns away other sites, other files, empty ones and Deepgram trouble', async () => {
  const at = await run(async () => { throw new Error('secret detail'); }); assert.equal((await post(at, 'x', { origin: 'https://elsewhere.example' })).status, 403); assert.equal((await post(at, 'x', { 'content-type': 'text/plain' })).status, 415); assert.equal((await post(at, '')).status, 400);
  const r = await post(at); assert.equal(r.status, 502); assert.doesNotMatch(await r.text(), /secret/);
});
test('one visitor can only ramble so much in an hour', async () => { let t = 1e12; const at = await run(async () => ({ parts: [] }), { now: () => t }); for (let i = 0; i < 12; i++) assert.equal((await post(at)).status, 200); assert.equal((await post(at)).status, 429); t += 3_600_001; assert.equal((await post(at)).status, 200); });
test('it serves the page and nothing outside it', async () => {
  const at = await run(async () => ({ parts: [] })); assert.match(await (await fetch(at)).text(), /Ramblesmith/); assert.equal((await fetch(`${at}/js/app.js`)).status, 200);
  for (const path of ['/..%2fkeys%2fdeepgram_key.txt', '/%2e%2e/PLAN.md', '/..%5ckeys%5cgoogle_key.txt', '/nope.html', '/%zz']) assert.ok([400, 404].includes((await fetch(at + path)).status), path);
});
test('Deepgram falls back to our own key only when the connector fails', async () => {
  const good = () => Response.json({ results: { channels: [{ alternatives: [{ words: [word('hi')] }] }] } }), run = async first => { const seen = []; const hear = ears({ url: 'http://connector', backup: 'own', fetcher: async (url, o) => { seen.push(`${new URL(url).host} ${o.headers.authorization ?? 'no key'}`); if (seen.length > 1) return good(); if (first === 'down') throw new Error('x'); return first; } }); await hear(Buffer.from('x'), 'audio/webm').catch(() => {}); return seen; };
  assert.deepEqual(await run('down'), ['connector no key', 'api.deepgram.com Token own']); assert.deepEqual(await run(new Response('no', { status: 403 })), ['connector no key', 'api.deepgram.com Token own']); assert.deepEqual(await run(good()), ['connector no key']); assert.deepEqual(await run(new Response('bad sound', { status: 400 })), ['connector no key']);
});
test('video is sent in the pieces a player asks for', async t => {
  const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = await import('node:fs'), { tmpdir } = await import('node:os'), { join } = await import('node:path'), dir = mkdtempSync(join(tmpdir(), 'film-')), was = process.env.WEB_DIR; t.after(() => { rmSync(dir, { recursive: true, force: true }); if (was === undefined) delete process.env.WEB_DIR; else process.env.WEB_DIR = was; });
  mkdirSync(join(dir, 'film')); writeFileSync(join(dir, 'film', 'a.mp4'), '0123456789'); process.env.WEB_DIR = dir; const { shop } = await import('../server/server.js?film'), s = shop({ log: quiet }).listen(0, '127.0.0.1'); open.push(s); await once(s, 'listening'); const get = (range, more = {}) => fetch(`http://127.0.0.1:${s.address().port}/film/a.mp4`, { headers: { ...(range && { range }), ...more } });
  const all = await get(); assert.equal(all.status, 200); assert.equal(all.headers.get('accept-ranges'), 'bytes'); assert.equal(all.headers.get('content-type'), 'video/mp4'); assert.equal(await all.text(), '0123456789');
  for (const [range, body, said] of [['bytes=0-1', '01', 'bytes 0-1/10'], ['bytes=7-', '789', 'bytes 7-9/10'], ['bytes=-2', '89', 'bytes 8-9/10'], ['bytes=8-99', '89', 'bytes 8-9/10']]) { const r = await get(range); assert.equal(r.status, 206); assert.equal(r.headers.get('content-range'), said); assert.equal(await r.text(), body); }
  assert.equal((await get('bytes=10-')).status, 416); assert.equal((await get('nonsense')).status, 200); assert.equal((await get(null, { 'if-none-match': all.headers.get('etag') })).status, 304);
});
