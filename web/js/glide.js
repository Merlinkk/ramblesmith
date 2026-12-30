// Smooth scrolling, with the same feel as the Skill Vault page: each turn of the wheel eases out over 1.2 seconds. Touch keeps its normal scrolling.
import Lenis from '../vendor/lenis.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)'); let lenis = null, away = false;
function update() {
  lenis?.destroy(); lenis = calm.matches ? null : new Lenis({
    autoRaf: true, lerp: 0, /* must be 0 for duration and easing to apply */ duration: 1.2, easing: t => Math.min(1, 1.001 - 2 ** (-10 * t)),
    virtualScroll: ({ deltaX, deltaY }) => Math.abs(deltaX) <= Math.abs(deltaY), prevent: node => node.matches?.('.script, dialog') ?? false, // things with a scroll of their own
  });
}
update(); calm.addEventListener('change', update);

export const glide = {
  /** True while the page is carrying somebody past things, rather than them reading. */
  get away() { return away; },
  /** Carries the page to something, and resolves when it gets there. */
  to(target, { offset = 0, duration = 1.8 } = {}) {
    if (!lenis) { target.scrollIntoView({ block: 'start', behavior: 'instant' }); return Promise.resolve(); }
    away = true; return new Promise(done => lenis.scrollTo(target, { offset, duration, lock: true, easing: t => t < .5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2, onComplete: () => { setTimeout(() => { away = false; }, 80); done(); } }));
  },
};
