// Turns a recording into words with Deepgram, and keeps note of the ones it wasn't sure about.
// On a Sprite, DEEPGRAM_URL is the Fly.io connector, which adds the key itself. On a laptop, DEEPGRAM_KEY is needed. With both, the key is only used when the connector fails.
const SURE = .8, UMM = /^(u+h+m*|u+m+|mm+-?h?m*|uh-?huh)$/i;

const DIRECT = 'https://api.deepgram.com';
export function ears({ url = DIRECT, key, backup, fetcher = fetch } = {}) {
  const ask = new URLSearchParams({ model: 'nova-3', language: 'en', smart_format: 'true', paragraphs: 'true', filler_words: 'true', mip_opt_out: 'true' }); // the last one: other people's stories aren't for training models
  return async function hear(sound, type) {
    const send = (to, own) => fetcher(`${to.replace(/\/$/, '')}/v1/listen?${ask}`, { method: 'POST', headers: { 'content-type': type, ...(own && { authorization: `Token ${own}` }) }, body: sound, signal: AbortSignal.timeout(90_000) });
    let reply; try { reply = await send(url, key); } catch (e) { if (!backup) throw e; }
    if (backup && !reply?.ok && reply?.status !== 400) { console.warn(`The Deepgram connector failed (${reply?.status ?? 'no answer'}), so using our own key.`); reply = await send(DIRECT, backup); }
    if (!reply.ok) throw new Error(`Deepgram said ${reply.status}: ${(await reply.text()).slice(0, 200)}`);
    const { metadata, results } = await reply.json(); return { seconds: metadata?.duration ?? 0, parts: parts(results?.channels?.[0]?.alternatives?.[0]) };
  };
}

/** The words as the page wants them: runs of text, with each doubtful word on its own as { sure: false }. */
export function parts(best) {
  const words = best?.words ?? [], ends = new Set(); let count = 0; for (const p of best?.paragraphs?.paragraphs ?? []) ends.add(count += p.num_words);
  const out = [], add = (text, sure) => { const last = out.at(-1); if (sure && last?.sure) last.text += text; else out.push({ text, sure }); };
  words.forEach((w, i) => {
    if (i) add(ends.has(i) ? '\n\n' : ' ', true); const said = w.punctuated_word ?? w.word; if (w.confidence >= SURE || UMM.test(w.word)) return add(said, true);
    const [, before, middle, after] = said.match(/^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u); if (before) add(before, true); if (middle) add(middle, false); if (after) add(after, true);
  });
  return out;
}
