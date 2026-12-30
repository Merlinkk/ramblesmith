import assert from 'node:assert/strict';
import { once } from 'node:events';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { titled } from '../forge/checks.js';
import { allowanceDay, goodZone, morning, nextAllowance, orderBook } from '../server/orders.js';
import { shop } from '../server/server.js';
import { shift } from '../server/shift.js';
import { WORDS } from '../server/words.js';

const quiet = { info() {}, error() {} }, folders = [], open = [], HOUR = 3_600_000, at = s => Date.parse(s), RAMBLE = 'so there is this lighthouse keeper and she writes letters to ships that already sank and one night one of them writes back to her';
after(() => { open.forEach(s => s.close()); folders.forEach(f => rmSync(f, { recursive: true, force: true })); });
const book = (t, more) => { const dir = mkdtempSync(join(tmpdir(), 'orders-')), clock = { t: at(t) }; folders.push(dir); return { dir, clock, orders: orderBook(dir, { now: () => clock.t, room: 5, ...more }) }; };
const STORY = { title: 'Return to Sender', blurb: 'b', question: 'q', words: 12, ideas: [{ id: 1, text: 'i', quote: 'letters to ships', main: true }], scenes: [[{ text: 'One.', from: [1] }]], mutter: 'm', tape: { bubbles: [] }, version: 1, passed: true, secret: 'x' };
const writes = async ({ order }) => { order.mark('smith', 'woke', { say: 'w' }); order.mark('smith', 'planned', { say: 'Heats up three plans: The Spoiler.' }); order.save('book.json', JSON.stringify(STORY)); return STORY; };

