// Asks a model a question. On the Sprite each door's `url` is a connector's address, and there is no key.

const wait = ms => new Promise(done => setTimeout(done, ms));

/** Finds the JSON in a reply, even when the model wraps it in a code fence or adds a sentence. */
export function readJson(text) {
  const from = text.search(/[[{]/), to = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'));
  if (from < 0 || to <= from) throw new Error('no JSON in the reply');
  return JSON.parse(text.slice(from, to + 1));
}

// The two kinds of API we talk to. Each says how to ask, and how to read the answer.
const DOORS = {
  gemini: {
    path: model => `/v1beta/models/${model}:generateContent`,
    keyed: key => ({ 'x-goog-api-key': key }),
    body: (model, { system, user, heat, limit }) => ({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: { temperature: heat, maxOutputTokens: limit } }),
    read: ({ candidates }) => ({ text: (candidates?.[0]?.content?.parts ?? []).filter(part => !part.thought).map(part => part.text ?? '').join(''), cut: candidates?.[0]?.finishReason === 'MAX_TOKENS' }),
  },
  openrouter: {
    path: () => '/v1/chat/completions',
    keyed: key => ({ authorization: `Bearer ${key}` }),
    body: (model, { system, user, heat, limit }) => ({ model, temperature: heat, max_tokens: limit, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
    read: ({ choices }) => ({ text: choices?.[0]?.message?.content ?? '', cut: choices?.[0]?.finish_reason === 'length' }),
  },
};

// Each strong Gemini model allows 20 requests a day on the free tier, and Flash Lite allows 500 (checked December 30, 2026).
// A story needs at most 4 from each strong model, so the day has room for five stories even when every one goes back in the fire twice.
const HELIUM = 'gemini/gemini-4-helium', FLASH_38 = 'gemini/gemini-3.8-flash', FLASH_36 = 'gemini/gemini-3.6-flash', LITE = 'gemini/gemini-3.5-flash-lite';
const FIRST = { draft: HELIUM, rewrite: HELIUM, mend: HELIUM, plan: FLASH_38, guess: FLASH_38, pick: FLASH_36, judge: FLASH_36, listen: LITE, wrap: LITE, talk: LITE };
// Asked only when the first choice is busy or used up. These have a daily allowance of their own.
const SPARE = ['gemini/gemini-3.7-flash', 'gemini/gemini-3-flash-preview', 'openrouter/particle-ai/particle-1:free'];
export const STORIES_A_DAY = 5;
export const modelsFor = job => [FIRST[job] ?? LITE, ...SPARE];

/** `doors` is { gemini: { url, key }, openrouter: { url, key } }. Models whose door is missing are left out. */
export function openBrain({ doors, models = modelsFor, tries = 3, pause = 8000, fetch = globalThis.fetch, onTrouble = () => {}, onAsk = () => {} }) {
  const empty = new Set(); // models that said today's allowance is gone. Asking again would only be refused again

  async function once(name, question) {
    const [door, ...rest] = name.split('/'), model = rest.join('/'), { path, keyed, body, read } = DOORS[door], { url, key } = doors[door];
    onAsk(name);
    const reply = await fetch(url.replace(/\/$/, '') + path(model), {
      method: 'POST', headers: { 'content-type': 'application/json', ...(key && keyed(key)) }, body: JSON.stringify(body(model, question)), signal: AbortSignal.timeout(300_000),
    });
    if (!reply.ok) {
      const why = await reply.text();
      if (reply.status === 429 && /per.?day|daily/i.test(why)) empty.add(name);
      throw new Error(`${reply.status} ${why.replace(/\s+/g, ' ').slice(0, 200)}`);
    }
    const { text, cut } = read(await reply.json());
    if (!text.trim()) throw new Error('empty reply');
    if (cut) throw new Error('the reply was cut short');
    return text.trim();
  }

  /** `shape` turns the reply into what the caller needs, and throws when it isn't good enough. */
  return async function ask({ job, system, user, heat = .7, limit = 30_000, shape = text => text }) {
    const names = models(job).filter(name => doors[name.split('/')[0]]?.url);
    if (!names.length) throw new Error(`${job}: no model is connected.`);
    let last;
    for (let round = 0; round < tries; round++) {
      for (const name of names) {
        if (empty.has(name)) continue;
        try { return { made: shape(await once(name, { system, user, heat, limit })), model: name }; }
        catch (error) { last = error; onTrouble({ job, model: name, why: error.message }); }
      }
      if (names.every(name => empty.has(name))) break;
      if (round < tries - 1) await wait(pause * 2 ** round);
    }
    throw new Error(`${job}: no model gave a usable answer. Last problem: ${last?.message ?? 'every model has used up its allowance for today'}`);
  };
}
