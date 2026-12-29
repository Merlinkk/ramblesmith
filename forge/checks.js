// Checks that plain code can do. No model is asked, so they can't be talked round.

const plain = text => text.toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const words = text => text.split(/\s+/).filter(Boolean).length;

/** Some models shout their titles. THE DAMSON POT becomes The Damson Pot. */
export const titled = title => /\p{Ll}/u.test(title) ? title : title.toLowerCase().split(' ').map((w, i) => i && /^(a|an|and|at|but|by|for|in|of|on|or|the|to)$/.test(w) ? w : w.replace(/\p{L}/u, c => c.toUpperCase())).join(' ');

/** True when these words really are in the ramble, in this order. */
export const wasSaid = (quote, ramble) => { const q = plain(quote ?? ''); return q.length > 0 && ` ${plain(ramble)} `.includes(` ${q} `); };

// Phrases that make a story sound machine-made. One is an accident, so only a pile of them fails a draft.
const STOCK = [
  /\ba testament to\b/i, /\bcouldn[’']t help but\b/i, /\blet out a breath (?:she|he|they|i) (?:didn[’']t|hadn[’']t)\b/i, /\bsent (?:a )?shivers? down\b/i,
  /\bhung (?:heavy )?in the air\b/i, /\bbarely above a whisper\b/i, /\b(?:a|the) tapestry of\b/i, /\bsomething (?:shifted|stirred|loosened|settled) (?:in|inside|between)\b/i,
  /\bfor the first time in (?:years|a long time|forever)\b/i, /\bthe silence (?:stretched|was deafening)\b/i, /\beyes (?:widened|sparkled|glistened)\b/i,
  /\bnot (?:just )?[^.,;!?]{2,40}, but\b/i, /\band (?:maybe|perhaps),? just (?:maybe|perhaps)\b/i, /\bheart (?:pounded|hammered|raced|skipped)\b/i, /\ba mix(?:ture)? of \w+ and \w+\b/i,
  /\bmaybe that was enough\b/i, /\band somehow,? that was enough\b/i, /\bthe weight of\b/i, /\bwhispered secrets\b/i,
];
export const stockPhrases = text => STOCK.flatMap(rule => text.match(new RegExp(rule, 'gi')) ?? []);

/**
 * Reads the Smith's page format: every paragraph starts with a tag saying where it came from, such as [2,5] or [new].
 * Scenes are split by a line holding only ***.
 */
export function readPages(text, ideas) {
  const known = new Set(ideas.map(idea => idea.id));
  const scenes = text.replace(/\r/g, '').split(/^\s*(?:\*\s*){3}$/m).map(scene => scene.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean).map(p => {
    const [, tag = '', rest = p] = p.match(/^\[([^\]]*)\]\s*([\s\S]*)$/) ?? [];
    return { text: rest.replace(/\s*\n\s*/g, ' ').trim(), from: [...new Set((tag.match(/\d+/g) ?? []).map(Number).filter(id => known.has(id)))] };
  }).filter(p => p.text)).filter(scene => scene.length);
  if (!scenes.length) throw new Error('the pages were empty');
  return scenes;
}
export const prose = scenes => scenes.map(scene => scene.map(p => p.text).join('\n\n')).join('\n\n***\n\n');

/** The same pages with their tags put back, for handing to the Smith again. */
export const tagged = scenes => scenes.map(scene => scene.map(p => `[${p.from.join(',') || 'new'}] ${p.text}`).join('\n\n')).join('\n\n***\n\n');

/** The part of the story the Foreman may see: whole paragraphs, until `share` of the words are used. */
export function opening(scenes, share = .55) {
  const limit = words(prose(scenes)) * share, seen = [];
  let count = 0;
  for (const scene of scenes) {
    const part = [];
    for (const p of scene) { if (count + words(p.text) > limit && count) return prose([...seen, ...(part.length ? [part] : [])]); part.push(p); count += words(p.text); }
    seen.push(part);
  }
  return prose(seen);
}

export const LENGTH = { low: 1500, aim: [1800, 2800], high: 4300 }; // models overshoot what they're asked for, so the limit is looser than the aim

/** Everything wrong with a draft that can be counted. */
export function faults(scenes, ideas) {
  const text = prose(scenes), count = words(text), stock = stockPhrases(text), used = new Set(scenes.flat().flatMap(p => p.from)), lost = ideas.filter(idea => idea.main && !used.has(idea.id));
  return [
    ...(count < LENGTH.low ? [`Too short: ${count} words. Aim for ${LENGTH.aim.join(' to ')}.`] : []),
    ...(count > LENGTH.high ? [`Too long: ${count} words. Aim for ${LENGTH.aim.join(' to ')}.`] : []),
    ...(stock.length > 2 ? [`Stock phrases to rewrite: ${[...new Set(stock)].map(s => `"${s}"`).join(', ')}.`] : []),
    ...lost.map(idea => `One of their main ideas went missing: ${idea.text}`),
  ];
}
