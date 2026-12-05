const viewport = document.querySelector('.reel-viewport');
const frames = Array.from(viewport.children);
const links = Array.from(document.querySelectorAll('.reel-strip a'));
const controls = document.querySelector('.reel-arrows');
const [previous, next] = controls.querySelectorAll('button');
const position = document.querySelector('#reel-position');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let current = -1;

function sync() {
  const index = Math.max(0, Math.min(frames.length - 1, Math.round(viewport.scrollLeft / viewport.clientWidth)));
  if (index === current) return;
  current = index;
  links.forEach((link, i) => {
    if (i === index) link.setAttribute('aria-current', 'true');
    else link.removeAttribute('aria-current');
  });
  position.textContent = (index + 1) + ' of ' + frames.length + ' projects';
  previous.disabled = index === 0;
  next.disabled = index === frames.length - 1;
}

function go(index) {
  if (!frames[index]) return;
  viewport.scrollTo({ left: index * viewport.clientWidth, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  if (reducedMotion.matches) sync();
}

links.forEach((link, index) => link.addEventListener('click', event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  go(index);
}));
previous.addEventListener('click', () => go(current - 1));
next.addEventListener('click', () => go(current + 1));
viewport.addEventListener('scroll', sync, { passive: true });
new ResizeObserver(sync).observe(viewport);
viewport.addEventListener('keydown', event => {
  if (event.target !== viewport) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    go(current + (event.key === 'ArrowRight' ? 1 : -1));
  }
});
controls.hidden = false;
viewport.classList.add('is-ready');
sync();