test('ready at seven the next morning, wherever they are', () => {
  assert.equal(morning(at('2026-12-30T17:00:00Z'), 'Asia/Kolkata'), at('2026-12-31T01:30:00Z')); assert.equal(morning(at('2026-12-30T04:00:00Z'), 'America/New_York'), at('2026-12-30T12:00:00Z'));
  assert.equal(morning(at('2026-12-30T00:30:00Z'), 'Asia/Kolkata'), at('2026-12-31T01:30:00Z'), 'an hour is not enough time'); assert.equal(morning(at('2026-03-08T04:00:00Z'), 'America/New_York'), at('2026-03-08T11:00:00Z'), 'the clocks change that night');
  assert.equal(goodZone('Mars/Base'), 'UTC'); assert.equal(goodZone(7), 'UTC'); assert.equal(goodZone('Asia/Kolkata'), 'Asia/Kolkata');
});
test('five a night, then the next night, then no more', () => {
  const { orders } = book('2026-12-30T18:00:00Z', { nights: 3 }), made = Array.from({ length: 16 }, () => orders.place(RAMBLE, 'Asia/Kolkata')); assert.deepEqual(made.map(o => o && new Date(o.due).toISOString().slice(8, 10)), [...Array(5).fill('31'), ...Array(5).fill('01'), ...Array(5).fill('02'), null]);
  assert.equal(orders.ahead(made[7]), 7); assert.equal(orders.opening('Asia/Kolkata'), null);
  assert.deepEqual(made.slice(0, 15).map(o => o.number), Array.from({ length: 15 }, (_, i) => i + 1)); assert.equal(new Set(made.slice(0, 15).map(o => o.id)).size, 15);
});
test('a shouted title is calmed down, and the rest are left alone', () => { assert.equal(titled('THE POT OF JAM'), 'The Pot of Jam'); assert.equal(titled('Under-Tens Go Free'), 'Under-Tens Go Free'); assert.equal(titled('1987'), '1987'); });
test('the allowance turns over at midnight in California', () => { assert.notEqual(allowanceDay(at('2026-12-30T07:59:00Z')), allowanceDay(at('2026-12-30T08:01:00Z'))); assert.ok(Math.abs(nextAllowance(at('2026-12-30T05:00:00Z')) - at('2026-12-30T08:00:00Z')) <= HOUR / 4); });
test('the shift writes what is due and leaves the rest', async () => {
  const { orders, clock } = book('2026-12-30T10:00:00Z'), o = orders.place(RAMBLE, 'Asia/Kolkata'); assert.deepEqual(await shift({ orders, now: () => clock.t, log: quiet, work: writes }), [], 'too early');
  clock.t = o.begins; assert.deepEqual(await shift({ orders, now: () => clock.t, log: quiet, work: writes }), [o.id]); assert.equal(orders.find(o.id).state, 'ready'); assert.equal(existsSync(join(orders.dir, 'shift.lock')), false); assert.deepEqual(await shift({ orders, now: () => clock.t, log: quiet, work: writes }), [], 'not twice');
});
test('a failure is tried again an hour later, three times at most', async () => {
  const { orders, clock } = book('2026-12-30T18:00:00Z'), o = orders.place(RAMBLE, 'Asia/Kolkata'); let tried = 0; const run = () => shift({ orders, now: () => clock.t, log: quiet, work: async () => { tried++; throw new Error('no'); } });
  await run(); await run(); assert.equal(tried, 1); for (let i = 0; i < 4; i++) { clock.t += HOUR + 1; await run(); } assert.equal(tried, 3); assert.equal(orders.find(o.id).state, 'stuck');
});
test('when the free AI runs dry the fire goes out, and everybody in the pile gets a new time', async () => {
  const { orders, clock } = book('2026-12-30T18:00:00Z'), [a, b] = [0, 1].map(() => orders.place(RAMBLE, 'Asia/Kolkata')); let tried = 0; const dry = async () => { tried++; throw Object.assign(new Error('spent'), { spent: true }); }; assert.equal(orders.cold(), 0);
  await shift({ orders, now: () => clock.t, log: quiet, work: dry }); await shift({ orders, now: () => clock.t, log: quiet, work: dry }); assert.equal(tried, 1, 'nobody is asked again until it’s back'); const back = orders.cold(); assert.ok(back - clock.t > 13 * HOUR && back - clock.t < 15 * HOUR); assert.notEqual(allowanceDay(back), allowanceDay(clock.t));
  for (const { id } of [a, b]) { const now = orders.find(id); assert.equal(now.state, 'waiting'); assert.equal(now.tries, 0); assert.equal(now.begins, back); assert.equal(now.due, back + HOUR); }
  const late = orders.place(RAMBLE, 'Asia/Kolkata'); assert.ok(late.begins >= back, 'new ones are booked for after it’s back'); clock.t = back + 1; assert.equal(orders.cold(), 0); await shift({ orders, now: () => clock.t, log: quiet, work: writes }); assert.equal(orders.find(a.id).state, 'ready'); assert.equal(orders.find(b.id).state, 'ready');
});
test('when everything is only busy he looks again in half an hour, and it costs nobody a try', async () => {
  const { orders, clock } = book('2026-12-30T18:00:00Z'), a = orders.place(RAMBLE, 'Asia/Kolkata'); for (let i = 0; i < 5; i++) { await shift({ orders, now: () => clock.t, log: quiet, work: async () => { throw Object.assign(new Error('503'), { busy: true }); } }); const now = orders.find(a.id); assert.equal(now.state, 'waiting'); assert.equal(now.tries, 0); assert.equal(now.begins, clock.t + HOUR / 2); clock.t = now.begins; } assert.equal(orders.cold(), 0);
});
test('a ramble handed in while the fire is out says so, and is kept', async () => {
  const { orders, clock } = book('2026-12-30T20:00:00Z'), s = shop({ orders, log: quiet, now: () => clock.t }).listen(0, '127.0.0.1'); open.push(s); await once(s, 'listening'); const url = `http://127.0.0.1:${s.address().port}`, post = async () => (await fetch(`${url}/api/orders`, { method: 'POST', body: JSON.stringify({ ramble: RAMBLE, zone: 'Asia/Kolkata' }) })).json();
  assert.equal((await post()).cold, undefined); const back = clock.t + 8 * HOUR; orders.goOut(back); const o = await post(); assert.equal(o.cold, back); assert.ok(o.due > back); const seen = await (await fetch(`${url}/api/orders/${o.id}`)).json(); assert.equal(seen.cold, back); assert.equal(seen.state, 'waiting'); clock.t = back + 1; assert.equal((await (await fetch(`${url}/api/orders/${o.id}`)).json()).cold, undefined);
});
test('a crash is picked up again, and two shifts never overlap', async () => {
  const { orders, clock } = book('2026-12-30T18:00:00Z'), o = orders.place(RAMBLE, 'Asia/Kolkata'); orders.update(o.id, { state: 'working', tries: 1 }); writeFileSync(join(orders.dir, 'shift.lock'), '999999999');
  let go; const slow = shift({ orders, now: () => clock.t, log: quiet, work: async x => { await new Promise(r => { go = r; }); return writes(x); } }); assert.deepEqual(await shift({ orders, now: () => clock.t, log: quiet, work: writes }), [], 'somebody is already on shift'); go(); assert.deepEqual(await slow, [o.id]);
});

