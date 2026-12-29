import * as say from './prompts.js';
import { readJson } from './brain.js';
import { faults, opening, prose, readPages, tagged, titled, wasSaid, words } from './checks.js';

const text = (value, name) => { if (typeof value !== 'string' || !value.trim()) throw new Error(`missing ${name}`); return value.trim(); };
const maybe = value => typeof value === 'string' ? value.trim() : '';
const many = value => Array.isArray(value) ? value : [];
const REWRITES = 2;

// Lower is better. Used only when no version passes, to hand over the best one.
const score = ({ counted, verdict: v }) => counted.length * 2 + (v.guessed ? 3 : 0) + (v.stakes ? 0 : 4) + (v.makes_sense ? 0 : 5) + v.cut.length + v.fixes.length * .5;

/** One night's work: a ramble in, a finished story out. `order` keeps the log and the steps. */
export async function workTheNight({ ramble, order, ask }) {
  const smith = (job, user, shape, more) => ask({ job, system: say.SMITH, user, shape, ...more });
  const foreman = (job, user, shape) => ask({ job, system: say.FOREMAN, user, shape, heat: .3 });
  // Each step asks one question, then marks the log. A restart never writes the same moment twice.
  const { step, mark } = order;

  await step('0-woke', async () => mark('smith', 'woke', { say: 'Starts work on the ramble.', words: words(ramble) }));

  const notes = await step('1-listen', async () => {
    const { made, model } = await smith('listen', say.listen(ramble), reply => {
      const got = readJson(reply);
      // An idea only counts if the words behind it are really in the ramble.
      const ideas = many(got.ideas).filter(idea => maybe(idea?.text) && wasSaid(idea.quote, ramble)).map((idea, i) => ({ id: i + 1, text: idea.text.trim(), quote: idea.quote.trim(), main: idea.main === true }));
      if (ideas.length < 2 || !ideas.some(idea => idea.main)) throw new Error('too few real ideas');
      return { ideas, mood: maybe(got.mood), open: many(got.open).filter(maybe), mutter: maybe(got.mutter) };
    }, { heat: .4 });
    mark('smith', 'listened', { say: `Pulls ${made.ideas.length} ideas out of the ramble.`, ideas: made.ideas, mutter: made.mutter, model });
    return made;
  });

  const plans = await step('2-plan', async () => {
    const { made, model } = await smith('plan', say.plan(notes), reply => {
      const got = many(readJson(reply).plans).slice(0, 3).map(p => ({
        name: text(p.name, 'name'), lead: text(p.lead, 'lead'), wants: text(p.wants, 'wants'), cost: text(p.cost, 'cost'), obvious: maybe(p.obvious), ending: text(p.ending, 'ending'), clues: many(p.clues).filter(maybe), uses: many(p.uses).map(Number),
      }));
      if (got.length < 3) throw new Error('fewer than three plans');
      return got;
    }, { heat: .9 });
    mark('smith', 'planned', { say: `Heats up three plans: ${made.map(p => p.name).join('; ')}.`, plans: made, model });
    return made;
  });

  const choice = await step('3-pick', async () => {
    const { made, model } = await foreman('pick', say.pick(notes.ideas, plans), reply => {
      const got = readJson(reply), keep = Number(got.keep), binned = many(got.binned).map(b => ({ plan: Number(b.plan), why: maybe(b.why) }));
      const others = [1, 2, 3].filter(n => n !== keep);
      if (others.length !== 2 || !others.every(n => binned.some(b => b.plan === n && b.why))) throw new Error('a binned plan has no reason');
      return { keep, why: text(got.why, 'why'), binned: others.map(n => binned.find(b => b.plan === n)) };
    });
    for (const b of made.binned) mark('foreman', 'binned', { say: `Bins "${plans[b.plan - 1].name}". ${b.why}`, plan: b.plan, model });
    mark('foreman', 'kept', { say: `Keeps "${plans[made.keep - 1].name}". ${made.why}`, plan: made.keep, model });
    return made;
  });
  const chosen = plans[choice.keep - 1];

  const versions = [];
  let pages = await step('4-draft-1', async () => {
    const { made, model } = await smith('draft', say.draft(notes, chosen, ramble), reply => readPages(reply, notes.ideas), { heat: .9 });
    mark('smith', 'drafted', { say: `Finishes draft 1, ${words(prose(made))} words.`, version: 1, words: words(prose(made)), model });
    return made;
  });

  for (let version = 1; ; version++) {
    const counted = faults(pages, notes.ideas);
    const cold = await step(`5-guess-${version}`, async () => {
      const { made, model } = await foreman('guess', say.guess(opening(pages)), reply => {
        const got = readJson(reply);
        return { guess: text(got.guess, 'guess'), sure: Math.min(100, Math.max(0, Math.round(Number(got.sure)) || 0)), bored: maybe(got.bored), care: maybe(got.care) };
      });
      mark('foreman', 'guessed', { say: `Reads the first part only, and guesses: ${made.guess}`, version, sure: made.sure, model });
      return made;
    });
    const { verdict, passed } = await step(`5-judge-${version}`, async () => {
      const { made: verdict, model } = await foreman('judge', say.judge(prose(pages), cold), reply => {
        const got = readJson(reply);
        for (const name of ['guessed', 'stakes', 'makes_sense']) if (typeof got[name] !== 'boolean') throw new Error(`missing ${name}`);
        return {
          guessed: got.guessed, stakes: got.stakes, makes_sense: got.makes_sense, verdict: text(got.verdict, 'verdict'), fixes: many(got.fixes).map(maybe).filter(Boolean).slice(0, 5),
          cut: [...new Set(many(got.cut).map(Number))].filter(n => Number.isInteger(n) && n >= 1 && n <= pages.length),
        };
      });
      const passed = !counted.length && !verdict.guessed && verdict.stakes && verdict.makes_sense && !verdict.cut.length;
      mark('foreman', passed ? 'passed' : 'rejected', { say: verdict.verdict, version, guessed: verdict.guessed, counted, fixes: verdict.fixes, model });
      return { verdict, passed };
    });
    versions.push({ version, pages, cold, verdict, counted, passed });
    if (passed || version > REWRITES) break;

    const v = verdict;
    const problems = [
      ...counted,
      ...(v.guessed ? [`He guessed the ending from the first part: ${cold.guess}`] : []),
      ...(v.stakes ? [] : ['Nobody wants anything badly enough, or it costs them nothing.']),
      ...(v.makes_sense ? [] : ['A reader gets lost, or something contradicts an earlier line.']),
      ...v.cut.map(n => `Scene ${n} could go and nothing would change. Make it matter or cut it.`),
      ...v.fixes,
      ...(cold.bored ? [`His attention drifted here: "${cold.bored}"`] : []),
    ];
    pages = await step(`4-draft-${version + 1}`, async () => {
      const { made, model } = await smith('rewrite', say.rewrite(notes, tagged(pages), problems), reply => readPages(reply, notes.ideas), { heat: .8 });
      mark('smith', 'rewrote', { say: `Puts it back in the fire. Draft ${version + 1}, ${words(prose(made))} words.`, version: version + 1, words: words(prose(made)), problems, model });
      return made;
    });
  }

  const best = versions.find(v => v.passed) ?? versions.toSorted((a, b) => score(a) - score(b))[0], small = best.verdict.fixes;
  // A story can pass and still have small faults. He mends those once, and keeps the approved version if the mending breaks something.
  const mended = best.passed && small.length ? await step('6-mend', async () => {
    const before = words(prose(best.pages));
    try {
      const { made, model } = await smith('mend', say.mend(tagged(best.pages), small), reply => {
        const after = readPages(reply, notes.ideas), broken = faults(after, notes.ideas);
        if (broken.length) throw new Error(broken[0]);
        if (after.length !== best.pages.length || Math.abs(words(prose(after)) / before - 1) > .15) throw new Error('it changed far more than it was asked to');
        return after;
      }, { heat: .5 });
      mark('smith', 'mended', { say: `Mends ${small.length} small thing${small.length > 1 ? 's' : ''} the Foreman pointed at.`, fixes: small, model });
      return made;
    } catch { return null; }
  }) : null;
  const final = mended ?? best.pages, story = prose(final);
  const cover = await step('7-cover', async () => {
    const { made, model } = await smith('wrap', say.wrap(story, notes), reply => { const got = readJson(reply); return { title: titled(text(got.title, 'title')), blurb: text(got.blurb, 'blurb'), question: text(got.question, 'question') }; });
    mark('smith', 'finished', { say: `Finishes "${made.title}" with draft ${best.version}${best.passed ? '' : ', which the Foreman never fully approved'}.`, version: best.version, passed: best.passed, model });
    return made;
  });

  const tape = await step('8-talk', async () => {
    const events = order.read();
    const { made } = await smith('talk', say.talk(story, events), reply => {
      const got = readJson(reply), real = new Set(events.map(e => e.n));
      const bubbles = many(got.bubbles).filter(b => real.has(b?.event) && ['smith', 'foreman'].includes(b.who) && maybe(b.line)).map(b => ({ event: b.event, who: b.who, line: b.line.trim(), spoils: b.spoils !== false })); // hidden unless it is said to be safe
      if (bubbles.length < 5) throw new Error('too few usable bubbles');
      if (!Object.hasOwn(say.ANTICS, got.antic)) throw new Error('unknown antic');
      return { bubbles: bubbles.sort((a, b) => a.event - b.event), antic: got.antic, report: text(got.report, 'report') };
    }, { heat: .9 });
    mark('smith', 'slept', { say: 'Nothing left to do. Asleep.' });
    return made;
  });

  const book = {
    ...cover, words: words(story), version: best.version, passed: best.passed, ideas: notes.ideas, scenes: final, mended: !!mended, mutter: notes.mutter, tape,
    drafts: versions.map(({ version, passed, cold, verdict, counted }) => ({ version, passed, guess: cold.guess, sure: cold.sure, counted, ...verdict })),
  };
  order.save('book.json', JSON.stringify(book, null, 2));
  order.save('book.md', `# ${book.title}\n\n*${book.blurb}*\n\n${story}\n`);
  return book;
}
