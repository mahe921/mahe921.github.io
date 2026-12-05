import { onWorkPage } from './work-lifecycle.js';

onWorkPage(signal => {
  const gallery = document.querySelector('.work-index-grid');
  const cards = gallery.querySelectorAll('.work-card');
  let active = cards[0];

  function preview(card) {
    active.classList.remove('is-current');
    active = card;
    active.classList.add('is-current');
  }

  for (const card of cards) {
    card.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') preview(card);
    }, { signal });
    card.addEventListener('focusin', () => preview(card), { signal });
  }
  preview(active);
  gallery.classList.add('has-preview');
}, '.work-index-grid');
