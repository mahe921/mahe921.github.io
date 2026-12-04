// Keep the first pointer position while the coin artwork loads.
const stage = document.querySelector('#skill-stage');
let setFinish;
let sweep = window.portfolioThemeSweep || null;
function syncCoinFinish() {
  const finish = document.documentElement.dataset.theme === 'dark' ? 'colourful' : 'silver';
  stage.dataset.coinVersion = finish;
  setFinish?.(finish, sweep);
}
syncCoinFinish();
window.addEventListener('portfolio:themechange', event => {
  sweep = event.detail?.sweep || null;
  syncCoinFinish();
});
window.addEventListener('portfolio:themesweepend', () => {
  sweep = null;
  syncCoinFinish();
});
let pendingPointer;
const capture = new AbortController();
const options = { passive: true, signal: capture.signal };
stage.addEventListener('pointermove', event => {
  if (event.pointerType === 'mouse') pendingPointer = event;
}, options);
stage.addEventListener('pointerleave', () => { pendingPointer = null; }, options);
try {
  const { startConveyor } = await import('./skill-coins.js?v=26');
  setFinish = await startConveyor(() => pendingPointer, () => sweep);
  syncCoinFinish();
} finally {
  capture.abort();
  pendingPointer = null;
}
