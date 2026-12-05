import { onWorkPage } from './work-lifecycle.js';

export function mount(signal) {
  const reader = document.querySelector('.sani-reader');
  const nav = reader.querySelector('.sani-notes');
  const panel = nav.querySelector('.sani-current-note');
  const list = nav.querySelector('.sani-chapter-list');
  const label = list.querySelector('.sani-selected-chapter');
  const compact = matchMedia('(max-width: 960px)');
  const title = document.createElement('h2');
  const copy = document.createElement('p');
  panel.replaceChildren(title, copy);
  let lastLink;

  function showCurrentNote() {
    const link = nav.querySelector('[aria-current="location"]') || nav.querySelector('a');
    if (link === lastLink) return;
    lastLink = link;
    const caption = document.getElementById(link.hash.slice(1)).querySelector('.sani-caption');
    label.textContent = link.textContent;
    link.after(panel);
    title.textContent = caption.querySelector('h2').textContent;
    copy.textContent = caption.querySelector('p').textContent;
  }

  function setListLayout() {
    list.open = !compact.matches;
  }
  compact.addEventListener('change', setListLayout, { signal });
  list.addEventListener('click', event => {
    if (compact.matches && event.target.closest('a[href^="#"]')) list.open = false;
  }, { signal });
  document.addEventListener('pointerdown', event => {
    if (compact.matches && list.open && !list.contains(event.target)) list.open = false;
  }, { signal });
  list.addEventListener('keydown', event => {
    if (compact.matches && list.open && event.key === 'Escape') {
      list.open = false;
      list.querySelector('summary').focus();
    }
  }, { signal });

  setListLayout();
  showCurrentNote();
  panel.hidden = false;
  reader.dataset.enhanced = '';
  const observer = new MutationObserver(showCurrentNote);
  observer.observe(nav, { subtree: true, attributes: true, attributeFilter: ['aria-current'] });
  signal.addEventListener('abort', () => {
    observer.disconnect();
    panel.hidden = true;
    delete reader.dataset.enhanced;
  }, { once: true });
}

onWorkPage(mount, '.sani-reader');
