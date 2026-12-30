// The origin story: a small cinema that opens over the page. The film, and the player (Video.js), are only fetched when somebody asks for them.
const make = (tag, more = {}, ...inside) => { const { data, attr, ...rest } = more, el = Object.assign(document.createElement(tag), rest); if (data) Object.assign(el.dataset, data); if (attr) for (const [k, v] of Object.entries(attr)) el.setAttribute(k, v); el.append(...inside); return el; };
const icon = (path, name) => { const s = make('span', { className: name }); s.innerHTML = `<svg viewBox="0 0 16 16" width="24" height="24" aria-hidden="true" fill="currentColor" shape-rendering="crispEdges"><path d="${path}"/></svg>`; return s; };
const PLAY = 'M4 2h2v1h2v1h2v1h2v1h1v4h-1v1h-2v1H8v1H6v1H4z', PAUSE = 'M3 2h4v12H3zM9 2h4v12H9z', SPEAKER = 'M2 6h3V5h1V4h1V3h2v10H7v-1H6v-1H5v-1H2z', WAVES = 'M11 5h1v1h1v4h-1v1h-1zM13 3h1v1h1v8h-1v1h-1z', CROSS = 'M11 6h1v1h1V6h1v1h-1v2h1v1h-1V9h-1v1h-1V9h1V7h-1z', WIDER = 'M2 2h5v2H4v3H2zM9 2h5v5h-2V4H9zM2 9h2v3h3v2H2zM12 9h2v5H9v-2h3z', SMALLER = 'M5 2h2v5H2V5h3zM9 2h2v3h3v2H9zM2 9h5v5H5v-3H2zM9 9h5v2h-3v3H9z';
const LIVE = 'https://ramblesmith-car3r.sprites.app';
const fetchPlayer = () => import('../vendor/player.js'); let room = null, seen = 0;

function build(then) {
  const film = make('video', { playsInline: true, preload: 'auto', poster: 'film/origin.webp' }, make('source', { src: 'film/origin.mp4', type: 'video/mp4' }), make('track', { kind: 'captions', src: 'film/origin.vtt', srclang: 'en', label: 'English' }));
  const button = (tag, name, cursor, ...inside) => make(tag, { className: name, data: { cursor } }, ...inside);
  const knobs = make('media-controls', {}, make('media-controls-content', { className: 'knobs' },
    button('media-play-button', 'knob play', 'Play or pause|Space does it too', icon(PLAY, 'when-paused'), icon(PAUSE, 'when-playing')),
    make('media-time-slider', { className: 'reel' }, make('media-slider-track', {}, make('media-slider-buffer'), make('media-slider-fill')), make('media-slider-thumb')), make('media-time', { attr: { type: 'current' } }),
    button('media-captions-button', 'knob cc', 'Captions|If you’d rather read it', make('span', { textContent: 'CC' })), button('media-mute-button', 'knob', 'Sound|On or off', icon(SPEAKER + WAVES, 'when-loud'), icon(SPEAKER + CROSS, 'when-quiet')), button('media-fullscreen-button', 'knob', 'Fill the screen|And back again', icon(WIDER, 'when-small'), icon(SMALLER, 'when-big'))));
  const keys = [['Space', 'togglePaused'], ['k', 'togglePaused'], ['m', 'toggleMuted'], ['f', 'toggleFullscreen'], ['c', 'toggleSubtitles'], ['ArrowLeft', 'seekStep', '-5'], ['ArrowRight', 'seekStep', '5']].map(([keys, action, value]) => make('media-hotkey', { attr: { keys, action, target: 'document', ...(value && { value }) } }));
  const taps = [['tap', 'togglePaused', 'mouse'], ['tap', 'toggleControls', 'touch'], ['doubletap', 'seekStep', 'touch', 'left', '-10'], ['doubletap', 'seekStep', 'touch', 'right', '10']].map(([type, action, pointer, region, value]) => make('media-gesture', { attr: { type, action, pointer, ...(region && { region, value }) } }));
  const start = button('media-play-button', 'curtain', 'Play it|About a minute and a half', make('i'), make('span', { textContent: 'Play his story' })), again = make('button', { type: 'button', className: 'quiet', textContent: 'Watch it again' }), ramble = make('button', { type: 'button', className: 'main', textContent: 'Give him a ramble' });
  const end = make('div', { className: 'credits', hidden: true }, make('p', { textContent: 'And that’s how he ended up here.' }), make('div', { className: 'row' }, ramble, again)), close = make('button', { type: 'button', className: 'cross', ariaLabel: 'Close', data: { cursor: 'Close|Back to the forge' }, innerHTML: '<svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"/></svg>' });
  room = make('dialog', { className: 'cinema', ariaLabel: 'How he ended up here', tabIndex: -1 }, make('video-player', {}, make('media-container', { className: 'screening' }, film, make('media-buffering-indicator', { className: 'waiting' }, make('span', { textContent: 'Finding the tape…' })), start, end, knobs, ...keys, ...taps, make('media-status-announcer'))), close);
  // The film isn't part of the code on GitHub, so a copy of the site may not have it.
  film.querySelector('source').addEventListener('error', () => { const link = make('a', { className: 'main', href: `${LIVE}/#origin`, textContent: 'Watch it on the live site' }); room.classList.add('no-film'); room.querySelector('.screening').append(make('div', { className: 'credits' }, make('p', { textContent: 'The tape isn’t in this copy.' }), link)); link.focus({ preventScroll: true }); });
  film.addEventListener('ended', () => { end.hidden = false; ramble.focus({ preventScroll: true }); }); film.addEventListener('play', () => { end.hidden = true; }); again.addEventListener('click', () => { film.currentTime = 0; film.play(); });
  film.querySelector('track').addEventListener('load', e => { for (const cue of e.target.track.cues) cue.line = -3; }); // clear of the buttons
  room.addEventListener('pointerup', e => { if (e.target.closest('.knobs')) setTimeout(() => room?.focus({ preventScroll: true })); }); // so Space still means pause after a click
  room.addEventListener('keydown', e => { if (e.key === ' ' && e.target.closest('.reel')) { e.preventDefault(); if (film.paused) film.play(); else film.pause(); } });
  close.addEventListener('click', () => room.close()); ramble.addEventListener('click', () => { room.close(); then.ramble(); });
  // Gone when it's closed, so none of its keys are left listening. It picks up where they stopped.
  const me = room; me.addEventListener('close', () => { seen = film.ended ? 0 : film.currentTime; film.pause(); film.removeAttribute('src'); film.replaceChildren(); film.load(); me.remove(); room = null; document.documentElement.classList.remove('at-the-cinema'); then.closed(); });
  return film;
}
/** Opens it and starts the film. Has to be called straight from a click, or browsers won't allow the sound. */
export function openOrigin(then) {
  if (room) return; const film = build(then); document.body.append(room); document.documentElement.classList.add('at-the-cinema'); room.showModal(); room.focus({ preventScroll: true }); if (seen > 1) film.addEventListener('loadedmetadata', () => { film.currentTime = seen; }, { once: true });
  film.play().catch(() => {}); fetchPlayer().catch(() => { film.controls = true; }); // the browser's own buttons are better than none
}
/** Pointing at the button is a good moment to start fetching the player. */
export const warmUp = el => el.addEventListener('pointerenter', () => { fetchPlayer().catch(() => {}); }, { once: true });
