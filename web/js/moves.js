// Everything the smith can do. The scene plays these, and moves.html shows them all.
// step(s, L) gives one moment, s seconds in. L says where things are: x (him), anvil, stool, base, t (the clock) and, in the scene, forge and bin.
// A moment is a pose, plus: heat (the metal on the anvil, null for none), resting (his hammer is put down), over (something to draw on top), dim (how far the fire sinks).
import { clamp, ease, mix } from './pixels.js';
import { BALL, BOOK, BOOK_PAINT, CREAM, drops, metal, MUG, MUG_PAINT, OPEN, OPEN_PAINT, PAGE, PAPER, SCROLL, SCROLL_PAINT, shout, snore, snot } from './props.js';
import { blend, idle, inspect, K, lay, listen, lob, read, reach, SEAT, slump, stare, startle, strike, think, walk, wipe } from './smith.js';

export const BEAT = 1.35;
const tongs = L => [L.anvil + 12, -21], down = L => ({ ...strike(L.x, 1, 0, 0, tongs(L)), tilt: 179 }), spot = L => [L.anvil + 13, -20], held = (art, sprite, paint, dx = 0, dy = 0) => ({ over: (place, at, { rows }) => { const [a, b] = art(place, at).map(Math.round); rows(a + dx, b + dy, sprite, paint, 7); } });

export const layDown = (s, L) => { const k = clamp(s / .55); return k < .7 ? { pose: blend(down(L), lay(L.x, spot(L)), ease(k / .7)), heat: .3 } : { pose: blend({ ...lay(L.x, spot(L)), tilt: undefined }, idle(L.x, L.t), ease((k - .7) / .3)), heat: .3, resting: true }; };
export const pickUp = (s, L) => { const k = clamp(s / .55); return k < .3 ? { pose: blend(idle(L.x, L.t), { ...lay(L.x, spot(L)), tilt: undefined }, ease(k / .3)), heat: .3, resting: true } : { pose: blend(lay(L.x, spot(L)), down(L), ease((k - .3) / .7)), heat: .4 }; };
/** A break that needs both hands: hammer down first, and back up after. */
const handsFree = (secs, middle) => (s, L) => s < .55 ? layDown(s, L) : s > secs - .55 ? pickUp(s - secs + .55, L) : { heat: .3, resting: true, ...middle(s - .55, L, secs - 1.1) };
/** In from one pose, out to another, so nothing jumps. */
const eased = (pose, from, s, secs, time = .3) => blend(blend(from, pose, ease(clamp(s / time))), from, ease(clamp((s - secs + time) / time)));
const seated = (x, t) => ({ ...SEAT, x, lean: 1.6, breath: Math.sin(t * 1.8) * .35, eye: 'half', gaze: -1, feet: [[-4, 0], [-9, 0]], near: { at: [-8, -15] }, far: { at: [-9, -14] } });

