import assert from 'node:assert/strict';
import { appendFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { modelsFor, openBrain, readJson, STORIES_A_DAY } from '../forge/brain.js';
import { faults, opening, prose, readPages, stockPhrases, wasSaid, words } from '../forge/checks.js';
import { openOrder } from '../forge/log.js';
import { workTheNight } from '../forge/night.js';

const RAMBLE = 'So there is a ferry that only runs at night, and her sister, no wait, her aunt drives it. It smells of oranges.';
const filler = (tag, n, end = '') => Array.from({ length: n }, (_, i) => `[${tag}] ${Array.from({ length: 60 }, (_, j) => `word${i}x${j}`).join(' ')}.`).join('\n\n') + end;
const DRAFT = `${filler('1', 15)}\n\n***\n\n${filler('2,3', 14)}\n\n[new] SECRETENDING happens here.`;
const good = { guessed: false, stakes: true, makes_sense: true, cut: [], fixes: [], verdict: 'Acceptable.' };

// Stands in for the model. `reviews` is what the Foreman says about each version.
function fake(reviews = [good], change = {}) {
  const asked = [];
  let judged = 0;
  const answers = {
    listen: () => JSON.stringify({ ideas: [{ text: 'A night ferry.', quote: 'a ferry that only runs at night', main: true }, { text: 'Her aunt drives it.', quote: 'her aunt drives it', main: true }, { text: 'Oranges.', quote: 'It smells of oranges' }, { text: 'A dragon.', quote: 'a dragon lives there' }], mood: 'funny', open: [], mutter: 'Oranges. Fine.' }),
    plan: () => JSON.stringify({ plans: ['A', 'B', 'C'].map(name => ({ name, lead: 'Isa', wants: 'x', cost: 'y', ending: `PLANNED${name}`, clues: ['z'], uses: [1] })) }),
    pick: () => JSON.stringify({ keep: 2, why: 'Best.', binned: [{ plan: 1, why: 'Dull.' }, { plan: 3, why: 'Seen it.' }] }),
    draft: () => DRAFT, rewrite: () => DRAFT, mend: () => DRAFT.replace('SECRETENDING', 'MENDED'),
    guess: () => JSON.stringify({ guess: 'She rows away.', sure: 70, bored: '', care: 'Isa' }),
    judge: () => JSON.stringify(reviews[Math.min(judged++, reviews.length - 1)]),
    wrap: () => JSON.stringify({ title: 'Night Fare', blurb: 'b', question: 'q' }),
    talk: () => JSON.stringify({ bubbles: [0, 1, 2, 3, 4, 999].map(event => ({ event, who: 'smith', line: 'hm', ...(event && { spoils: false }) })), antic: 'nap', report: 'Asleep.' }),
    ...change,
  };
  const ask = async question => { asked.push(question); return { made: question.shape(answers[question.job]()), model: 'fake' }; };
  return { ask, asked, jobs: () => asked.map(a => a.job) };
}
function folder(t) { const dir = mkdtempSync(join(tmpdir(), 'forge-')); t.after(() => rmSync(dir, { recursive: true, force: true })); return dir; }

test('a good first draft goes straight through', async t => {
  const order = openOrder(folder(t)), model = fake(), book = await workTheNight({ ramble: RAMBLE, order, ask: model.ask });
  assert.equal(book.title, 'Night Fare');
  assert.equal(book.passed, true);
  assert.deepEqual(model.jobs(), ['listen', 'plan', 'pick', 'draft', 'guess', 'judge', 'wrap', 'talk']);
  assert.deepEqual(order.read().map(e => e.type), ['woke', 'listened', 'planned', 'binned', 'binned', 'kept', 'drafted', 'guessed', 'passed', 'finished', 'slept']);
});

test('ideas nobody said are thrown away', async t => {
  const book = await workTheNight({ ramble: RAMBLE, order: openOrder(folder(t)), ask: fake().ask });
  assert.deepEqual(book.ideas.map(i => i.text), ['A night ferry.', 'Her aunt drives it.', 'Oranges.']);
});

test('the cold read sees neither the ending, the plan nor the ramble', async t => {
  const model = fake();
  await workTheNight({ ramble: RAMBLE, order: openOrder(folder(t)), ask: model.ask });
  const { system, user } = model.asked.find(a => a.job === 'guess');
  for (const secret of ['SECRETENDING', 'PLANNEDB', 'only runs at night']) assert.ok(!(system + user).includes(secret), secret);
  assert.ok(user.includes('word0x0'));
});

test('a guessed ending goes back in the fire, with the guess in the notes', async t => {
  const order = openOrder(folder(t)), model = fake([{ ...good, guessed: true }, good]), book = await workTheNight({ ramble: RAMBLE, order, ask: model.ask });
  assert.equal(book.version, 2);
  assert.ok(model.asked.find(a => a.job === 'rewrite').user.includes('She rows away.'));
  assert.equal(order.read().filter(e => e.type === 'rejected').length, 1);
});

test('after two rewrites he hands over the best one and says it was not approved', async t => {
  const order = openOrder(folder(t)), model = fake([{ ...good, stakes: false }, { ...good, guessed: true }, { ...good, makes_sense: false }]), book = await workTheNight({ ramble: RAMBLE, order, ask: model.ask });
  assert.equal(model.jobs().filter(j => j === 'rewrite').length, 2);
  assert.equal(book.version, 2);
  assert.equal(book.passed, false);
  assert.match(order.read().find(e => e.type === 'finished').say, /never fully approved/);
});

test('after a crash he carries on without redoing or relogging finished steps', async t => {
  const dir = folder(t), broken = fake([good], { wrap: () => { throw new Error('power cut'); } });
  await assert.rejects(workTheNight({ ramble: RAMBLE, order: openOrder(dir), ask: broken.ask }), /power cut/);
  appendFileSync(join(dir, 'log.jsonl'), '{"n":99,"at":1'); // the crash cut a line short
  const before = openOrder(dir).read().length, again = fake();
  appendFileSync(join(dir, 'log.jsonl'), '\n');
  await workTheNight({ ramble: RAMBLE, order: openOrder(dir), ask: again.ask });
  assert.deepEqual(again.jobs(), ['wrap', 'talk']);
  assert.equal(openOrder(dir).read().length, before + 2);
});

test('a crash between two questions never logs a moment twice', async t => {
  for (const job of ['listen', 'judge']) {
    const dir = folder(t), broken = fake([good], { [job]: () => { throw new Error('power cut'); } });
    await assert.rejects(workTheNight({ ramble: RAMBLE, order: openOrder(dir), ask: broken.ask }), /power cut/);
    await workTheNight({ ramble: RAMBLE, order: openOrder(dir), ask: fake().ask });
    const types = openOrder(dir).read().map(e => e.type);
    for (const type of ['woke', 'guessed']) assert.equal(types.filter(x => x === type).length, 1, `${type} after ${job}`);
  }
});

test('a story that passes with notes is mended once', async t => {
  const order = openOrder(folder(t)), book = await workTheNight({ ramble: RAMBLE, order, ask: fake([{ ...good, fixes: ['The clock is wrong.'] }]).ask });
  assert.equal(book.mended, true);
  assert.match(prose(book.scenes), /MENDED/);
  assert.equal(order.read().find(e => e.type === 'mended').say, 'Mends 1 small thing the Foreman pointed at.');
});

test('if mending breaks the story, the approved version is kept', async t => {
  const order = openOrder(folder(t)), book = await workTheNight({ ramble: RAMBLE, order, ask: fake([{ ...good, fixes: ['x'] }], { mend: () => '[1] Too short now.' }).ask });
  assert.equal(book.mended, false);
  assert.match(prose(book.scenes), /SECRETENDING/);
  assert.ok(!order.read().some(e => e.type === 'mended'));
});

test('bubbles for moments that never happened are dropped, and unsure ones count as spoilers', async t => {
  const { tape } = await workTheNight({ ramble: RAMBLE, order: openOrder(folder(t)), ask: fake().ask });
  assert.deepEqual(tape.bubbles.map(b => b.event), [0, 1, 2, 3, 4]);
  assert.deepEqual(tape.bubbles.map(b => b.spoils), [true, false, false, false, false]);
});

test('pages keep their tags, and made-up idea numbers are ignored', () => {
  const scenes = readPages('[1, 9] One.\n\nNo tag here.\n\n* * *\n\n[new] Two.', [{ id: 1 }]);
  assert.deepEqual(scenes, [[{ text: 'One.', from: [1] }, { text: 'No tag here.', from: [] }], [{ text: 'Two.', from: [] }]]);
});

test('the opening stops at whole paragraphs, near its share', () => {
  const scenes = readPages(DRAFT, [{ id: 1 }, { id: 2 }, { id: 3 }]), part = opening(scenes), share = words(part) / words(prose(scenes));
  assert.ok(share > .45 && share <= .56, String(share));
});

test('code finds missing ideas, wrong lengths and stock phrases', () => {
  const found = faults([[{ text: 'Her heart pounded. A testament to grit. The silence stretched. Something shifted between them.', from: [1] }]], [{ id: 1, main: true, text: 'a' }, { id: 2, main: true, text: 'the bell' }, { id: 3, text: 'small' }]);
  assert.equal(found.length, 3);
  assert.match(found.join(' '), /Too short.*Stock phrases.*the bell/);
  assert.equal(stockPhrases('He tied the rope and swore at the gulls.').length, 0);
});

test('a quote must be in the ramble as whole words', () => {
  assert.ok(wasSaid('her aunt, drives IT', RAMBLE));
  assert.ok(!wasSaid('unt drives', RAMBLE));
  assert.ok(!wasSaid('', RAMBLE));
});

test('JSON is found inside fences and chatter', () => assert.deepEqual(readJson('Sure!\n```json\n{"a":[1]}\n```\nDone.'), { a: [1] }));

const reply = (status, body) => ({ ok: status < 400, status, json: async () => body, text: async () => JSON.stringify(body) });
const gemini = (text, finishReason = 'STOP') => reply(200, { candidates: [{ finishReason, content: { parts: [{ text: 'thinking...', thought: true }, { text }] } }] });
function phone(...replies) { const seen = []; return { seen, fetch: async (url, { headers, body }) => { seen.push({ url, headers, body: JSON.parse(body) }); return replies.shift(); } }; }
const doors = { gemini: { url: 'http://g/' }, openrouter: { url: 'http://o', key: 'k' } };

test('when a model is busy or answers badly, the next one is asked, through its own door', async () => {
  const line = phone(reply(503, { error: 'busy' }), gemini('nope'), reply(200, { choices: [{ message: { content: '{"a":1}' } }] }));
  const ask = openBrain({ doors, models: () => ['gemini/one', 'gemini/two', 'openrouter/x/three:free'], pause: 0, fetch: line.fetch });
  assert.deepEqual(await ask({ job: 'j', system: 's', user: 'u', shape: readJson }), { made: { a: 1 }, model: 'openrouter/x/three:free' });
  assert.deepEqual(line.seen.map(s => s.url), ['http://g/v1beta/models/one:streamGenerateContent?alt=sse', 'http://g/v1beta/models/two:streamGenerateContent?alt=sse', 'http://o/v1/chat/completions']);
  assert.equal(line.seen[0].body.systemInstruction.parts[0].text, 's');
  assert.equal(line.seen[2].body.model, 'x/three:free');
  assert.equal(line.seen[2].headers.authorization, 'Bearer k');
  assert.ok(!('x-goog-api-key' in line.seen[0].headers));
});

test('a model that has used up its day is not asked again', async () => {
  const spent = () => reply(429, { error: { quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' } }), line = phone(spent(), gemini('one'), gemini('two'));
  const ask = openBrain({ doors, models: () => ['gemini/a', 'gemini/b'], pause: 0, fetch: line.fetch });
  assert.equal((await ask({ job: 'j' })).made, 'one');
  assert.equal((await ask({ job: 'j' })).model, 'gemini/b');
  assert.equal(line.seen.length, 3);
  const none = phone(spent()); 
  await assert.rejects(openBrain({ doors, models: () => ['gemini/a'], pause: 0, fetch: none.fetch })({ job: 'j' }), /no model gave/);
  assert.equal(none.seen.length, 1);
});

test('a full night fits in the free allowance, even when every story is rewritten twice', async t => {
  const bad = { ...good, guessed: true }, model = fake([bad, bad, { ...good, fixes: ['x'] }]);
  await workTheNight({ ramble: RAMBLE, order: openOrder(folder(t)), ask: model.ask });
  const used = {};
  for (const job of model.jobs()) used[modelsFor(job)[0]] = (used[modelsFor(job)[0]] ?? 0) + 1;
  assert.equal(model.jobs().filter(j => j === 'judge').length, 3);
  for (const [name, count] of Object.entries(used)) assert.ok(count * STORIES_A_DAY <= (/lite/.test(name) ? 500 : 20), `${name}: ${count} a story`);
  for (const job of ['listen', 'plan', 'pick', 'draft', 'guess', 'judge', 'rewrite', 'mend', 'wrap', 'talk']) { const names = modelsFor(job); assert.equal(new Set(names).size, names.length); assert.ok(names.length >= 4, job); assert.ok(!names.some(n => /3\.7-flash|3\.5-flash$/.test(n)), 'those are other models under an old name'); }
});

test('used up and busy are told apart', async () => {
  const doors = { gemini: { url: 'http://x' } }, used = () => new Response('{"error":{"code":429,"message":"Quota exceeded per day"}}', { status: 429 }), busy = () => new Response('{"error":{"code":503,"message":"high demand"}}', { status: 503 }), broken = () => new Response('{"error":{"code":400,"message":"no"}}', { status: 400 });
  const ask = answers => openBrain({ doors, pause: 0, patience: [], models: () => Object.keys(answers).map(n => `gemini/${n}`), fetch: async url => answers[url.match(/models\/(\w+):/)[1]]() })({ job: 'draft' }).then(() => 'fine', e => [e.spent, e.busy]);
  assert.deepEqual(await ask({ a: used, b: used, c: busy }), [true, false]); assert.deepEqual(await ask({ a: used, b: busy, c: busy }), [false, true]); assert.deepEqual(await ask({ a: busy, b: busy }), [false, true]); assert.deepEqual(await ask({ a: used, b: used, c: broken }), [false, false]);
});

test('a job with nothing connected says so', () => assert.rejects(openBrain({ doors: {} })({ job: 'draft' }), /no model is connected/));

test('a long answer is read as it arrives in pieces, and one that stops halfway is not trusted', async () => {
  const sent = (...parts) => new Response(parts.map(p => `data: ${JSON.stringify(p)}\r\n\r\n`).join(''), { status: 200, headers: { 'content-type': 'text/event-stream' } }), piece = (text, finishReason, thought) => ({ candidates: [{ content: { parts: [{ text, thought }] }, ...(finishReason && { finishReason }) }] });
  const ask = answer => openBrain({ doors: { gemini: { url: 'http://g' } }, models: () => ['gemini/one'], tries: 1, fetch: async () => answer })({ job: 'draft', system: 's', user: 'u' });
  assert.equal((await ask(sent(piece('hmm', null, true), piece('Once '), piece('upon '), piece('a goat.', 'STOP'), { usageMetadata: {} }))).made, 'Once upon a goat.');
  await assert.rejects(ask(sent(piece('Once '), piece('upon'))), /stopped halfway/); await assert.rejects(ask(sent(piece('Once'), { error: { code: 503, message: 'busy' } })), /503 busy/); await assert.rejects(ask(sent(piece('Once', 'MAX_TOKENS'))), /cut short/); await assert.rejects(ask(sent()), /empty reply/);
});

test('for the writing, he waits for his best model when it is only busy', async () => {
  const busy = () => reply(503, { error: 'high demand' }), names = () => ['gemini/best', 'gemini/spare'], run = (job, ...replies) => { const line = phone(...replies); return openBrain({ doors, models: names, pause: 0, patience: [0, 0], fetch: line.fetch })({ job, system: 's', user: 'u' }).then(r => [r.model, line.seen.length]); };
  assert.deepEqual(await run('draft', busy(), busy(), gemini('done')), ['gemini/best', 3]); assert.deepEqual(await run('draft', busy(), busy(), busy(), gemini('done')), ['gemini/spare', 4]); assert.deepEqual(await run('judge', busy(), gemini('done')), ['gemini/spare', 2]);
});

test('our own key steps in when the connector breaks, and not when Google is merely busy', async () => {
  const linked = { gemini: { url: 'http://connector', backup: { url: 'http://google', key: 'own' } } }, run = async (...replies) => { const line = phone(...replies); const r = await openBrain({ doors: linked, models: () => ['gemini/one'], tries: 1, pause: 0, patience: [], fetch: async (...a) => { const got = await line.fetch(...a); if (got === 'down') throw new Error('unreachable'); return got; } })({ job: 'judge', system: 's', user: 'u' }).catch(e => e.message); return [r.made ?? r, line.seen.map(s => `${s.url.split('/')[2]} ${s.headers['x-goog-api-key'] ?? 'no key'}`)]; };
  for (const broken of ['down', reply(403, { error: 'denied' }), reply(502, { error: { code: 'operation_timeout' } }), reply(500, { error: { code: 'internal' } })]) assert.deepEqual(await run(broken, gemini('done')), ['done', ['connector no key', 'google own']]);
  for (const busy of [reply(503, { error: { code: 503 } }), reply(429, { error: { code: 429 } })]) assert.deepEqual((await run(busy, gemini('done')))[1], ['connector no key']); assert.deepEqual((await run(gemini('fine')))[1], ['connector no key']);
});
