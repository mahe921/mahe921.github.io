const track = document.getElementById('review-examples');
const pager = document.querySelector('.review-pager');
const reviews = Array.from(track.children);
const [previous, next] = pager.querySelectorAll('button');
const position = document.querySelector('.review-position');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const pile = document.createElement('div');
pile.className = 'review-pile';
pile.append(...reviews);
track.append(pile);
reviews.forEach((card, index) => {
  card.style.zIndex = String(reviews.length - index);
  const snap = document.createElement('div');
  snap.className = 'review-snap';
  snap.setAttribute('aria-hidden', 'true');
  track.append(snap);
});
track.classList.add('is-stacked');

let selected = -1;
let destination = null;
function paint() {
  const last = reviews.length - 1;
  const progress = Math.max(0, Math.min(last, track.scrollLeft / track.clientWidth));
  const active = Math.round(progress);
  if (active !== selected) {
    selected = active;
    reviews.forEach((card, index) => { card.inert = index !== active; });
    position.textContent = `Review ${active + 1} of ${reviews.length}`;
    previous.disabled = active === 0;
    next.disabled = active === last;
  }

  // Each postcard follows the same path in reverse when the reader goes back.
  reviews.forEach((card, index) => {
    const depth = index - (reducedMotion.matches ? active : progress);
    card.style.visibility = depth <= -1 ? 'hidden' : 'visible';
    if (depth < 0) {
      card.style.transform = `translateX(${depth * 118}%) rotate(${depth * 6}deg)`;
    } else {
      const tilt = index % 2 ? 2.2 : -2.6;
      const behind = Math.min(depth, 1);
      card.style.transform = `translateY(${-4 * depth}px) rotate(${tilt * behind}deg) scale(${1 - .016 * depth})`;
    }
  });
  if (destination !== null && Math.abs(destination - progress) < .002) destination = null;
}

function step(direction, instant = false) {
  const target = Math.max(0, Math.min(reviews.length - 1, (destination ?? selected) + direction));
  destination = target;
  track.scrollTo({
    left: target * track.clientWidth,
    behavior: instant || reducedMotion.matches ? 'instant' : 'smooth'
  });
}
previous.addEventListener('click', () => step(-1));
next.addEventListener('click', () => step(1));
track.addEventListener('keydown', event => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  step(event.key === 'ArrowLeft' ? -1 : 1, true);
});
for (const type of ['pointerdown', 'wheel']) {
  track.addEventListener(type, () => { destination = null; }, { passive: true });
}
track.addEventListener('scroll', paint, { passive: true });
new ResizeObserver(paint).observe(track);
reducedMotion.addEventListener('change', paint);
paint();
pager.hidden = false;
