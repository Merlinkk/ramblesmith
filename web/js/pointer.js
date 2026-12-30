// A blue arrow with a small tag that says what a click will do. Over a book, the tag opens into a card. Mouse only: touch and pens keep what they have.
import { sheet } from './pixels.js';

const COVER = ['bbbbbbbbbbbbbbbb', 'bnnnnnnnnnnnnnnb', 'bnnnnnnnnnwwnnnb', 'bnwnnnnnnwwnnnnb', 'bnnnnnnnnwwnnnnb', 'bnnnnnwnnnwwnnnb', 'bnnnnnnnnnnnnnnb', 'bnnnnnnyynnnnnnb', 'bnnnnnnoonnnnnnb', 'bnnnnppppppnnnnb', 'bnnnnpypypynnnnb', 'bnooooooooooonnb', 'bnnroooooooornnb', 'bnnnrrrrrrrrnnnb', 'bllblllbbllllblb', 'blbllblllbllbllb', 'bllllllblllblllb', 'bbbbbbbbbbbbbbbb'];
const INKS = { b: '#ff8a2b', n: '#091330', w: '#e6edff', y: '#ffd27a', o: '#d4501c', r: '#7a2412', p: '#bcd0ff', l: '#1c3e95' };

/** inside(target, event) may name things that aren't elements, such as a book in the scene. */
export function pointer(inside) {
  if (!matchMedia('(hover:hover) and (pointer:fine)').matches || matchMedia('(forced-colors:active)').matches) return { refresh() {} };
  const root = document.documentElement, arrow = document.createElement('div'); arrow.id = 'pointer'; arrow.setAttribute('aria-hidden', 'true'); arrow.innerHTML = '<svg viewBox="0 0 16 16"><path d="M0 0 16 5.6 8.6 8.6 5.6 16Z"/></svg><div><i></i><p><b></b><small></small><span></span></p></div>'; document.body.append(arrow);
  const tag = arrow.querySelector('div'), title = arrow.querySelector('b'), detail = arrow.querySelector('small'), more = arrow.querySelector('span'), cover = document.createElement('canvas'), art = sheet(16, 18); art.rows(0, 0, COVER, INKS); cover.width = 16; cover.height = 18; cover.getContext('2d').putImageData(new ImageData(art.data, 16, 18), 0, 0); arrow.querySelector('i').style.backgroundImage = `url(${cover.toDataURL()})`;
  let x = 0, y = 0, shown = '', event = null;
  const hide = () => { arrow.classList.remove('on'); root.classList.remove('has-pointer'); };
  function label(target) {
    const named = target.closest('[data-cursor],a,button'); if (named) return named.dataset.cursor ?? named.getAttribute('aria-label') ?? named.textContent.trim();
    return inside(target, event) ?? 'you';
  }
  function show(target) {
    const home = document.querySelector('dialog[open]') ?? document.body; if (arrow.parentNode !== home) home.append(arrow); // an open dialog covers everything outside it, the arrow included
    const text = label(target); if (text !== shown) { shown = text; const [a, b = '', c = ''] = text.split('|'); title.textContent = a; detail.textContent = b; more.textContent = c; arrow.classList.toggle('card', !!c); }
    const { offsetWidth: wide, offsetHeight: tall } = tag; arrow.style.transform = `translate(${x}px,${y}px)`; arrow.classList.toggle('left', x + wide + 20 > innerWidth); arrow.classList.toggle('up', y + tall + 20 > innerHeight);
  }
  const move = e => { const target = e.target; event = e; if (e.pointerType !== 'mouse' || !target.closest || target.closest('[contenteditable=true],textarea,input')) return hide(); ({ clientX: x, clientY: y } = e); show(target); arrow.classList.add('on'); root.classList.add('has-pointer'); };
  document.addEventListener('pointermove', move, { passive: true }); document.addEventListener('pointerover', move, { passive: true });
  document.addEventListener('pointerdown', () => arrow.classList.add('down')); for (const type of ['pointerup', 'pointercancel']) document.addEventListener(type, () => arrow.classList.remove('down')); root.addEventListener('mouseleave', hide); addEventListener('blur', hide);
  return { /** Things move and change under a still mouse. */ refresh() { if (arrow.classList.contains('on')) { const target = document.elementFromPoint(x, y); if (target) show(target); } } };
}
