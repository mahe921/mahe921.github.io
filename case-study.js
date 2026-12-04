import { onWorkPage } from './work-lifecycle.js';

// The page is fully readable without JS. Keep one story open and give newly
// visible gallery panels a restrained, one-time arrival.
export function mount(signal) {
  const stories = [...document.querySelectorAll('.case-story details')];
  stories.forEach(current => current.addEventListener('toggle', () => {
    if (current.open) stories.forEach(other => { if (other !== current) other.open = false; });
  }, { signal }));

  if (!('IntersectionObserver' in window) || !Element.prototype.animate) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const active = new Set();
  const observer = new IntersectionObserver(entries => {
    if (signal.aborted) return;
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      observer.unobserve(entry.target);
      if (reduce.matches) return;
      const animation = entry.target.animate([
        { transform: 'translateY(12px)', opacity: .88 },
        { transform: 'translateY(0)', opacity: 1 }
      ], { duration: 500, easing: 'cubic-bezier(.23,1,.32,1)' });
      active.add(animation);
      animation.finished.then(() => active.delete(animation), () => active.delete(animation));
    });
  }, { threshold: .08 });
  function cancelAnimations() {
    active.forEach(animation => animation.cancel());
    active.clear();
  }

  document.querySelectorAll('.case-visual:not(:first-child)').forEach(panel => observer.observe(panel));
  reduce.addEventListener('change', () => { if (reduce.matches) cancelAnimations(); }, { signal });
  signal.addEventListener('abort', () => {
    observer.disconnect();
    cancelAnimations();
  }, { once: true });
}

onWorkPage(mount, '.case-page');
