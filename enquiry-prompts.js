const promptsByService = new Map([
  ['Brand identity', [
    ['Launch a brand', 'I need a visual identity for a new brand.'],
    ['Refresh an identity', 'I’d like to update our existing identity while keeping it recognisable.']
  ]],
  ['Websites & digital products', [
    ['Clarify a landing page', 'I want visitors to understand what we offer and how to get started.'],
    ['Simplify a user flow', 'I’d like to make a key task easier to complete in our product.']
  ]],
  ['E-commerce', [
    ['Improve my product page', 'I want shoppers to find the product details they need before buying.'],
    ['Simplify size selection', 'I want customers to find their size more easily before adding an item to their cart.']
  ]]
]);

export function initEnquiryPrompts(form) {
  const panel = form.querySelector('[data-enquiry-prompts]');
  const topic = form.querySelector('#project-topic');
  const notes = form.querySelector('#project-notes');
  const options = panel.querySelector('.enquiry-prompt-options');
  const feedback = panel.querySelector('.enquiry-prompt-feedback');

  function updateAddedState() {
    feedback.textContent = '';
    for (const button of options.children) {
      const added = notes.value.includes(button.dataset.prompt);
      button.disabled = added;
      button.firstElementChild.textContent = added ? '✓' : '+';
    }
  }

  function showPrompts() {
    const suggestions = promptsByService.get(topic.value) || [];
    options.replaceChildren();
    for (const [label, sentence] of suggestions) {
      const button = document.createElement('button');
      button.className = 'enquiry-prompt';
      button.type = 'button';
      button.dataset.prompt = sentence;
      button.setAttribute('aria-controls', notes.id);
      const icon = document.createElement('span');
      icon.setAttribute('aria-hidden', 'true');
      button.append(icon, label);
      options.append(button);
    }
    panel.hidden = suggestions.length === 0;
    updateAddedState();
  }

  options.addEventListener('click', event => {
    const button = event.target.closest('button[data-prompt]');
    if (!button || button.matches(':disabled')) return;
    const sentence = button.dataset.prompt;
    if (notes.value.includes(sentence)) return;
    const separator = notes.value && !notes.value.endsWith('\n') ? '\n' : '';
    const addition = separator + sentence;
    if (notes.maxLength >= 0 && notes.value.length + addition.length > notes.maxLength) {
      feedback.textContent = 'This suggestion won’t fit within the character limit. Shorten your notes to add it.';
      return;
    }
    const end = notes.value.length;
    notes.setRangeText(addition, end, end, 'end');
    notes.focus({preventScroll: true});
    notes.dispatchEvent(new Event('input', {bubbles: true}));
  });
  notes.addEventListener('input', updateAddedState);
  topic.addEventListener('change', showPrompts);
  window.addEventListener('pageshow', showPrompts);
  showPrompts();
}
