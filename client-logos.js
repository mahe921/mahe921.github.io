const cards = [...document.querySelectorAll('.client-card')];
function closeOtherCards(active) {
  for (const card of cards) if (card !== active) card.open = false;
}
for (const card of cards) {
  card.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') {
      closeOtherCards(card);
      card.open = true;
    }
  });
  card.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse' && !card.contains(document.activeElement)) card.open = false;
  });
  card.addEventListener('toggle', () => { if (card.open) closeOtherCards(card); });
  card.addEventListener('focusout', event => { if (!card.contains(event.relatedTarget)) card.open = false; });
}
document.addEventListener('click', event => { if (!event.target.closest('.client-card')) closeOtherCards(null); });
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const focused = document.activeElement.closest('.client-card[open]');
  if (focused) focused.querySelector('summary').focus();
  closeOtherCards(null);
});
