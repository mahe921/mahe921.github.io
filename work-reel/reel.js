import { onWorkPage } from '../work-lifecycle.js';

onWorkPage(signal => {
  const sequence = document.querySelector('.reel-sequence');
  const viewport = document.querySelector('.reel-viewport');
  const track = viewport.querySelector('.reel-track');
  const frames = Array.from(track.children);
  const touchReel = matchMedia('(pointer: coarse)').matches;
  const scrollTimeline = touchReel && CSS.supports('animation-timeline: scroll(root block)') &&
    CSS.supports('animation-range: 10px 20px');
  const bottomStrip = document.querySelector('.reel-strip');
  const bottomLinks = Array.from(bottomStrip.querySelectorAll('a'));
  const compactStrip = bottomStrip.cloneNode(true);
  compactStrip.removeAttribute('id');
  compactStrip.setAttribute('aria-label', 'Choose a project');
  document.querySelector('.reel-navigator').append(compactStrip);
  const links = Array.from(compactStrip.querySelectorAll('a'));
  const controls = document.querySelector('.reel-arrows');
  const [previous, next] = controls.querySelectorAll('button');
  const position = document.querySelector('#reel-position');
  const upcoming = document.querySelector('.reel-next');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const last = frames.length - 1;
  let sequenceTop = 0;
  let distance = 0;
  let width = 0;
  let current = -1;
  let paintedX = 0;
  let frame = 0;

  function loadCover(index) {
    const image = frames[index]?.querySelector('.reel-case img');
    if (image?.loading === 'lazy') image.loading = 'eager';
  }

  function show(index) {
    if (index === current) return;
    current = index;
    if (touchReel) {
      loadCover(index - 1);
      loadCover(index);
      loadCover(index + 1);
    }
    for (let i = 0; i < frames.length; i++) {
      frames[i].inert = i !== index;
      for (const link of [links[i], bottomLinks[i]]) {
        if (i === index) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      }
    }
    position.textContent = (index + 1) + ' / ' + frames.length;
    position.setAttribute('aria-label', 'Project ' + (index + 1) + ' of ' + frames.length);
    upcoming.hidden = index === last;
    upcoming.textContent = index < last ? 'Up next · ' + links[index + 1].textContent.trim() : '';
    previous.disabled = index === 0;
    next.disabled = index === last;
  }

  function measure() {
    sequenceTop = scrollY + sequence.getBoundingClientRect().top;
    distance = Math.max(1, sequence.offsetHeight - viewport.clientHeight);
    width = viewport.clientWidth;
    if (scrollTimeline) {
      track.style.setProperty('--scroll-start', sequenceTop + 'px');
      track.style.setProperty('--scroll-end', (sequenceTop + distance) + 'px');
    }
    requestPaint();
  }

  function scrollProgress() {
    return Math.max(0, Math.min(last, (scrollY - sequenceTop) * last / distance));
  }

  function paint() {
    frame = 0;
    const progress = scrollProgress();
    const index = Math.round(progress);
    const x = (reducedMotion.matches ? index : progress) * width;
    if (touchReel) {
      if (!scrollTimeline || reducedMotion.matches) {
        track.style.transform = 'translate3d(' + (-x) + 'px, 0, 0)';
      }
    } else {
      viewport.scrollLeft = x;
      paintedX = viewport.scrollLeft;
    }
    show(index);
  }

  function requestPaint() {
    if (!frame) frame = requestAnimationFrame(paint);
  }

  function seek(progress, behavior) {
    const top = sequenceTop + distance * progress / last;
    window.scrollTo({ top, behavior });
  }

  function go(index) {
    if (!frames[index]) return;
    if (touchReel) loadCover(index);
    seek(index, reducedMotion.matches ? 'instant' : 'smooth');
  }

  if (touchReel) {
    // Vertical gestures belong to the document. A sideways drag moves that same
    // scroll position, so the two axes never write back to each other on touch.
    let drag;
    let suppressClick = false;
    viewport.addEventListener('pointerdown', event => {
      if (!event.isPrimary || event.button !== 0) {
        drag = null;
        return;
      }
      suppressClick = false;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, start: scrollProgress() };
    }, { signal });
    viewport.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return;
      const dx = drag.x - event.clientX;
      if (!suppressClick) {
        const dy = Math.abs(drag.y - event.clientY);
        if (Math.max(Math.abs(dx), dy) < 8) return;
        if (dy >= Math.abs(dx)) {
          drag = null;
          return;
        }
        suppressClick = true;
        viewport.setPointerCapture(event.pointerId);
      }
      seek(Math.max(0, Math.min(last, drag.start + dx / width)), 'instant');
    }, { signal });
    viewport.addEventListener('pointerup', event => {
      if (drag?.id !== event.pointerId) return;
      if (suppressClick) {
        const delta = (drag.x - event.clientX) / width;
        const bias = Math.abs(delta) > .15 ? .35 * Math.sign(delta) : 0;
        go(Math.max(0, Math.min(last, Math.round(drag.start + delta + bias))));
      }
      drag = null;
    }, { signal });
    viewport.addEventListener('pointercancel', () => { drag = null; }, { signal });
    viewport.addEventListener('click', event => {
      if (suppressClick && event.detail) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }, { capture: true, signal });
  } else {
    viewport.addEventListener('scroll', () => {
      if (frame || Math.abs(viewport.scrollLeft - paintedX) < 2) return;
      paintedX = viewport.scrollLeft;
      const progress = paintedX / width;
      seek(reducedMotion.matches ? Math.round(progress) : progress, 'instant');
      show(Math.min(last, Math.max(0, Math.round(progress))));
    }, { passive: true, signal });
  }

  for (const strip of [compactStrip, bottomStrip]) {
    strip.addEventListener('click', event => {
      const link = event.target.closest('a');
      if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const index = frames.findIndex(frame => '#' + frame.id === link.hash);
      if (index < 0) return;
      event.preventDefault();
      if (strip === bottomStrip) viewport.focus({ preventScroll: true });
      go(index);
    }, { signal });
  }
  previous.addEventListener('click', () => go(current - 1), { signal });
  next.addEventListener('click', () => go(current + 1), { signal });
  sequence.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      const focused = links.indexOf(event.target);
      const target = (focused >= 0 ? focused : current) + (event.key === 'ArrowRight' ? 1 : -1);
      if (focused >= 0) links[target]?.focus({ preventScroll: true });
      go(target);
    }
  }, { signal });

  sequence.style.setProperty('--steps', last);
  sequence.classList.add('is-scroll-led');
  sequence.classList.toggle('touch-reel', touchReel);
  sequence.classList.toggle('timeline-reel', scrollTimeline);
  controls.hidden = false;
  viewport.classList.add('is-ready');
  window.addEventListener('scroll', requestPaint, { passive: true, signal });
  window.addEventListener('pageshow', requestPaint, { signal });
  reducedMotion.addEventListener('change', requestPaint, { signal });
  const observer = new ResizeObserver(measure);
  observer.observe(sequence);
  observer.observe(viewport);
  observer.observe(document.querySelector('.reel-heading'));
  observer.observe(document.querySelector('.site-header'));
  signal.addEventListener('abort', () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    compactStrip.remove();
  }, { once: true });
  measure();
}, '.reel-page');
