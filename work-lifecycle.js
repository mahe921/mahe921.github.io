// Static page modules also mount on their own when a visitor opens a direct URL.
const modules = new Map();
let active = new AbortController();

function mountPage(mount, selector) {
  if (active && (!selector || document.querySelector(selector))) mount(active.signal);
}

export function onWorkPage(mount, selector) {
  if (modules.has(mount)) return;
  modules.set(mount, selector);
  mountPage(mount, selector);
}

export function leaveWorkPage() {
  active?.abort();
  active = null;
}

export function enterWorkPage() {
  active = new AbortController();
  for (const [mount, selector] of modules) mountPage(mount, selector);
}
