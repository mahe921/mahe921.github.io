import { onWorkPage } from './work-lifecycle.js';

export function mount(signal) {
  const reader = document.querySelector('.sani-reader');
  const nav = reader.querySelector('.sani-notes');
  const list = nav.querySelector('.sani-chapter-list');
  const label = list.querySelector('.sani-selected-chapter');
  const compact = matchMedia('(max-width: 960px)');
  const links = [...list.querySelectorAll('a[href^="#"]')];
  const panels = links.map(link => {
    const caption = document.getElementById(link.hash.slice(1)).querySelector('.sani-caption');
    const content = caption.cloneNode(true);
    content.className = 'sani-note-clip';
    content.querySelector('h2').removeAttribute('id');

    const panel = document.createElement('div');
    panel.className = 'sani-current-note';
    panel.setAttribute('aria-hidden', 'true');
    panel.append(content);
    link.after(panel);
    return panel;
  });

  function syncLabel() {
    const active = nav.querySelector('[aria-current="location"]') || links[0];
    if (label.textContent !== active.textContent) label.textContent = active.textContent;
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
  syncLabel();
  reader.dataset.enhanced = '';
  const observer = new MutationObserver(syncLabel);
  observer.observe(nav, { subtree: true, attributes: true, attributeFilter: ['aria-current'] });
  signal.addEventListener('abort', () => {
    observer.disconnect();
    panels.forEach(panel => panel.remove());
    delete reader.dataset.enhanced;
  }, { once: true });
}

onWorkPage(mount, '.sani-reader');
