import { onWorkPage } from './work-lifecycle.js';

// Track actual document scrolling without changing wheel, touch or keyboard behavior.
onWorkPage(signal => {
  const progressFill = document.querySelector('.scroll-progress > span');
  if (!progressFill) return;
  let frame = 0;
  const paintProgress = () => {
    frame = 0;
    const root = document.documentElement;
    const distance = root.scrollHeight - root.clientHeight;
    const progress = distance > 0 ? Math.max(0, Math.min(1, window.scrollY / distance)) : 0;
    progressFill.style.transform = `scaleX(${progress})`;
  };
  const requestProgress = () => {
    if (!frame && !signal.aborted) frame = requestAnimationFrame(paintProgress);
  };
  addEventListener('scroll', requestProgress, {passive:true, signal});
  addEventListener('resize', requestProgress, {signal});
  addEventListener('pageshow', requestProgress, {signal});
  const observer = new ResizeObserver(requestProgress);
  observer.observe(document.body);
  signal.addEventListener('abort', () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
  }, {once:true});
  paintProgress();
});

// Native disclosure remains usable without JavaScript; enhance dismissal and labels.
onWorkPage(signal => {
  const menu = document.querySelector('.site-menu');
  if (!menu) return;
  const toggle = menu.querySelector('summary');
  const close = (restoreFocus = false) => {
    menu.open = false;
    if (restoreFocus) toggle.focus({preventScroll:true});
  };
  menu.addEventListener('toggle', () => {
    toggle.setAttribute('aria-label', menu.open ? 'Close navigation' : 'Open navigation');
  }, {signal});
  document.addEventListener('click', event => {
    if (menu.open && !menu.contains(event.target)) close();
  }, {signal});
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.open) {
      event.preventDefault();
      close(true);
    }
  }, {signal});
  menu.addEventListener('focusout', event => {
    if (event.relatedTarget && !menu.contains(event.relatedTarget)) close();
  }, {signal});
  menu.querySelectorAll('a').forEach(link => link.addEventListener('click', () => close(), {signal}));
});
