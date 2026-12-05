import { onWorkPage } from './work-lifecycle.js';

export function mount(signal) {
  const reader = document.querySelector('.sani-reader');
  const nav = reader.querySelector('.sani-notes');
  const panel = reader.querySelector('.sani-current-note');
  const title = document.createElement('h2');
  const copy = document.createElement('p');
  panel.replaceChildren(title, copy);
  let lastLink;

  function showCurrentNote() {
    const link = nav.querySelector('[aria-current="location"]') || nav.querySelector('a');
    if (link === lastLink) return;
    lastLink = link;
    const caption = document.getElementById(link.hash.slice(1)).querySelector('.sani-caption');
    title.textContent = caption.querySelector('h2').textContent;
    copy.textContent = caption.querySelector('p').textContent;
  }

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
