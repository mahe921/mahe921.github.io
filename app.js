import './cta-roll.js?v=2';
import './sound.js?v=12';
import { onWorkPage } from './work-lifecycle.js';

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const puzzleOrder = [2,5,1,7,4,0,6,3,5,2,7,1,4,6,0,3];

onWorkPage(signal => {
  // A staggered square reveal resolves to a clean surface before the work enters view.
  const puzzles = [...document.querySelectorAll('.puzzle')];
  if (puzzles.length) {
    for (const puzzle of puzzles) {
      const grid = puzzle.firstElementChild;
      while (grid.childElementCount < puzzleOrder.length) grid.append(document.createElement('i'));
    }
    let frame = 0;
    function paintScroll() {
      for (const puzzle of puzzles) {
        const r = puzzle.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight + 100) continue;
        const progress = reduceMotion.matches ? 1 : Math.max(0, Math.min(1, (innerHeight - r.top) / (innerHeight * .42)));
        [...puzzle.firstElementChild.children].forEach((pixel, i) => {
          const delay = puzzleOrder[i] * .045;
          const reveal = Math.max(0, Math.min(1, (progress - delay) / .68));
          pixel.style.transform = `translateY(${(1 - reveal) * 100}%)`;
        });
      }
    }
    addEventListener('scroll', () => {
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; paintScroll(); });
    }, {passive:true, signal});
    addEventListener('resize', paintScroll, {signal});
    reduceMotion.addEventListener('change', paintScroll, {signal});
    signal.addEventListener('abort', () => cancelAnimationFrame(frame), {once:true});
    paintScroll();
  }

  // Content remains visible by default. Only the artwork receives a gentle arrival.
  const arrivals = new Set();
  const artworkObserver = new IntersectionObserver(entries => {
    if (signal.aborted) return;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      artworkObserver.unobserve(entry.target);
      if (reduceMotion.matches) continue;
      const animation = entry.target.animate([{transform:'translateY(16px)',opacity:.82},{transform:'translateY(0)',opacity:1}],{duration:700,easing:'cubic-bezier(.23,1,.32,1)'});
      arrivals.add(animation);
      animation.finished.then(() => arrivals.delete(animation), () => arrivals.delete(animation));
    }
  }, {threshold:.12});
  const stopArrivals = () => {
    arrivals.forEach(animation => animation.cancel());
    arrivals.clear();
  };
  document.querySelectorAll('.project-art').forEach(art => artworkObserver.observe(art));
  reduceMotion.addEventListener('change', () => { if (reduceMotion.matches) stopArrivals(); }, {signal});
  signal.addEventListener('abort', () => {
    artworkObserver.disconnect();
    stopArrivals();
  }, {once:true});

  const year = document.querySelector('#year');
  if (year) year.textContent = new Date().getFullYear();
});
