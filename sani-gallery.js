import { onWorkPage } from './work-lifecycle.js';

export function mount(signal) {
  const reader = document.querySelector('.sani-reader');
  const nav = reader.querySelector('.sani-notes');
  const entries = [...nav.querySelectorAll('.sani-entry')];
  const label = reader.querySelector('.sani-current-chapter');
  const desktop = matchMedia('(min-width: 961px)');
  let current;

  function syncChapter() {
    const active = nav.querySelector('[aria-current="location"]')?.closest('details') || entries[0];
    if (current === active) return;
    current = active;
    label.textContent = active.querySelector('.sani-entry-name').textContent;
    if (desktop.matches) active.open = true;
  }

  let railObserver;
  function setLayout() {
    railObserver?.disconnect();
    reader.classList.remove('sani-guide-away');
    if (!desktop.matches) {
      const masthead = reader.querySelector('.sani-sidebar');
      const headerHeight = getComputedStyle(reader).getPropertyValue('--case-header-height').trim();
      railObserver = new IntersectionObserver(([entry]) => {
        reader.classList.toggle('sani-guide-away', !entry.isIntersecting && entry.boundingClientRect.bottom <= parseFloat(headerHeight));
      }, { rootMargin: '-' + headerHeight + ' 0px 0px' });
      railObserver.observe(masthead);
    }
    current = null;
    if (!desktop.matches) entries.forEach(entry => { entry.open = false; });
    syncChapter();
  }

  nav.addEventListener('click', event => {
    const summary = event.target.closest('summary');
    if (!desktop.matches || !summary || summary.parentElement.open) return;
    event.preventDefault();
    const entry = summary.parentElement;
    entry.open = true;
    entry.querySelector('a').click();
  }, { signal });

  reader.querySelector('.sani-gallery-bar a').addEventListener('click', () => {
    if (current) current.open = true;
  }, { signal });

  reader.dataset.enhanced = '';
  setLayout();
  const observer = new MutationObserver(syncChapter);
  observer.observe(nav, { subtree: true, attributes: true, attributeFilter: ['aria-current'] });
  desktop.addEventListener('change', setLayout, { signal });
  signal.addEventListener('abort', () => {
    observer.disconnect();
    railObserver?.disconnect();
    delete reader.dataset.enhanced;
    reader.classList.remove('sani-guide-away');
  }, { once: true });
}

onWorkPage(mount, '.sani-reader');
