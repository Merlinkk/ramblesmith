// The forge, on any page: the smith, the Foreman, what they say, and what happens when somebody points or clicks.
import { foreman } from './foreman.js';
import { clamp } from './pixels.js';
import { pointer } from './pointer.js';
import { forgeStage } from './stage.js';

const $ = selector => document.querySelector(selector);
export const clock = () => performance.now() / 1000, pick = list => list[Math.floor(Math.random() * list.length)], calm = matchMedia('(prefers-reduced-motion: reduce)');
export const pageOf = el => { const r = el.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; };

/**
 * fitted(stage, unit, fresh) runs whenever the scene is sized; fresh is true when it's a new one. strike(t) runs on every hammer blow.
 * clicked(thing) may take a click on something in the scene by returning true. under(y) says whether a bubble whose top is at y should go below the Foreman instead.
 */
export function yard({ fitted = () => {}, strike = () => {}, clicked = () => false, under = () => false }) {
  const box = $('.stage'), canvas = $('.stage canvas'), bubbles = { smith: { el: $('.say.smith'), off: 0 }, eye: { el: $('.say.eye'), off: 0 } }; let stage, g, unit = 3, mouse = null, slept = false, checked = 0, last = 0, flown = 0, visiting = false, picture = null, area = null, inside = { at: 0, till: 0, yes: false };
  // Asking the browser where the scene is makes it stop and work out the layout, so it's asked once a picture.
  const where = () => area ??= canvas.getBoundingClientRect(); addEventListener('scroll', () => { area = null; }, { passive: true });
  const place = ([x, y]) => { const r = where(); return { x: r.left + scrollX + x * unit, y: r.top + scrollY + y * unit }; }, inScene = (x, y) => { const r = where(); return [(x - r.left) / unit, (y - r.top) / unit]; };
  function say(who, text, seconds = 2.8) { const b = bubbles[who]; b.el.textContent = text; b.off = clock() + seconds; b.el.classList.add('on'); }
  let told = ''; const another = list => (told = pick(list.filter(l => l !== told))); // never the same answer twice running
  function hush(who) { bubbles[who].off = 0; }

  function moved(name) {
    if (name === 'fist') { eyes.alert(3.2); say('smith', pick(['Go and watch somebody else.', 'I can feel you staring.', 'I’m on a break!']), 2.2); }
    if (name === 'bin') setTimeout(() => say('smith', pick(['Nope.', 'Been done.', 'Who wrote this? …Me.']), 1.5), 1900);
  }
  function fit() {
    const narrow = innerWidth <= 760, fresh = stage?.narrow !== narrow; unit = narrow ? 2 : 3;
    if (fresh) { stage = forgeStage(narrow); stage.narrow = narrow; canvas.width = stage.W; canvas.height = stage.H; g = canvas.getContext('2d'); picture = null; stage.events.hit = () => strike(clock()); stage.events.move = moved; }
    canvas.style.width = `${stage.W * unit}px`; canvas.style.height = `${stage.H * unit}px`; area = null; fitted(stage, unit, fresh); area = null;
  }
  function moveBubbles(t) {
    const crown = place(stage.crown), eye = eyes.place;
    for (const [b, x, y] of [[bubbles.smith, crown.x + (stage.narrow && stage.move === 'fist' ? 40 : 0), crown.y - 14], [bubbles.eye, eye.x, eye.y - unit * 14]]) {
      if (t > b.off) b.el.classList.remove('on'); if (!b.el.classList.contains('on')) continue;
      // His bubble never covers the sign.
      const w = b.el.offsetWidth, h = b.el.offsetHeight, below = b === bubbles.eye && (y - h < 98 || y - h < scrollY + 6 || under(y - h)); b.el.style.transform = `translate(${Math.round(clamp(x - w / 2, 8, innerWidth - w - 8))}px,${Math.round(below ? eye.y + unit * 14 : y - h)}px)`;
    }
  }

  const eyes = foreman({ ball: $('.foreman'), trail: $('.trail'), unit: () => unit, watch: () => { const c = place(stage.crown), left = { sleep: 30, fist: 50 }[stage.move]; /* clear of the Zs, and of what he's shouting */ return { x: c.x + (left ? -left * unit : 74), y: Math.max(40, c.y - (left ? 17 * unit : 46)), eye: { x: c.x, y: c.y + 26 } }; },
    places() { const r = pageOf(canvas), s = pageOf(box), at = (a, b) => ({ x: clamp(r.x + a * r.w, 60, innerWidth - 60), y: clamp(r.y + b * r.h, 64, s.y + s.h - 84) }), side = (innerWidth - 1000) / 4; return [...(innerWidth > 760 ? [at(.34, .24), at(.5, .3), at(.64, .22), at(.76, .3), at(.94, .5), at(.06, .5), at(.9, .9), at(.12, .92), ...(side > 60 ? [{ x: side, y: 170 }, { x: innerWidth - side, y: 150 }, { x: innerWidth - side, y: 320 }, { x: side, y: 330 }] : [])] : [at(.34, .1), at(.6, .08), at(.84, .14), at(.9, .3), at(.88, .62)])]; } });
  // Out of the way: the bottom right, on the floor beyond his shelf.
  const corner = () => { const s = pageOf(box), wide = innerWidth > 760; return { x: innerWidth - (wide ? 78 : 40), y: Math.min(s.y + s.h - (wide ? 96 : 34), scrollY + innerHeight - (wide ? 74 : 40)) }; };
  const tip = pointer((target, e) => target === canvas && e ? stage.hit(...inScene(e.clientX, e.clientY))?.label : undefined);

  function draw(t) {
    if (mouse && (mouse.at !== inside.at || t > inside.till)) inside = { at: mouse.at, till: t + .15, yes: document.elementFromPoint(mouse.cx, mouse.cy) === canvas }; const over = mouse && inside.yes ? inScene(mouse.cx, mouse.cy) : null; stage.hover = over ? stage.hit(...over) : null;
    const drawn = stage.frame(t, over); if (picture?.data !== drawn) picture = new ImageData(drawn, stage.W, stage.H); g.putImageData(picture, 0, 0);
    if (stage.asleep && !slept) { slept = true; eyes.alert(6); setTimeout(() => stage.asleep && say('eye', 'Asleep. Noted.', 2.4), 1500); } if (!stage.asleep) slept = false;
    if (t > checked) { checked = t + .12; tip.refresh(); }
  }
  addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const t = clock(), x = e.clientX + scrollX, y = e.clientY + scrollY, dt = Math.max(.004, t - (mouse?.at ?? 0)); mouse = { x, y, cx: e.clientX, cy: e.clientY, at: t, speed: mouse ? Math.hypot(x - mouse.x, y - mouse.y) / dt * .3 + mouse.speed * .7 : 0 }; }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { mouse = null; });
  document.addEventListener('click', e => {
    if (e.target !== canvas) return; const thing = stage.hit(...inScene(e.clientX, e.clientY)); if (!thing || clicked(thing) || thing.id !== 'smith') return;
    const sleeping = stage.asleep; stage.act('poke'); if (sleeping) return say('smith', 'I was thinking.', 2);
    if (stage.mode === 'morning') { const line = another(['I’ve been up all night.', 'Take it. It’s heavy.', 'No refunds.', 'Read it first. Then complain.', 'My arm’s getting tired.']); say('smith', line, 2.4); if (line.includes('all night')) setTimeout(() => say('eye', 'He has not.', 2), 1300); return; }
    if (stage.mode === 'wait') return say('smith', another(['I’m reading.', 'In a minute.', 'This is a good bit.', 'What page was I on?']), 2.2); if (stage.move === 'glare') { say('smith', pick(['What.', 'I’m working.', 'Do you mind?', 'Poke the eye, not me.', 'This is why I went freelance.']), 1.7); setTimeout(() => say('eye', 'That is not helping.', 2), 900); }
  });

  return {
    place, say, hush, eyes, /** Sends the Foreman to his corner, or lets him go. */ park(on) { eyes.park(on ? corner : null); },
    /** Calls him over to something else on the page: where to hover, and what to look at (it's given the mouse). null sends him home. */
    visit(spot, look) {
      if (!spot) { if (!visiting) return; visiting = false; hush('eye'); eyes.park(null); eyes.jump({ x: innerWidth * .6, y: pageOf(canvas).y + 60 }); return; }
      if (visiting) return; visiting = true; const to = spot(); if (Math.abs(eyes.place.y - to.y) > innerHeight) eyes.jump({ x: innerWidth - 24, y: to.y - 130 }); eyes.park(spot, () => look(mouse));
    },
    /** Sizes the scene and keeps it moving. before and after run around every picture. */
    open(before = () => {}, after = () => {}) {
      fit(); addEventListener('resize', fit);
      (function loop(now) { requestAnimationFrame(loop); if (document.hidden || now - flown < (calm.matches ? 480 : 12)) return; area = null; const away = where().bottom < -60; if (away && !visiting) return;
        // The scene is drawn thirty times a second, which suits it. The Foreman flies at the screen's own speed, or he'd look jerky beside a smooth scroll.
        const t = clock(); flown = now; if (!away && now - last >= 31) { last = now; before(t); draw(t); after(t); } eyes.frame(t, mouse, calm.matches); moveBubbles(t); })(0);
    },
  };
}