/** The sweat he shakes off at the end of each wipe. */
const flick = s => ({ put }, him) => { const age = (s / 1.9 % 1 - .56) * 1.9; if (age > 0 && age < .55) for (let i = 0; i < 6; i++) { const far = age * (26 + i * 6); put(him.near[0] - 2 - far, him.near[1] - 1 + (i - 2) * age * 9 + age * age * 60, i % 2 ? '#e6edff' : '#86a9ff'); } };
const SLEEP = 9.6, THROW = 1.15; // seconds
const MOVES_LIST = [
  { id: 'hammer', name: 'Hammers', when: 'His usual. Four strikes, then a break', group: 'Work', secs: BEAT, step(s, L) { const p = (s % BEAT) / BEAT; return { pose: strike(L.x, p < .5 ? 1 - ease(clamp(p / .42)) : p < .6 ? 0 : p < .68 ? ((p - .6) / .08) ** 2 : 1 - Math.sin(clamp((p - .68) / .14) * Math.PI) * .07, 0, 0, tongs(L)), heat: .6 }; } },

  { id: 'sleep', name: 'Falls asleep', when: 'A break. The fire sinks, and the Foreman notices', group: 'Breaks', secs: SLEEP, step(s, L) {
    if (s < 1) return { pose: blend(down(L), slump(L.x, 0, .15), ease(s)), heat: .4 };
    if (s < 2.6) { const k = (s - 1) / 1.6, catchHimself = k > .45 && k < .6 ? .35 : 0; return { pose: slump(L.x, 0, clamp(.15 + k * .95 - catchHimself)), heat: .3, dim: k * .7 }; }
    if (s < 7.7) { const z = s - 2.6, breath = Math.sin(z * 2.1), fade = clamp(z / .5); return { pose: slump(L.x, breath * 1.3, 1), heat: .1, dim: .7, asleep: true, over(art, him) { snore(art, L.t, him.crown[0] + 5, him.crown[1] - 3); snot(art, him.nose[0], him.nose[1] + 1, fade * (.5 + breath * .5)); } }; }
    const w = s - 7.7, k = clamp(w / 1.1); if (w < 1.1) return { pose: startle(L.x, k), heat: .1, dim: .7 * (1 - k), over(art, him) { shout(art, him.crown[0] + 1, him.crown[1] - 12); if (w < .16) for (let i = 0; i < 8; i++) art.put(him.nose[0] - 4 + Math.cos(i * .8) * (3 + w * 40), him.nose[1] + Math.sin(i * .8) * (3 + w * 40), '#bcd0ff'); } };
    return { pose: blend({ ...startle(L.x, 1), eye: 'open', gaze: w < 1.4 ? 1 : -1 }, { ...down(L), tilt: 179 }, ease(clamp((w - 1.35) / .5))), heat: .3 };
  } },
  { id: 'wipe', name: 'Wipes his forehead', when: 'A break', group: 'Breaks', secs: 4.8, step: handsFree(4.8, (s, L, all) => ({ pose: eased(wipe(L.x, s), idle(L.x, L.t), s, all, .4), over: flick(s) })) },
  { id: 'tea', name: 'Drinks his tea', when: 'A break. Two sips and a sigh', group: 'Breaks', secs: 6.2, step: handsFree(6.2, (s, L, all) => {
    const sip = clamp(Math.sin(clamp((s - .7) / 1.4) * Math.PI) * 1.6) + clamp(Math.sin(clamp((s - 2.7) / 1.3) * Math.PI) * 1.6), after = s > 4.1 && s < 4.8, pose = eased({ x: L.x, breath: Math.sin(L.t * 2) * .4 + (after ? 1.2 : 0), up: sip * .7, eye: sip > .5 || after ? 'shut' : 'half', gaze: -1, near: { at: [-9 - sip, -20 - sip * 12.5] }, far: { at: [-4, -17] } }, idle(L.x, L.t), s, all);
    if (s > .15 && s < all - .15) pose.carry = held((place, at) => at(pose.near.at[0] - 3, pose.near.at[1] - 3), MUG.map(r => [...r].reverse().join('')), MUG_PAINT, -3, -2);
    return { pose, over({ put }, him) { const [a, b] = him.near; if (s > .3 && s < all - .3) for (let i = 0; i < 9; i++) { const age = (L.t * .5 + i / 9) % 1; if (age < .8) put(a - 4 + Math.sin(age * 9 + i) * 2, b - 7 - age * 12, age < .4 ? '#bcd0ff' : '#4a78ea'); } if (after) for (let i = 0; i < 6; i++) put(him.mouth[0] - 3 - (s - 4.1) * 14 - i % 3, him.mouth[1] + (i - 3) * .8 * (s - 4.1) * 3, '#bcd0ff'); } };
  }) },
  { id: 'check', name: 'Checks the metal', when: 'A break. He’s never happy with it', group: 'Breaks', secs: 4.6, step(s, L) {
    const base = { ...down(L), near: { at: [6, -16.5] }, tilt: 88, lean: .4, dip: 0, armBehind: true, eye: 'open' }, up = ease(clamp((s - .4) / .5)) * (1 - ease(clamp((s - 3.6) / .5))), no = s > 2.4 && s < 3.4 ? Math.sin(s * 16) * .9 : 0, pose = eased({ ...base, lean: .4 + no * .5, far: { at: [mix(-13, -14, up), mix(-19, -33, up)] }, nod: .2 }, down(L), s, 4.6, .35), turn = Math.abs(Math.cos(clamp((s - 1.1) / 1.2) * Math.PI));
    return { pose, heat: up > .05 ? null : .6, over(art, him) { if (up > .05) metal(art, Math.round(him.far[0] - 4 - 5.5 * mix(.45, 1, turn)), Math.round(him.far[1] - 4), .7, Math.max(4, Math.round(11 * mix(.45, 1, turn)))); } };
  } },
  { id: 'bin', name: 'Throws out an idea', when: 'A break. He aims for the bin', group: 'Breaks', secs: 6, step: handsFree(6, (s, L) => {
    if (s < 2) { const pose = blend(idle(L.x, L.t), { ...inspect(L.x, L.t, 0), nod: .3 + (s > 1.2 ? Math.sin(s * 15) * .15 : 0), eye: s > 1.2 ? 'half' : 'open' }, ease(clamp(s / .35))); if (s > .2) pose.carry = held((place, at) => at(-15, -30), PAGE, PAPER, -3, -3); return { pose }; }
    if (s < 2.5) { const shake = Math.sin(s * 40) * .7; return { pose: { ...inspect(L.x, L.t, 0), eye: 'shut', near: { at: [-11 + shake, -25] }, far: { at: [-12.5 - shake, -25] }, carry: held((place, at) => at(-14, -27), BALL, PAPER, -3, -3) } }; }
    const k = clamp((s - 2.5) / THROW), pose = lob(L.x, k); if (k < .62) pose.carry = held((place, at) => at(pose.near.at[0] - 2, pose.near.at[1] - 2), BALL, PAPER, -3, -3); const air = s - 2.5 - THROW * .62; return { pose: blend(pose, idle(L.x, L.t), ease(clamp((s - 3.8) / .6))), ball: air >= 0 ? air / .85 : null };
  }) },
  { id: 'fist', name: 'Shakes his fist at the Foreman', when: 'A break', group: 'Breaks', secs: 3.6, step: (s, L) => ({ pose: eased({ ...stare(L.x, L.t, -1), up: .9, eye: 'open', lean: -.6, far: { at: [-15 + Math.sin(s * 17) * 1.8, -40 + Math.cos(s * 17) * 1.2] } }, down(L), s, 3.6, .35), heat: .4, over({ rows }, him) { if (s > .5 && s < 3.1 && Math.sin(s * 12) > -.3) rows(Math.round(him.crown[0] + 8), Math.round(him.crown[1] - 2), ['X..X.', '.X.X.', 'X...X', '.X.X.', '.X..X'], { X: '#ff4a3a' }, 0); } }) },

  { id: 'glare', name: 'Glares at you', when: 'When you click him', group: 'Breaks', secs: 1.9, step: (s, L) => ({ pose: eased(stare(L.x, L.t, L.look ?? 0), down(L), s, 1.9, .22), heat: .4 }) },

  { id: 'laydown', name: 'Puts his hammer down', when: 'You press Start rambling', group: 'While you ramble', secs: .55, step: layDown },
  { id: 'walk', name: 'Walks', when: 'To his stool and back', group: 'While you ramble', secs: 1.3, step: (s, L) => ({ pose: walk(L.x, -1, s * 36), heat: .2, resting: true }) },
  { id: 'sit', name: 'Sits down', when: 'He reaches the stool', group: 'While you ramble', secs: .5, stool: true, step(s, L) { const k = clamp(s / .5), pose = blend({ ...idle(L.x, L.t), eye: 'half' }, seated(L.x, L.t), ease(clamp(k / .7))); pose.dy = (pose.dy ?? 0) + (k > .7 ? Math.sin((k - .7) / .3 * Math.PI) * 1.4 : 0); return { pose, resting: true }; } },
  { id: 'listen', name: 'Listens', when: 'You’re talking. He nods along to your voice', group: 'While you ramble', secs: 6, stool: true, step: (s, L) => ({ pose: listen(L.x, L.t, L.voice ?? clamp(.5 + .6 * Math.sin(L.t * 2.1))), resting: true }) },
  { id: 'think', name: 'Works out what you said', when: 'Your words are being written down', group: 'While you ramble', secs: 6, stool: true, step: (s, L) => ({ pose: think(L.x, L.t), resting: true, loading: true }) },
  { id: 'read', name: 'Reads his own book', when: 'You’re checking the words', group: 'While you ramble', secs: 7, stool: true, step: (s, L) => ({ pose: read(L.x, L.t, s % 7 > 5.8), resting: true }) },
  { id: 'stand', name: 'Gets up', when: 'You’ve finished', group: 'While you ramble', secs: .45, stool: true, step(s, L) { const k = clamp(s / .45); return { pose: { ...blend(seated(L.x, L.t), idle(L.x, L.t), ease(k)), lean: mix(1.6, 0, k) + Math.sin(k * Math.PI) * 3 }, resting: true }; } },

  { id: 'blast', name: 'Blows up the forge', when: 'He throws a ramble in, and there’s no heat left', group: 'When the heat runs out', secs: 2.6, step(s, L) {
    const k = clamp((s - .12) / .5), back = ease(clamp((s - .9) / .5)), jump = { ...startle(L.x, k), tilt: undefined, soot: s > .3, eye: s < .3 ? 'open' : s % .9 < .16 ? 'shut' : 'open' }, dazed = { ...idle(L.x, L.t), lean: -.8, up: .3, soot: true, eye: s % .9 < .16 ? 'shut' : 'open', gaze: s > 1.7 ? 1 : -1 };
    return { pose: blend(blend(idle(L.x, L.t), jump, ease(clamp((s - .06) / .34))), dazed, back), resting: true, heat: null, over({ put }, him) { if (s > .5) for (let i = 0; i < 9; i++) { const age = (L.t * .5 + i / 9) % 1; if (age < .75) put(him.crown[0] - 3 + (i % 3) * 3 + Math.sin(age * 8 + i) * 2, him.crown[1] - 2 - age * 16, age < .3 ? '#86a9ff' : '#1c3e95'); } } };
  } },
  { id: 'cold', name: 'Tries to keep warm', when: 'The fire’s out. No heat, no hammering', group: 'When the heat runs out', secs: 8, stool: true, step(s, L) {
    const shiver = Math.sin(L.t * 34) * (Math.sin(L.t * 1.3) > .2 ? .35 : .1), blow = clamp(Math.sin(clamp((s % 8 - 4.6) / 2.6) * Math.PI) * 2.2), rub = Math.sin(L.t * 11) * 1.3 * (1 - blow);
    return { pose: { ...seated(L.x, L.t), lean: 2.6 + shiver, dip: .8, nod: .2 + blow * .2, eye: blow > .5 ? 'shut' : 'half', near: { at: [-10.5 + blow * 1.2, -21.5 + rub - blow * 6] }, far: { at: [-12 + blow * 1.2, -21.5 - rub - blow * 6] } }, resting: true, heat: null,
      over({ put }, him) { for (let i = 0; i < 12; i++) { const age = (L.t * .42 + i / 36) % 1; if (age < .5) put(him.mouth[0] - 3 - age * 26 - (i % 4), him.mouth[1] - age * 9 + Math.sin(i * 2.4) * (1 + age * 7), age < .16 ? '#e6edff' : age < .32 ? '#86a9ff' : '#2a5fe2'); } } };
  } },

  { id: 'reach', name: 'Reaches up', when: 'Your page is rolling up', group: 'When you send it', secs: 1.05, step: (s, L) => ({ pose: reach(L.x, L.t), resting: true, heat: .1 }) },
  { id: 'scroll', name: 'Reads your scroll', when: 'He’s caught it', group: 'When you send it', secs: 1.5, step(s, L) { const pose = inspect(L.x, L.t, s / 1.5); pose.carry = held((place, at) => at(-15, -28), SCROLL, SCROLL_PAINT, -6, -3); return { pose, heat: .05, resting: true }; } },
  { id: 'throw', name: 'Throws it in the forge', when: 'Right after', group: 'When you send it', secs: 1.7, step(s, L) { const k = clamp(s / THROW), pose = lob(L.x, k); if (k < .62) pose.carry = held((place, at) => at(pose.near.at[0] - 2, pose.near.at[1] - 2), SCROLL, SCROLL_PAINT, -6, -3); return { pose, heat: null, resting: true, thrown: k >= .62 ? (s - THROW * .62) / .62 : null }; } },
  { id: 'toss', name: 'Bins your page', when: 'You press the cross. He doesn’t judge', group: 'When you send it', secs: 2.9, step(s, L) {
    const dir = L.toss ?? 1, shake = s > .5 && s < 1 ? Math.sin(s * 40) * .7 : 0, k = clamp((s - 1.1) / THROW), ball = held((place, at) => at(-14, -27), BALL, CREAM, -3, -3);
    if (k === 0) return { pose: { ...inspect(L.x, L.t, 0), dir, eye: shake ? 'shut' : 'half', near: { at: [-11 + shake, -25] }, far: { at: [-12.5 - shake, -25] }, carry: ball }, heat: .05, resting: true };
    const pose = lob(L.x, k), air = s - 1.1 - THROW * .62; if (k < .62) pose.carry = held((place, at) => at(pose.near.at[0] - 2, pose.near.at[1] - 2), BALL, CREAM, -3, -3);
    return { pose: { ...blend(pose, idle(L.x, L.t), ease(clamp((s - 2.4) / .5))), dir }, heat: .05, resting: true, ball: air >= 0 ? air / .85 : null, paint: CREAM };
  } },
  { id: 'pickup', name: 'Picks his hammer up', when: 'Back to work', group: 'When you send it', secs: .55, step: pickUp },

  { id: 'cry', name: 'Reads it to his anvil', when: 'He’s finished, and the story suits it', group: 'After work, on the tape', secs: 6, step(s, L) {
    const sob = clamp((s - 2.4) / .6), shake = Math.sin(s * 24) * .5 * sob;
    return { pose: { ...idle(L.x, L.t), lean: 1.6 + sob * 2, dip: sob * 2 + shake, nod: .25 + sob * .75 + (1 - sob) * Math.max(0, Math.sin(s * 8)) * .16, eye: sob > .5 ? 'shut' : 'half', near: { at: [-12, -23.5] }, far: { at: [-14.5, -22.5] }, carry: held((place, at) => at(-17, -27), OPEN, OPEN_PAINT, -5, -4) }, resting: true, heat: .05,
      over({ put }, him) { if (sob) for (let i = 0; i < 5; i++) { const age = (s * 1.1 + i / 5) % 1; put(him.nose[0] + 3 + (i % 2) * 3 - age * 2, him.nose[1] - 1 + age * 15, '#e6edff'); put(him.nose[0] + 3 + (i % 2) * 3 - age * 2, him.nose[1] - 2 + age * 15, '#86a9ff'); } } };
  } },
  { id: 'speech', name: 'Practises his award speech', when: 'He’s finished, and the story suits it', group: 'After work, on the tape', secs: 6.4, step(s, L) {
    const bow = Math.sin(clamp((s - 4.7) / 1.4) * Math.PI), grand = Math.sin(s * 2.2);
    return { pose: { x: L.x, breath: Math.sin(s * 3) * .4, lean: -.4 + bow * 6, dip: bow * 3, nod: bow, up: (1 - bow) * (.25 + .25 * grand), eye: bow > .4 || Math.sin(s * 1.3) > .7 ? 'shut' : 'open', gaze: 0, sway: grand * .6, near: { at: [-11, -19] }, far: { at: [-13.5 - grand * .8, -34.5 - grand * 3.5 + bow * 12] }, tilt: 266, grip: 13 }, heat: .05 };
  } },
  { id: 'nap', name: 'Naps with your book on his face', when: 'He’s finished, and the story suits it', group: 'After work, on the tape', secs: 6, stool: true, step(s, L) {
    const breath = Math.sin(L.t * 1.9); return { pose: { ...SEAT, x: L.x, lean: -2.6, up: 1, breath: breath * .8, eye: 'shut', feet: [[-8, 0], [-13, 0]], near: { at: [-5, -19] }, far: { at: [-6, -18] } }, resting: true, heat: .05, over(art, him) { art.rows(Math.round(him.nose[0] - 3), Math.round(him.nose[1] - 6 - breath * .7), OPEN, OPEN_PAINT, 7); snore(art, L.t, him.crown[0] + 6, him.crown[1] - 3); } };
  } },
  { id: 'sweat', name: 'Fakes the sweat', when: 'Just before morning', group: 'After work, on the tape', secs: 7.5, bucket: true, step(s, L) {
    const bent = { ...idle(L.x, L.t), lean: 6, dip: 4, nod: .8, eye: 'half', near: { at: [-9, -16.5] }, far: { at: [.5, -14] } }, up = { ...idle(L.x, L.t), up: .5, eye: 'shut', near: { at: [-10, -35] }, far: { at: [-13, -36] } };
    if (s < 1.6) return { pose: { ...idle(L.x, L.t), gaze: Math.sin(s * 4) > 0 ? 1 : -1 }, resting: true }; // is anybody looking?
    if (s < 2.5) return { pose: blend(idle(L.x, L.t), bent, ease(clamp((s - 1.6) / .5))), resting: true, over(art, him) { if (s > 2.1) drops(art, s, him.near[0], him.near[1], 5, '#5b8aff'); } };
    if (s < 3.8) return { pose: blend(bent, up, ease(clamp((s - 2.5) / .4))), resting: true, over(art, him) { if (s > 2.85) { drops(art, s * 1.4, him.nose[0] - 1, him.nose[1] - 2, 9, '#5b8aff'); drops(art, s * 1.4 + .3, him.nose[0] + 3, him.nose[1] - 4, 7, '#e6edff'); } } };
    const w = s - 3.8; return { pose: eased(wipe(L.x, w, 1), w < 2 ? up : idle(L.x, L.t), w, 3.7, .4), resting: true, over(art, him) { flick(w)(art, him); drops(art, L.t * .8, him.crown[0] - 2, him.crown[1] + 6, 7); } };
  } },
  { id: 'morning', name: 'Hands you your book', when: 'Morning. Sooty, wrecked and quietly proud', group: 'In the morning', secs: 5, step(s, L) {
    const p = L.poke ?? 0, blink = s % 5 > 4.6; // poke, 0 to 1: he wakes up, looks at you and pushes the book closer
    return { pose: { x: L.x, lean: 2.2, dip: 1.4 - p * 1.2, breath: Math.sin(L.t * 2.6) * 1, nod: .45 - p * .45, ear: p * 1.3, soot: true, eye: p > .3 ? 'open' : blink ? 'shut' : 'half', gaze: p > .3 ? L.look ?? 0 : s % 5 > 2.6 ? 1 : -1, feet: [[6, 0], [-4, 0]], near: { at: [-12.5 - p * 1.8, -24 - p * 1.5] }, far: { at: [-15 - p * 1.8, -23 - p * 1.5] }, carry: held((place, at) => at(-19 - p * 1.8, -28 - p * 1.5), BOOK, BOOK_PAINT, -6, -5) }, resting: true, heat: .05, over(art, him) { drops(art, L.t * .6, him.crown[0], him.crown[1] + 5, 7); } };
  } },
];
export const MOVES = MOVES_LIST, move = Object.fromEntries(MOVES_LIST.map(m => [m.id, m]));
/** What he may do between strikes. */
export const BREAKS = ['sleep', 'wipe', 'tea', 'check', 'bin', 'fist'];
