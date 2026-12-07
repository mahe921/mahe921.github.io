const track = document.getElementById('review-examples');
const pager = document.querySelector('.review-pager');
const reviews = Array.from(track.children);
const [previous, next] = pager.querySelectorAll('button');
const position = pager.querySelector('.review-position');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let selected = 0;

function showPosition(index) {
  selected = index;
  track.closest(".review-reader").dataset.review = String(index + 1);
  position.textContent = `Review ${index + 1} of ${reviews.length}`;
  previous.disabled = index === 0;
  next.disabled = index === reviews.length - 1;
}

function go(index) {
  const review = reviews[index];
  if (!review) return;
  const left = review.getBoundingClientRect().left - track.getBoundingClientRect().left + track.scrollLeft;
  track.scrollTo({ left, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
}

previous.addEventListener('click', () => go(selected - 1));
next.addEventListener('click', () => go(selected + 1));
track.addEventListener('keydown', event => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  go(selected + (event.key === 'ArrowLeft' ? -1 : 1));
});
const observer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.intersectionRatio > .5) showPosition(reviews.indexOf(entry.target));
  }
}, { root: track, threshold: .51 });
showPosition(0);
reviews.forEach(review => observer.observe(review));
pager.hidden = false;
