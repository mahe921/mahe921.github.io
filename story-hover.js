// Inset project galleries: load on intent, animate only while a story is hovered.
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
  }, 2200);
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

async function show(record, event) {
  if (event.pointerType === 'touch' || !finePointer.matches || document.hidden || active === record) return;
  hide();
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
  const record = { story, sources, frame, images: [], index: 0 };
  story.addEventListener('pointerenter', event => show(record, event));
  story.addEventListener('pointermove', event => show(record, event));
  story.addEventListener('pointerleave', () => { if (active === record) hide(); });
  story.addEventListener('pointerdown', hide);
}

// No offscreen timers, background animation or stuck galleries after navigation.
window.addEventListener('scroll', hide, { passive: true });
window.addEventListener('blur', hide);
window.addEventListener('pagehide', hide);
document.addEventListener('visibilitychange', hide);
document.addEventListener('keydown', hide);
finePointer.addEventListener('change', hide);
reducedMotion.addEventListener('change', hide);
