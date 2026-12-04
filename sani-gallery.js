import { onWorkPage } from './work-lifecycle.js';

export function mount(signal) {
  const reader = document.querySelector('.sani-reader');
  const sidebar = reader.querySelector('.sani-sidebar');
  const navigation = sidebar.querySelector('.case-chapters');
  const panel = reader.querySelector('.sani-reading-panel');
  const gallery = reader.querySelector('.sani-gallery');
  const compact = matchMedia('(max-width: 820px)');
  const menu = navigation.querySelector('.sani-chapter-menu');
  const initialMenuState = menu.open;
  const notes = new Map();

  for (const chapter of gallery.querySelectorAll('.sani-chapter')) {
    const note = chapter.querySelector('.sani-decision-note').cloneNode(true);
    note.querySelector('h2').removeAttribute('id');
    notes.set('#' + chapter.id, note);
    panel.append(note);
  }

  function syncNote() {
    const current = navigation.querySelector('a[aria-current="location"]')?.hash || '#context';
    for (const [hash, note] of notes) note.classList.toggle('is-current', hash === current);
  }

  function measureSidebar() {
    const height = compact.matches ? sidebar.getBoundingClientRect().height : 0;
    reader.style.setProperty('--sani-nav-height', height + 'px');
  }

  function setMenuLayout() {
    menu.open = !compact.matches;
    measureSidebar();
  }

  syncNote();
  panel.hidden = false;
  reader.dataset.ready = '';
  setMenuLayout();
  const chapterObserver = new MutationObserver(syncNote);
  chapterObserver.observe(navigation, { subtree: true, attributes: true, attributeFilter: ['aria-current'] });
  const sidebarObserver = new ResizeObserver(measureSidebar);
  sidebarObserver.observe(sidebar);
  compact.addEventListener('change', setMenuLayout, { signal });

  menu.addEventListener('click', event => {
    if (compact.matches && event.target.closest('a[href^="#"]')) menu.open = false;
  }, { signal });
  document.addEventListener('pointerdown', event => {
    if (compact.matches && menu.open && !menu.contains(event.target)) menu.open = false;
  }, { signal });
  menu.addEventListener('keydown', event => {
    if (compact.matches && event.key === 'Escape' && menu.open) {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  }, { signal });

  signal.addEventListener('abort', () => {
    chapterObserver.disconnect();
    sidebarObserver.disconnect();
    for (const note of notes.values()) note.remove();
    panel.hidden = true;
    delete reader.dataset.ready;
    reader.style.removeProperty('--sani-nav-height');
    menu.open = initialMenuState;
  }, { once: true });
}

onWorkPage(mount, '.sani-reader');
