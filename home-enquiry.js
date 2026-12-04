import { initEnquiryPrompts } from './enquiry-prompts.js';

const layout = document.querySelector('.service-layout');
const preview = layout.querySelector('.service-preview');
const image = preview.querySelector('img');
const narrow = matchMedia('(max-width: 740px)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let activeExample;
let arrival;

function showExample() {
  const choice = layout.querySelector('.service-choice[open]');
  if (!choice) {
    if (preview.parentElement !== layout) layout.append(preview);
    preview.hidden = narrow.matches;
    return;
  }
  preview.hidden = false;
  const container = narrow.matches ? choice : layout;
  if (preview.parentElement !== container) container.append(preview);
  const example = choice.querySelector('.service-example');
  if (activeExample === example) return;
  activeExample = example;
  arrival?.cancel();
  image.src = example.dataset.art;
  image.alt = example.dataset.artAlt;
  if (!reducedMotion.matches) {
    arrival = image.animate([{opacity:.65}, {opacity:1}], {duration:240,easing:'ease-out'});
  }
}
layout.querySelectorAll('.service-choice').forEach(choice => choice.addEventListener('toggle', showExample));
narrow.addEventListener('change', showExample);
showExample();

const form = document.querySelector('#enquiry-form');
initEnquiryPrompts(form);
const topic = document.querySelector('#project-topic');
const fields = form.querySelector('fieldset');
const send = form.querySelector('button[type="submit"]');
const status = document.querySelector('#enquiry-status');
let pending = false;

const pricingHint = document.querySelector('#project-estimate');
const customPricingHint = pricingHint.textContent;
function showEstimate() {
  const range = topic.selectedOptions[0]?.dataset.estimate;
  pricingHint.textContent = range
    ? `Design fees are roughly ${range} per project, depending on scope.`
    : customPricingHint;
}
topic.addEventListener('change', showEstimate);
window.addEventListener('pageshow', showEstimate);
showEstimate();

function clearFeedback() {
  if (pending) return;
  send.disabled = false;
  send.textContent = 'Send enquiry';
  status.textContent = '';
  delete status.dataset.state;
}

layout.addEventListener('click', event => {
  const link = event.target.closest('[data-brief-topic]');
  if (!link || pending || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  if (topic.value !== link.dataset.briefTopic) {
    topic.value = link.dataset.briefTopic;
    topic.dispatchEvent(new Event('change', {bubbles: true}));
  }
});
form.addEventListener('input', clearFeedback);
form.addEventListener('change', clearFeedback);

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (pending || send.disabled || !form.reportValidity()) return;

  const body = new URLSearchParams(new FormData(form));
  body.set('_url', location.origin + location.pathname);
  const endpoint = new URL(form.action);
  endpoint.pathname = '/ajax' + endpoint.pathname;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  pending = true;
  fields.disabled = send.disabled = true;
  send.textContent = 'Sending…';
  status.textContent = '';
  delete status.dataset.state;
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      credentials: 'omit',
      body,
      signal: controller.signal
    });
    if (!response.ok) throw new Error('Enquiry service unavailable');
    const result = await response.json();
    if (/needs activation|activate form/i.test(result?.message || '')) {
      status.dataset.state = 'notice';
      status.textContent = 'Email delivery is awaiting activation. You can contact Mahesh at the address shown here.';
    } else if (result?.success === true || result?.success === 'true') {
      status.dataset.state = 'sent';
      status.textContent = 'Enquiry sent. Thanks for getting in touch.';
    } else {
      throw new Error('Enquiry not accepted');
    }
  } catch {
    status.dataset.state = 'error';
    status.textContent = 'We couldn’t confirm delivery. Your details are still here. Please try again.';
  } finally {
    clearTimeout(timeout);
    pending = false;
    fields.disabled = false;
    send.disabled = status.dataset.state === 'sent';
    send.textContent = send.disabled ? 'Sent' : 'Send enquiry';
  }
});
