// Asks a model a question. On the Sprite each door's `url` is a connector's address, and there is no key.

const wait = ms => new Promise(done => setTimeout(done, ms));

/** Finds the JSON in a reply, even when the model wraps it in a code fence or adds a sentence. */
export function readJson(text) {
  const from = text.search(/[[{]/), to = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'));
  if (from < 0 || to <= from) throw new Error('no JSON in the reply');
  return JSON.parse(text.slice(from, to + 1));
}

/** Gemini's answer arrives in pieces, one JSON object per "data:" line. A plain JSON answer is read too, in case something on the way joined them up. */
function pieces(sent) {
  const whole = sent.trim(); if (/^[[{]/.test(whole)) return [JSON.parse(whole)].flat();
  return whole.split(/\r?\n/).filter(line => line.startsWith('data:')).map(line => JSON.parse(line.slice(5)));
}

// The two kinds of API we talk to. Each says how to ask, and how to read the answer.
const DOORS = {
  gemini: {
    // Fly.io's gateway hangs up when nothing has arrived after two minutes, and his best model thinks for longer than that before a story.
    // So the answer is asked for as a stream, with the thinking included. The thoughts start the stream early, and read() leaves them out.
    path: model => `/v1beta/models/${model}:streamGenerateContent?alt=sse`,
    keyed: key => ({ 'x-goog-api-key': key }),
    body: (model, { system, user, heat, limit }) => ({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: { temperature: heat, maxOutputTokens: limit, ...(!/lite/.test(model) && { thinkingConfig: { includeThoughts: true } }) } }),
    read: async reply => {
      const got = pieces(await reply.text()), broke = got.find(piece => piece.error); if (broke) throw new Error(`${broke.error.code ?? ''} ${broke.error.message ?? 'stopped halfway'}`.trim());
      const first = got.map(piece => piece.candidates?.[0]).filter(Boolean), end = first.findLast(c => c.finishReason)?.finishReason; if (first.length && !end) throw new Error('the reply stopped halfway');
      return { text: first.flatMap(c => c.content?.parts ?? []).filter(part => !part.thought).map(part => part.text ?? '').join(''), cut: end === 'MAX_TOKENS' };
    },
  },
  openrouter: {
    path: () => '/v1/chat/completions',
    keyed: key => ({ authorization: `Bearer ${key}` }),
    body: (model, { system, user, heat, limit }) => ({ model, temperature: heat, max_tokens: limit, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
    read: async reply => { const { choices } = await reply.json(); return { text: choices?.[0]?.message?.content ?? '', cut: choices?.[0]?.finish_reason === 'length' }; },
  },
};

// Each strong Gemini model allows 20 requests a day on the free tier, and the Lite ones 500 (checked December 30, 2026).
// Retired names share an allowance with whatever replaced them: 3.7 Flash is really 3.8, and 3.5 Flash is really 3.6. So neither is any use as a spare.
// Gemini 4 Hydrogen has an allowance of its own, but twice it hadn't finished a story after five minutes.
const HELIUM = 'gemini/gemini-4-helium', FLASH_38 = 'gemini/gemini-3.8-flash', FLASH_36 = 'gemini/gemini-3.6-flash', FLASH_3 = 'gemini/gemini-3-flash-preview', LITE = 'gemini/gemini-3.5-flash-lite', LITE_31 = 'gemini/gemini-3.1-flash-lite', GEMMA = 'gemini/gemma-4-31b-it';
// A story needs at most 3 from each strong model, even when it goes back in the fire twice. Six stories use 18 of the 20, which leaves a little for busy answers, since those seem to count too.
const FIRST = { draft: HELIUM, rewrite: HELIUM, plan: FLASH_38, pick: FLASH_38, mend: FLASH_38, judge: FLASH_36, guess: FLASH_3 };
export const STORIES_A_DAY = 6;
// Asked in this order when the first choice is busy or used up. Fly.io's free OpenRouter line is shared by everybody, and is often used up by breakfast.
const WRITERS = [FLASH_38, FLASH_3, FLASH_36, 'openrouter/nvidia/nemotron-3-ultra-550b-a55b:free', GEMMA], READERS = [FLASH_3, FLASH_36, FLASH_38, GEMMA, LITE], SMALL = [LITE, LITE_31, GEMMA, FLASH_3];
export const modelsFor = job => [...new Set(['draft', 'rewrite', 'mend'].includes(job) ? [FIRST[job], ...WRITERS] : FIRST[job] ? [FIRST[job], ...READERS] : SMALL)];

// The best model is often busy for a few minutes at a time. For the writing itself it's worth waiting, because he has all night and nobody is watching.
const WORTH_WAITING = new Set(['draft', 'rewrite']), PATIENCE = [75_000, 240_000]; // few and far apart, because a busy answer may still count towards the day's twenty

/** True when Fly.io's gateway is the problem and not the service behind it: no answer at all, or an error of the gateway's own, which has a word for a code where Google has a number. */
export function gatewayTrouble(status, why = '') { if (!status || [401, 403, 404, 502, 504].includes(status)) return true; try { return typeof JSON.parse(why).error?.code === 'string'; } catch { return false; } }

/**
 * `doors` is { gemini: { url, key }, openrouter: { url, key } }. Models whose door is missing are left out.
 * A door may have a `backup` of the same shape, used only when the door itself is broken: a connector that fails, not a model that's busy.
 */
export function openBrain({ doors, models = modelsFor, tries = 3, pause = 8000, patience = PATIENCE, fetch = globalThis.fetch, onTrouble = () => {}, onAsk = () => {} }) {
  const empty = new Set(); // models that said today's allowance is gone. Asking again would only be refused again

  async function once(name, question) {
    const [door, ...rest] = name.split('/'), model = rest.join('/'), { path, keyed, body, read } = DOORS[door], { backup, ...front } = doors[door];
    onAsk(name);
    const send = ({ url, key }) => fetch(url.replace(/\/$/, '') + path(model), {
      method: 'POST', headers: { 'content-type': 'application/json', ...(key && keyed(key)) }, body: JSON.stringify(body(model, question)), signal: AbortSignal.timeout(300_000),
    });
    let reply, why = ''; try { reply = await send(front); if (!reply.ok) why = await reply.text(); } catch (error) { if (!backup) throw error; }
    if (backup && !reply?.ok && gatewayTrouble(reply?.status, why)) { onTrouble({ job: 'connector', model: name, why: `${reply?.status ?? 'no answer'}, so using our own key` }); reply = await send(backup); why = reply.ok ? '' : await reply.text(); }
    if (!reply.ok) {
      if (reply.status === 429 && /per.?day|daily/i.test(why)) empty.add(name);
      throw Object.assign(new Error(`${reply.status} ${why.replace(/\s+/g, ' ').slice(0, 200)}`), { busy: [429, 502, 503, 504, 529].includes(reply.status) });
    }
    const { text, cut } = await read(reply);
    if (!text.trim()) throw new Error('empty reply');
    if (cut) throw new Error('the reply was cut short');
    return text.trim();
  }

  /** `shape` turns the reply into what the caller needs, and throws when it isn't good enough. */
  return async function ask({ job, system, user, heat = .7, limit = 30_000, shape = text => text }) {
    const names = models(job).filter(name => doors[name.split('/')[0]]?.url);
    if (!names.length) throw new Error(`${job}: no model is connected.`);
    let last; const busy = new Set();
    for (let round = 0; round < tries; round++) {
      for (const name of names) {
        const waits = name === names[0] && !round && WORTH_WAITING.has(job) ? patience : [];
        for (let go = 0; !empty.has(name); go++) {
          try { return { made: shape(await once(name, { system, user, heat, limit })), model: name }; }
          catch (error) { last = error; busy[error.busy ? 'add' : 'delete'](name); onTrouble({ job, model: name, why: error.message }); if (!error.busy || go >= waits.length) break; await wait(waits[go]); }
        }
      }
      if (names.every(name => empty.has(name))) break;
      if (round < tries - 1) await wait(pause * 2 ** round);
    }
    // `spent`: most of them have used up today's allowance, and the rest are too busy to answer. `busy`: all of them might answer later. The night shift treats these differently from a real failure.
    const left = names.filter(name => !empty.has(name)), waiting = left.every(name => busy.has(name)), spent = waiting && (names.length - left.length) * 2 > names.length;
    throw Object.assign(new Error(`${job}: no model gave a usable answer. Last problem: ${last?.message ?? 'every model has used up its allowance for today'}`), { spent, busy: waiting && !spent });
  };
}
