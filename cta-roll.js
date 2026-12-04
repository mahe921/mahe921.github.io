import { onWorkPage } from './work-lifecycle.js';

// The original text sets each reel's width and supplies the accessible label.
const labelSelector = [
  '.cta-word', '.hero-work-link', '.client-note a', '.stories-all-link p',
  '.work-card-open', '.case-next-heading a', '.menu-links a[href$="#contact"]',
  '.case-footer a[href$="#contact"]', '.contact-title h2', '.case-contact h2',
  '.work-index-contact h2'
].join(', ');

function makeWord(word) {
  const group = document.createElement('i');
  group.className = 'roll-word';
  const original = document.createElement('i');
  original.className = 'roll-original';
  original.textContent = word;
  const face = document.createElement('i');
  face.className = 'roll-face';
  face.setAttribute('aria-hidden', 'true');
  for (const [index, letter] of Array.from(word).entries()) {
    const glyph = document.createElement('i');
    glyph.className = 'roll-glyph';
    glyph.textContent = letter;
    if (/[a-z0-9]/i.test(letter)) {
      const spacer = document.createElement('i');
      spacer.className = 'roll-spacer';
      spacer.textContent = letter;
      glyph.replaceChildren(spacer);
      const strip = document.createElement('i');
      strip.className = 'roll-strip';
      const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
      const frames = Array.from({length: 4}, (_, step) =>
        alphabet[(letter.charCodeAt(0) + index * 7 + step * 11) % alphabet.length]);
      strip.textContent = [letter, ...frames, letter].join('\n');
      glyph.append(strip);
      glyph.style.setProperty('--roll-delay', Math.min(index, 9) * 28 + 'ms');
    }
    face.append(glyph);
  }
  group.append(original, face);
  return group;
}

onWorkPage(() => {
  for (const label of document.querySelectorAll(labelSelector)) {
    const link = label.closest('a');
    if (!link) continue;
    link.classList.add('roll-cta');
    const walker = document.createTreeWalker(label, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node.textContent.trim() && !node.parentElement.closest('svg,[aria-hidden="true"],.roll-line')) nodes.push(node);
    }
    for (const node of nodes) {
      const line = document.createElement('i');
      line.className = 'roll-line';
      for (const token of node.textContent.split(/(\s+)/)) {
        if (token) line.append(token.trim() ? makeWord(token) : token);
      }
      node.replaceWith(line);
    }
  }
});
