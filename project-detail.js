import { onWorkPage } from './work-lifecycle.js';

export function mount(signal) {
  // Preserve native wheel, touch, keyboard and anchor scrolling.
  const navigation = document.querySelector('.case-chapters');
  const chapterLinks = [...navigation.querySelectorAll('a[href^="#"]')]
    .filter(link => link.hash !== '#top');
  const chapters = chapterLinks.map(link => document.querySelector(link.hash)).filter(Boolean);
  let chapterFrame;
  function updateChapter() {
    chapterFrame = undefined;
    const useAnchorOffset = navigation.hasAttribute('data-anchor-offset');
    // Side navigation sits beside the art. Its reading line follows the chapter's scroll margin.
    const offset = useAnchorOffset
      ? parseFloat(getComputedStyle(chapters[0]).scrollMarginTop) + 8
      : document.querySelector('.site-header').getBoundingClientRect().height
        + navigation.getBoundingClientRect().height + 24;
    let current = useAnchorOffset ? chapters[0] : null;
    for (const chapter of chapters) {
      if (chapter.getBoundingClientRect().top <= offset) current = chapter;
    }
    for (const link of chapterLinks) {
      if (current && link.hash === `#${current.id}`) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  function scheduleChapter() {
    if (chapterFrame === undefined) chapterFrame = requestAnimationFrame(updateChapter);
  }
  if (chapters.length) {
    addEventListener('scroll', scheduleChapter, { passive: true, signal });
    addEventListener('resize', scheduleChapter, { signal });
    addEventListener('pageshow', scheduleChapter, { signal });
    signal.addEventListener('abort', () => cancelAnimationFrame(chapterFrame), { once: true });
    updateChapter();
  }

  // One quiet entrance per element. The page stays fully visible without JS,
  // and completed animations leave no transforms, masks or compositing layers.
  function setupStoryReveals() {
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    if (reducedMotion.matches || !('IntersectionObserver' in window) || !Element.prototype.animate) return;

    const easing = getComputedStyle(document.documentElement).getPropertyValue('--ease-out').trim();
    const targets = new Map();
    const seen = new WeakSet();
    const active = new Map();
    const register = (selector, kind, delay = 0) => {
      document.querySelectorAll(selector).forEach(element => targets.set(element, { kind, delay }));
    };
    register('.case-visual-frame, .sani-chapter .sani-art, .case-next-image', 'image');
    register('.case-chapter > h2, .case-scope-heading, .case-scope-list > li, .case-next-text', 'text');
    register('.case-chapter > .case-copy', 'text', 60);

    function settle(element) {
      seen.add(element);
      observer.unobserve(element);
      active.get(element)?.cancel();
      active.delete(element);
    }

    function reveal(element) {
      if (signal.aborted || seen.has(element)) return;
      const rect = element.getBoundingClientRect();
      if (reducedMotion.matches || rect.bottom <= 0 || rect.top >= innerHeight) {
        settle(element);
        return;
      }
      const { kind, delay } = targets.get(element);
      settle(element);
      const frames = kind === 'image'
        ? [{ opacity: .65, clipPath: 'inset(24px 0 0 0)' }, { opacity: 1, clipPath: 'inset(0 0 0 0)' }]
        : [{ opacity: .5, transform: 'translateY(12px)' }, { opacity: 1, transform: 'translateY(0)' }];
      const animation = element.animate(frames, {
        duration: kind === 'image' ? 700 : 500,
        delay,
        easing,
        fill: 'backwards',
      });
      animation.id = `case-${kind}-reveal`;
      active.set(element, animation);
      animation.finished.then(() => {
        active.delete(element);
        animation.cancel();
      }).catch(() => {}); // Cancellation is expected for focus and reduced motion.
    }

    const observer = new IntersectionObserver(entries => {
      if (signal.aborted) return;
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        const image = targets.get(target).kind === 'image' && target.querySelector('img');
        // Lazy images should reveal their artwork, not an empty placeholder.
        if (image && !image.complete) image.addEventListener('load', () => reveal(target), { once: true, signal });
        else reveal(target);
      }
    }, { threshold: 0, rootMargin: '0px 0px -32px 0px' });

    for (const element of targets.keys()) {
      // Keep initial and restored viewport content steady; animate only upcoming content.
      if (element.getBoundingClientRect().top < innerHeight) seen.add(element);
      else observer.observe(element);
    }

    function settleWithin(root) {
      if (!root) return;
      for (const element of targets.keys()) {
        if (root.contains(element) || element.contains(root)) settle(element);
      }
    }

    function settleHash(hash) {
      if (!hash) return;
      if (hash === '#top') {
        settleWithin(document.querySelector('.case-hero'));
        return;
      }
      try { settleWithin(document.getElementById(decodeURIComponent(hash.slice(1)))); }
      catch { /* Invalid fragments should not interrupt native navigation. */ }
    }

    document.addEventListener('click', event => {
      const link = event.target.closest('a[href^="#"]');
      if (link && !event.defaultPrevented && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
        settleHash(link.hash);
      }
    }, { signal });
    document.addEventListener('focusin', event => settleWithin(event.target), { signal });
    addEventListener('hashchange', () => { settleHash(location.hash); scheduleChapter(); }, { signal });
    // Returning through browser history must restore the reading position immediately.
    addEventListener('pageshow', event => {
      if (event.persisted) for (const element of targets.keys()) settle(element);
    }, { signal });
    reducedMotion.addEventListener('change', event => {
      if (event.matches) {
        observer.disconnect();
        for (const element of targets.keys()) settle(element);
      }
    }, { signal });
    signal.addEventListener('abort', () => {
      observer.disconnect();
      for (const animation of active.values()) animation.cancel();
      active.clear();
    }, { once: true });
    settleHash(location.hash);
  }

  setupStoryReveals();
}

onWorkPage(mount, '.project-page');
