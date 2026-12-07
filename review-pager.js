const track = document.getElementById('review-examples');
const pager = document.querySelector('.review-pager');
const reviews = Array.from(track.children);
const buttons = reviews.map((review, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-label', `Show sample review ${index + 1} of ${reviews.length}`);
  button.setAttribute('aria-controls', track.id);
  button.addEventListener('click', () => {
    const left = review.getBoundingClientRect().left - track.getBoundingClientRect().left + track.scrollLeft;
    track.scrollTo({ left, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  });
  pager.append(button);
  return button;
});

const observer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.intersectionRatio < 0.5) continue;
    const active = reviews.indexOf(entry.target);
    buttons.forEach((button, index) => {
      if (index === active) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });
  }
}, { root: track, threshold: 0.5 });

const mobile = matchMedia('(max-width: 760px)');
function syncPager() {
  observer.disconnect();
  if (mobile.matches) reviews.forEach(review => observer.observe(review));
}
mobile.addEventListener('change', syncPager);
syncPager();
