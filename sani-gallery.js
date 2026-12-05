import { onWorkPage } from './work-lifecycle.js';

export function mount(signal) {
  const reader = document.querySelector('.sani-reader');
  const nav = reader.querySelector('.sani-notes');
  const list = nav.querySelector('.sani-chapter-list');
  const label = list.querySelector('.sani-selected-chapter');
  const compact = matchMedia('(max-width: 960px)');
  const links = [...list.querySelectorAll('a[href^="#"]')];
  let currentLink;
  let collapsed = false;
  const notes = links.map(link => {
    const chapter = document.getElementById(link.hash.slice(1));
    const content = document.createElement('div');
    content.className = 'sani-note-clip';
    content.append(chapter.querySelector('.sani-caption p').cloneNode(true));

    const panel = document.createElement('div');
    panel.className = 'sani-current-note';
    panel.id = 'sani-note-' + chapter.id;
    panel.append(content);

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'sani-disclosure';
    button.setAttribute('aria-controls', panel.id);
    button.addEventListener('click', () => {
      if (link !== currentLink) {
        link.click();
        return;
      }
      collapsed = !collapsed;
      syncNotes();
    }, { signal });
    link.after(button, panel);
    return { link, button, panel };
  });

  function syncNotes() {
    const active = nav.querySelector('[aria-current="location"]') || links[0];
    if (active !== currentLink) {
      currentLink = active;
      collapsed = false;
      label.textContent = active.textContent;
    }
    for (const { link, button, panel } of notes) {
      const open = link === active && !collapsed && !compact.matches;
      if (button.getAttribute('aria-expanded') === String(open)) continue;
      button.setAttribute('aria-expanded', String(open));
      button.setAttribute('aria-label', (open ? 'Close ' : 'Open ') + link.textContent + ' note');
      panel.setAttribute('aria-hidden', String(!open));
    }
  }

  function setListLayout() {
    list.open = !compact.matches;
    syncNotes();
  }
  compact.addEventListener('change', setListLayout, { signal });
  list.addEventListener('click', event => {
    if (!event.target.closest('a[href^="#"]') || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (compact.matches) list.open = false;
    collapsed = false;
    syncNotes();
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
  reader.dataset.enhanced = '';
  const observer = new MutationObserver(syncNotes);
  observer.observe(nav, { subtree: true, attributes: true, attributeFilter: ['aria-current'] });
  signal.addEventListener('abort', () => {
    observer.disconnect();
    for (const { button, panel } of notes) {
      button.remove();
      panel.remove();
    }
    delete reader.dataset.enhanced;
  }, { once: true });
}

onWorkPage(mount, '.sani-reader');
