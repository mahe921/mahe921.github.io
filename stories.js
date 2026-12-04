const preview = document.querySelector('#story-preview');
const triggers = document.querySelectorAll('[data-story]');
let returnFocus;

// Read the authored story from its row so the preview and listing stay in sync.
triggers.forEach(trigger => trigger.addEventListener('click', () => {
  const story = trigger.closest('.story');
  if (!story || !preview) return;
  const image = story.querySelector('.story-image img');
  const previewImage = preview.querySelector('#story-preview-image');
  previewImage.src = image.src;
  previewImage.alt = image.alt;
  preview.querySelector('#story-preview-title').textContent = story.querySelector('h3').textContent;
  preview.querySelector('#story-preview-description').textContent = story.querySelector('.story-description').textContent;
  preview.querySelector('#story-preview-result').textContent = story.querySelector('.story-result-value').textContent;
  preview.querySelector('#story-preview-caption').textContent = story.querySelector('.story-result p').textContent;
  const narrative = story.querySelector('.story-narrative');
  preview.querySelector('#story-preview-narrative').replaceChildren(narrative.content.cloneNode(true));
  returnFocus = trigger;
  preview.showModal();
  preview.scrollTop = 0;
}));

preview?.addEventListener('click', event => {
  if (event.target !== preview) return;
  const rect = preview.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) preview.close();
});
preview?.addEventListener('close', () => returnFocus?.focus({preventScroll:true}));
