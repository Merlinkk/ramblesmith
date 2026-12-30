// The top of every page: his face beside his name, and a paper ticket hanging out of the roof.
import { face, SIDE } from './logo.js';

const clock = () => performance.now() / 1000;

/** Puts his face in the page's .brand link. He blinks, keeps an eye on the cursor, and gives you a look when you point at him. */
export function logo() {
  const link = document.querySelector('.brand'), canvas = Object.assign(document.createElement('canvas'), { width: SIDE, height: SIDE }), g = canvas.getContext('2d'); canvas.setAttribute('aria-hidden', 'true'); link.prepend(canvas);
  let over = false, at = null, next = 0, shown = '', again = 0, right = null; link.addEventListener('pointerenter', () => { over = true; next = 0; }); link.addEventListener('pointerleave', () => { over = false; next = 0; }); addEventListener('pointermove', e => { if (e.pointerType !== 'touch') { at = e.clientX; right ??= canvas.getBoundingClientRect().right; } }, { passive: true }); addEventListener('resize', () => { right = null; });
  return { draw(t = clock()) {
    if (t < next) return; next = t + .09; const down = Math.min(1, scrollY / 50), blink = t % 4.7 < .16, far = at === null || right === null ? 0 : at - right, look = { nod: Math.round(down * 17) / 10, eye: blink ? 'shut' : over || down > .7 ? 'half' : 'open', gaze: over ? 1 : far < 60 ? 0 : -1, ear: over ? 1.2 : 0 }, now = JSON.stringify(look);
    if (now === shown && t < again) return; shown = now; again = t + 2; g.putImageData(new ImageData(face(look), SIDE, SIDE), 0, 0); // only when his expression changes, and now and then in case the browser dropped it
  } };
}

/** Writes the ticket. With an address it's a link, and pulls out a little when somebody points at it. */
export function ticket(small, big, href, cursor) {
  const el = document.querySelector('#note'), made = document.createElement(href ? 'a' : 'span'); made.id = 'note'; made.className = 'stub'; if (href) made.href = href; if (cursor) made.dataset.cursor = cursor; made.append(Object.assign(document.createElement('small'), { textContent: small }), Object.assign(document.createElement('b'), { textContent: big })); el.replaceWith(made);
}
