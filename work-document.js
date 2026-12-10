const sheetSelector = 'link[rel~="stylesheet"]';
const hintSelector = 'link[rel~="icon"], link[rel~="preload"], link[rel~="canonical"]';
const metadataSelector = 'meta[name="description"], meta[property^="og:"]';
const pageContent = ':scope > :is(a.skip, .scroll-progress, header.site-header, main, footer)';
const pendingSheets = new WeakSet();

function checkSignal(signal) {
  if (signal?.aborted) throw signal.reason ?? new DOMException('Navigation cancelled', 'AbortError');
}

function loadSheet(link, before, signal) {
  // Fetch and parse the sheet without restyling the outgoing page.
  link.media = 'not all';
  return new Promise((resolve, reject) => {
    function finish(error) {
      link.onload = link.onerror = null;
      signal?.removeEventListener('abort', abort);
      if (error) reject(error);
      else resolve(link);
    }
    function abort() {
      finish(signal.reason ?? new DOMException('Navigation cancelled', 'AbortError'));
    }
    link.onload = () => finish();
    link.onerror = () => finish(new Error('Could not load ' + link.href));
    signal?.addEventListener('abort', abort, { once: true });
    document.head.insertBefore(link, before);
  });
}

function installSheets(links, sources) {
  for (const link of document.head.querySelectorAll(sheetSelector)) {
    if (!pendingSheets.has(link) && !links.includes(link)) link.remove();
  }
  links.forEach((link, index) => {
    if (link.getAttribute('href') !== sources[index].href) link.href = sources[index].href;
    if (sources[index].hasAttribute('media')) link.media = sources[index].media;
    else link.removeAttribute('media');
    pendingSheets.delete(link);
  });
}

function installMetadata(head) {
  document.title = head.querySelector('title').textContent;
  document.head.querySelectorAll(metadataSelector).forEach(node => node.remove());
  for (const node of head.querySelectorAll(metadataSelector)) document.head.append(document.importNode(node, true));

  // The theme controller keeps a reference to this element across page changes.
  const theme = document.head.querySelector('meta[name="theme-color"]');
  const nextTheme = head.querySelector('meta[name="theme-color"]');
  for (const attr of theme.getAttributeNames()) theme.removeAttribute(attr);
  for (const { name, value } of nextTheme.attributes) theme.setAttribute(name, value);
  theme.dataset.light = nextTheme.content;
  if (document.documentElement.dataset.theme === 'dark') theme.content = theme.dataset.dark || '#181917';

  const previous = new Map([...document.head.querySelectorAll(hintSelector)].map(link => [link.rel + ' ' + link.href, link]));
  for (const hint of head.querySelectorAll(hintSelector)) {
    const key = hint.rel + ' ' + hint.href;
    const link = previous.get(key);
    if (link) {
      link.href = hint.href;
      previous.delete(key);
    } else {
      document.head.append(document.importNode(hint, true));
    }
  }
  for (const link of previous.values()) link.remove();
}

/** Prepare trusted, same-origin portfolio HTML. The router sets the destination URL before commit. */
export async function prepareWorkDocument(html, url, signal) {
  checkSignal(signal);
  const destination = new URL(url, location.href);
  if (destination.origin !== location.origin || !/^\/work(?:\/|$)/.test(destination.pathname)) {
    throw new Error('Expected a local portfolio URL');
  }
  const page = new DOMParser().parseFromString(html, 'text/html');
  if (!page.body.matches('.work-index-page, .project-page, .case-page') ||
      !page.title || !page.head.querySelector('meta[name="theme-color"]')) {
    throw new Error('Expected a portfolio document');
  }
  // Keep fragment links local for chapter navigation and SVG symbol references.
  for (const element of page.querySelectorAll('[href], [src], [poster]')) {
    for (const name of ['href', 'src', 'poster']) {
      const value = element.getAttribute(name);
      if (value && !value.startsWith('#')) element.setAttribute(name, new URL(value, destination).href);
    }
  }
  const modules = [...page.querySelectorAll('script[type="module"][src]')].map(script => script.src);
  page.querySelectorAll('script').forEach(script => script.remove());
  const sources = [...page.head.querySelectorAll(sheetSelector)];
  const current = [...document.head.querySelectorAll(sheetSelector)].filter(link => !pendingSheets.has(link));
  const pending = [];
  const loading = new AbortController();
  let previous = -1;
  const links = sources.map(source => {
    const match = current.findIndex((link, i) => i > previous && link.href === source.href);
    if (match !== -1) {
      previous = match;
      return current[match];
    }
    const link = document.importNode(source, true);
    pendingSheets.add(link);
    pending.push(link);
    return link;
  });
  function discard() {
    loading.abort();
    for (const link of pending) link.remove();
    signal?.removeEventListener('abort', discard);
  }
  signal?.addEventListener('abort', discard, { once: true });
  // Start fetching destination modules alongside the styles. Evaluation still
  // happens in the router after the styles are ready and navigation is current.
  const moduleHints = modules.map(src => {
    const hint = document.createElement('link');
    hint.rel = 'modulepreload';
    hint.href = src;
    document.head.append(hint);
    return hint;
  });
  try {
    // Place each new link directly into its final cascade position. Moving it at
    // commit would make WebKit detach the already loaded CSSStyleSheet for a frame.
    await Promise.all(links.map((link, index) => {
      if (!pendingSheets.has(link)) return;
      const before = links.slice(index + 1).find(next => next.parentNode === document.head);
      return loadSheet(link, before ?? null, loading.signal);
    }));
    checkSignal(signal);
    const commit = () => {
      checkSignal(signal);
      signal?.removeEventListener('abort', discard);
      installSheets(links, sources);
      installMetadata(page.head);
      // The static site has no base element. The router temporarily pins the outgoing asset paths.
      document.head.querySelector('base[href]')?.remove();
      // Replace the portfolio content in place. Hosting controls and other
      // browser-provided elements attached to the body retain their state.
      const body = document.body;
      body.className = page.body.className;
      if (page.body.hasAttribute('data-project')) body.dataset.project = page.body.dataset.project;
      else delete body.dataset.project;
      body.querySelectorAll(pageContent).forEach(node => node.remove());
      body.prepend(...page.body.querySelectorAll(pageContent));
    };
    commit.modules = modules;
    return commit;
  } catch (error) {
    discard();
    throw error;
  } finally {
    for (const hint of moduleHints) hint.remove();
  }
}
