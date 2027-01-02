export function activity(event, seconds) {
  try { navigator.sendBeacon('/api/activity', JSON.stringify({ event, seconds })); } catch {}
}

let since = document.hidden ? null : performance.now(), reading = false, elapsed = 0, timer;
function schedule() {
  if (reading && since !== null) timer = setTimeout(() => {
    if (!document.hidden) { activity('read30'); reading = false; }
  }, Math.max(0, 30000 - elapsed - (performance.now() - since)));
}
export function bookOpened() {
  activity('opened');
  reading = true;
  if (since !== null) elapsed = since - performance.now();
  schedule();
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) { since = performance.now(); schedule(); return; }
  clearTimeout(timer);
  if (since === null) return;
  const ms = performance.now() - since;
  if (reading) elapsed += ms;
  since = null;
  if (ms >= 1000) activity('visible', Math.min(3600, Math.round(ms / 1000)));
});