test('an order goes in, keeps its secrets while he works, and comes out as a story', async () => {
  const { orders, clock } = book('2026-12-30T18:00:00Z'), s = shop({ orders, log: quiet, now: () => clock.t }).listen(0, '127.0.0.1'); open.push(s); await once(s, 'listening'); const url = `http://127.0.0.1:${s.address().port}`, post = (ramble, headers = {}) => fetch(`${url}/api/orders`, { method: 'POST', headers, body: JSON.stringify({ ramble, zone: 'Asia/Kolkata' }) });
  assert.equal((await post('too short')).status, 400); assert.equal((await post('word '.repeat(5000))).status, 413); assert.equal((await post(RAMBLE, { origin: 'https://elsewhere.example' })).status, 403); assert.equal((await fetch(`${url}/api/orders`, { method: 'POST', body: '{' })).status, 400);
  const r = await post(RAMBLE); assert.equal(r.status, 201); const { id, number } = await r.json(); assert.equal(number, 1); assert.match(id, /^[\w-]{16}$/);
  orders.folder(id).mark('smith', 'planned', { say: 'Heats up three plans: The Spoiler.' }); orders.update(id, { why: 'secret trouble' }); const early = await (await fetch(`${url}/api/orders/${id}`)).text(); assert.match(early, /planned three/); assert.doesNotMatch(early, /Spoiler|lighthouse|secret/);
  await shift({ orders, now: () => clock.t, log: quiet, work: writes }); const late = await (await fetch(`${url}/api/orders/${id}`)).json(); assert.equal(late.state, 'ready'); assert.equal(late.book.title, STORY.title); assert.equal(late.book.ramble, RAMBLE); assert.equal(late.book.secret, undefined);
  const page = await fetch(`${url}/s/${id}`); assert.equal(page.headers.get('x-robots-tag'), 'noindex'); assert.equal(page.headers.get('referrer-policy'), 'no-referrer');
  for (const bad of ['nope', '..%2f..%2forders', 'aaaaaaaaaaaaaaaa']) assert.equal((await fetch(`${url}/api/orders/${bad}`)).status, 404); assert.equal((await fetch(`${url}/api/orders`)).status, 404, 'orders are never listed');
  assert.equal((await post(RAMBLE)).status, 201); assert.equal((await post(RAMBLE)).status, 201); assert.equal((await post(RAMBLE)).status, 429);
});

test('the counter says how many places are left, and for which morning', () => {
  const { orders } = book('2026-12-30T18:00:00Z'); assert.deepEqual([orders.opening('Asia/Kolkata').left, orders.opening('Asia/Kolkata').wait], [5, 0]); for (let i = 0; i < 5; i++) orders.place(RAMBLE, 'Asia/Kolkata');
  const next = orders.opening('Asia/Kolkata'); assert.deepEqual([next.left, next.wait, new Date(next.due).toISOString()], [5, 1, '2027-01-01T01:30:00.000Z']);
});
test('three words get you back, however you type them', async () => {
  assert.equal(new Set(WORDS).size, WORDS.length); assert.ok(WORDS.length >= 250 && WORDS.every(w => /^[a-z]{3,9}$/.test(w)), String(WORDS.length));
  const { orders, clock } = book('2026-12-30T18:00:00Z'), o = orders.place(RAMBLE, 'Asia/Kolkata'), s = shop({ orders, log: quiet, now: () => clock.t }).listen(0, '127.0.0.1'); open.push(s); await once(s, 'listening'); const ask = said => fetch(`http://127.0.0.1:${s.address().port}/api/find`, { method: 'POST', body: JSON.stringify({ words: said }) });
  assert.match(o.words, /^[a-z]+ [a-z]+ [a-z]+$/); for (const said of [o.words, o.words.toUpperCase(), `  ${o.words.split(' ').join(', ')}. `, o.words.replaceAll(' ', '-')]) { const r = await ask(said); assert.equal(r.status, 200); assert.equal((await r.json()).id, o.id); }
  for (const bad of ['', 'nope nope nope', null, o.words.split(' ')[0]]) assert.equal((await ask(bad)).status, 404); let last; for (let i = 0; i < 20; i++) last = (await ask('a b c')).status; assert.equal(last, 429); clock.t += HOUR + 1; assert.equal((await ask(o.words)).status, 200);
});
test('orders from before tickets had words are given some', () => { const { orders, dir } = book('2026-12-30T18:00:00Z'), o = orders.place(RAMBLE, 'Asia/Kolkata'); orders.update(o.id, { words: undefined }); assert.match(orderBook(dir).find(o.id).words, /^[a-z]+ [a-z]+ [a-z]+$/); });
test('a story written early gives that night its place back', async () => {
  const { orders, clock } = book('2026-12-30T04:00:00Z'); orders.place(RAMBLE, 'Asia/Kolkata'); orders.place(RAMBLE, 'Asia/Kolkata'); assert.equal(orders.opening('Asia/Kolkata').left, 3);
  await shift({ orders, now: () => clock.t, log: quiet, every: true, work: writes }); assert.equal(orders.opening('Asia/Kolkata').left, 5);
});
