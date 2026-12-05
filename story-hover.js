// One preview at a time: follow the mouse on desktop and the visible cover on touch screens.
const galleries = {
  'das-trio': ['stories/das-trio-campaign.webp', 'stories/das-trio-logo-light.webp', 'stories/das-trio-brand-visual.webp'],
  invesmi: ['stories/invesmi-billboard.webp', 'stories/invesmi-logo-dark.webp', 'stories/invesmi-brand-visual.webp'],
  ember: ['case-studies/ember/event-ofyr-team-1200.webp', 'case-studies/ember/tasting-invite-card-1200.webp', 'case-studies/ember/family-1600.webp'],
  starkfeld: ['case-studies/starkfeld/gallery-kit-complete.jpg', 'case-studies/starkfeld/boots-hero.jpg', 'case-studies/starkfeld/gallery-system.png'],
  'sani-marketing': ['case-studies/sani-marketing/preview-identity.webp', 'case-studies/sani-marketing/preview-campaign.webp'],
  'izla-yacoub': ['case-studies/izla-yacoub/wealth-izla-tablet.png', 'case-studies/izla-yacoub/wealth-guide.png', 'case-studies/izla-yacoub/hero-izla-reading.png'],
};
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const records = new Map();
let pointer = null;
let scrollFrame = 0;
let active = null;
let timer;
let generation = 0;

function hide() {
  generation++;
  clearTimeout(timer);
  active?.story.classList.remove('has-story-hover');
  active = null;
}

function cycle(record, token) {
  if (reducedMotion.matches || record.images.length < 2) return;
  timer = setTimeout(() => {
    if (active !== record || token !== generation) return;
    record.images[record.index].classList.remove('is-current');
    record.index = (record.index + 1) % record.images.length;
    record.images[record.index].classList.add('is-current');
    cycle(record, token);
  }, 1500);
}

function load(record) {
  if (record.ready) return record.ready;
  record.ready = Promise.all(record.sources.map(async src => {
    const image = new Image();
    image.alt = '';
    image.decoding = 'async';
    image.src = new URL(`./assets/${src}`, import.meta.url).href;
    try { await image.decode(); } catch { return null; }
    image.className = 'story-hover-image';
    return image;
  })).then(images => {
    record.images = images.filter(Boolean);
    record.frame.append(...record.images);
  });
  return record.ready;
}

async function show(record) {
  if (active === record) return;
  hide();
  if (!record) return;
  active = record;
  const token = generation;
  await load(record);
  // A slow image must never reopen a preview after leaving or switching stories.
  if (token !== generation || active !== record || !record.images.length) return;
  record.images.forEach(image => image.classList.remove('is-current'));
  record.index = 0;
  record.images[0].classList.add('is-current');
  record.story.classList.add('has-story-hover');
  cycle(record, token);
}

for (const [slug, sources] of Object.entries(galleries)) {
  const story = document.getElementById(`story-${slug}`);
  const cover = story?.querySelector('.story-image');
  if (!cover) continue;
  const preview = document.createElement('span');
  preview.className = 'story-hover';
  preview.setAttribute('aria-hidden', 'true');
  const frame = document.createElement('span');
  frame.className = 'story-hover-frame';
  preview.append(frame);
  cover.append(preview);
  records.set(story, { story, cover, sources, frame, images: [], index: 0 });
}

function followPointer(event) {
  if (event.pointerType === 'touch' || !finePointer.matches || document.hidden) return;
  pointer = { x: event.clientX, y: event.clientY };
  show(records.get(event.target.closest?.('.story')) || null);
}

function reset() {
  pointer = null;
  cancelAnimationFrame(scrollFrame);
  scrollFrame = 0;
  hide();
}

document.addEventListener('pointerover', followPointer);
document.addEventListener('pointermove', followPointer, { passive: true });
document.addEventListener('wheel', event => {
  if (finePointer.matches && !document.hidden) pointer = { x: event.clientX, y: event.clientY };
}, { passive: true });
document.addEventListener('pointerout', event => { if (finePointer.matches && !event.relatedTarget) reset(); });

// Scrolling moves the stories beneath a stationary pointer. Keep the current
// slideshow running until a different row actually reaches that position.
window.addEventListener('scroll', () => {
  if (!pointer || scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0;
    const hit = document.elementFromPoint(pointer.x, pointer.y);
    show(records.get(hit?.closest('.story')) || null);
  });
}, { passive: true });
document.addEventListener('pointerdown', () => { if (finePointer.matches) reset(); });
document.addEventListener('keydown', event => {
  if (finePointer.matches && !['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(event.key)) reset();
});

let observer;
function stopWatching() {
  observer?.disconnect();
  observer = null;
  reset();
}

function watchVisibleCovers() {
  stopWatching();
  if (finePointer.matches || reducedMotion.matches || document.hidden) return;
  observer = new IntersectionObserver((entries, source) => {
    if (source !== observer) return;
    const viewport = entries[0].rootBounds?.height ?? innerHeight;
    let best = null, bestVisible = 0, bestDistance = Infinity;
    for (const record of records.values()) {
      const { top, bottom, height } = record.cover.getBoundingClientRect();
      const visible = Math.min(bottom, viewport) - Math.max(top, 0);
      if (!height || visible < .15 * Math.min(height, viewport)) continue;
      const distance = Math.abs((top + bottom - viewport) / 2);
      if (visible > bestVisible || (visible === bestVisible && distance < bestDistance)) {
        best = record;
        bestVisible = visible;
        bestDistance = distance;
      }
    }
    show(best);
  }, { threshold: [0, .15, .25, .5, .75, 1] });
  for (const { cover } of records.values()) observer.observe(cover);
}

window.addEventListener('blur', stopWatching);
window.addEventListener('focus', watchVisibleCovers);
window.addEventListener('pagehide', stopWatching);
window.addEventListener('pageshow', watchVisibleCovers);
document.addEventListener('visibilitychange', watchVisibleCovers);
finePointer.addEventListener('change', watchVisibleCovers);
reducedMotion.addEventListener('change', watchVisibleCovers);
watchVisibleCovers();
