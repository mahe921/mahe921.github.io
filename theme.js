// Resolve the palette before its styles and coin preview are painted.
(() => {
  const root = document.documentElement;
  const key = 'portfolio.home.theme';
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const lightChrome = themeColor.content;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const sweepDuration = 1350;
  const sweepCore = .40;
  function feather(t) {
    return 1 - t * t * (3 - 2 * t);
  }
  // The page, coin poster and live metal all use the same radial falloff.
  const stops = Array.from({length: 9}, (_, index) => {
    const t = index / 8;
    const position = 100 * (sweepCore + (1 - sweepCore) * t);
    return `rgb(0 0 0 / ${feather(t).toFixed(3)}) ${position.toFixed(1)}%`;
  });
  const sweepMask = `radial-gradient(closest-side, ${stops.join(', ')})`;
  root.style.setProperty('--sweep-mask', sweepMask);
  root.style.setProperty('--sweep-time', sweepDuration + 'ms');
  let toggle;
  let activeSweep = null;
  const departureKey = 'portfolio.projectDeparture';
  const routePath = pathname => pathname.replace(/\/(?:index\.html)?$/, '');
  const isProjectRoute = path => /^\/work\/[^/]+$/.test(path);
  let route = routePath(location.pathname);
  let wasCached = false;

  function returningFromProject(restored) {
    if (route !== '/work') return false;
    const activation = window.navigation?.activation;
    const from = activation?.from?.url;
    if (!from) {
      // A restored Work document keeps its original referrer. For history
      // traversal, prefer the page that actually departed in this tab.
      const traversing = restored || activation?.navigationType === 'traverse' ||
        performance.getEntriesByType('navigation')[0]?.type === 'back_forward';
      if (traversing || !document.referrer) {
        try {
          const departed = sessionStorage.getItem(departureKey);
          if (departed !== null) return departed === 'project';
        } catch { /* Use the referrer when storage is unavailable. */ }
      }
    }
    const previousURL = from || document.referrer;
    if (!previousURL) return false;
    const previous = new URL(previousURL);
    return previous.origin === location.origin && isProjectRoute(routePath(previous.pathname));
  }

  function setSweepOrigin(x, y) {
    const farthest = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const radius = Math.ceil(farthest / sweepCore);
    root.style.setProperty('--sweep-x', x + 'px');
    root.style.setProperty('--sweep-y', y + 'px');
    root.style.setProperty('--sweep-radius', radius + 'px');
    return radius;
  }

  // WebKit can suspend the outgoing page's animation clock while the next
  // document loads. Keep the gradient on the compositor at zero speed until
  // activation. Changing playbackRate synchronously needs no additional frame.
  const departureTracks = new Map();
  let departureLayer;
  let departure;
  let workReveal;
  function prepareDeparture() {
    if (!document.body || !Element.prototype.animate || reducedMotion.matches || departure) return;
    if (!departureLayer) {
      departureLayer = document.createElement('div');
      departureLayer.className = 'departure-layer';
      departureLayer.setAttribute('aria-hidden', 'true');
      document.body.append(departureLayer);
    }
    const farEdge = Math.hypot(innerWidth - 24, innerHeight - 24);
    // Both idle positions are clear: the outward ring fits inside a pixel
    // and the inward ring starts entirely beyond the farthest corner.
    const fullScale = farEdge / (96 * .47);
    const frames = [{transform: 'scale(.001)'}, {transform: 'scale(' + fullScale + ')'}];
    for (const direction of ['forward', 'return']) {
      const existing = departureTracks.get(direction);
      if (existing) {
        existing.effect.setKeyframes(frames);
        continue;
      }
      const wave = document.createElement('span');
      wave.className = 'departure-' + direction;
      departureLayer.append(wave);
      const track = wave.animate(frames, {
        duration: 1350, iterations: Infinity,
        direction: direction === 'return' ? 'reverse' : 'normal'
      });
      track.playbackRate = 0;
      departureTracks.set(direction, track);
    }
  }
  document.addEventListener('DOMContentLoaded', prepareDeparture, {once: true});
  window.addEventListener('resize', prepareDeparture);

  function clearDeparture() {
    clearTimeout(departure?.timeout);
    if (departure?.track) {
      departure.track.playbackRate = 0;
      departure.track.currentTime = 0;
    }
    departure = null;
    delete root.dataset.pageLeaving;
  }

  function isPageChange(url) {
    const path = routePath(url.pathname);
    return url.origin === location.origin &&
      (url.pathname !== location.pathname || url.search !== location.search) &&
      (path === '' || path === '/about' || path === '/work' || isProjectRoute(path));
  }

  function beginDeparture(url) {
    if (departure?.href === url.href) return;
    activeSweep?.finish();
    workReveal?.skipTransition();
    workReveal = null;
    clearDeparture();
    clearArrival();
    if (!departureLayer) prepareDeparture();
    const direction = isProjectRoute(route) && routePath(url.pathname) === '/work' ? 'return' : 'forward';
    const track = !reducedMotion.matches && departureTracks.get(direction);
    root.dataset.pageLeaving = direction;
    if (track) track.playbackRate = 1;
    departure = {
      href: url.href,
      started: performance.now(),
      track,
      // A canceled navigation on older browsers may emit no abort event.
      timeout: window.navigation || pendingWork ? null : setTimeout(clearDeparture, 60000)
    };
  }

  // iOS can hold a static screenshot during a native history traversal.
  // Within Work, keep this document live while the destination is fetched.
  // Each URL still opens independently as a full page on a direct visit.
  const workPath = url => {
    const path = routePath(url.pathname);
    return url.origin === location.origin && (path === '/work' || isProjectRoute(path));
  };
  const mobileWebKit = /AppleWebKit/.test(navigator.userAgent) &&
    (/iPhone|iPad|iPod/.test(navigator.userAgent) ||
      navigator.maxTouchPoints > 0 && /Macintosh/.test(navigator.userAgent));
  const workBrowsing = mobileWebKit && workPath(location);
  let shownURL = new URL(location.href);
  let entryId = history.state?.portfolioWorkEntry;
  const positions = new Map();
  let pendingWork;
  let pushedWorkEntry = false;
  const newEntryId = () => performance.timeOrigin + '-' + Math.random().toString(36).slice(2);
  if (workBrowsing) {
    entryId ||= newEntryId();
    history.replaceState({...history.state, portfolioWorkEntry: entryId}, '');
    history.scrollRestoration = 'manual';
  }

  function exitPendingWork() {
    if (!pendingWork) return;
    pendingWork.abort();
    pendingWork = null;
    document.querySelector('base[data-work-base]')?.remove();
    clearDeparture();
  }

  function positionWork(url, restore) {
    const position = restore && positions.get(entryId);
    if (position) window.scrollTo({...position, behavior: 'instant'});
    else {
      let anchor;
      try { anchor = document.getElementById(decodeURIComponent(url.hash.slice(1))); } catch {}
      if (anchor) anchor.scrollIntoView({behavior: 'instant'});
      else window.scrollTo({top: 0, left: 0, behavior: 'instant'});
    }
  }

  async function goToWorkPage(url, traverse) {
    const replacePending = !!pendingWork;
    exitPendingWork();
    positions.set(entryId, {left: scrollX, top: scrollY});
    const nextId = (traverse && history.state?.portfolioWorkEntry) || newEntryId();
    if (traverse && !history.state?.portfolioWorkEntry) {
      history.replaceState({...history.state, portfolioWorkEntry: nextId}, '');
    }
    if (traverse && url.pathname === shownURL.pathname && url.search === shownURL.search) {
      entryId = nextId;
      shownURL = url;
      positionWork(url, true);
      return;
    }
    const controller = new AbortController();
    const {signal} = controller;
    pendingWork = controller;
    pushedWorkEntry = !traverse;
    const base = document.createElement('base');
    base.dataset.workBase = '';
    base.href = shownURL.href;
    document.head.prepend(base);
    beginDeparture(url);
    const returning = root.dataset.pageLeaving === 'return';
    try {
      const html = fetch(url, {signal, mode: 'same-origin'}).then(response => {
        if (!response.ok || response.redirected || !response.headers.get('content-type')?.includes('text/html')) {
          throw Error('Open destination directly');
        }
        return response.text();
      });
      if (!traverse) {
        history[replacePending ? 'replaceState' : 'pushState']({portfolioWorkEntry: nextId}, '', url);
      }
      const [markup, {prepareWorkDocument}, lifecycle] = await Promise.all([
        html, import('./work-document.js'), import('./work-lifecycle.js')
      ]);
      const commit = await prepareWorkDocument(markup, url, signal);
      await Promise.all(commit.modules.map(src => import(src)));
      if (signal.aborted) return;

      function showPage(reveal) {
        if (signal.aborted) return;
        lifecycle.leaveWorkPage();
        clearDeparture();
        for (const track of departureTracks.values()) track.cancel();
        departureTracks.clear();
        departureLayer?.remove();
        departureLayer = null;
        commit();
        shownURL = url;
        route = routePath(url.pathname);
        entryId = nextId;
        pendingWork = null;
        applyTheme(readTheme());
        bindThemeControl();
        lifecycle.enterWorkPage();
        prepareDeparture();
        positionWork(url, traverse);
        const heading = document.querySelector('main h1, h1');
        if (heading) {
          heading.setAttribute('tabindex', '-1');
          heading.focus({preventScroll: true});
        }
        if (reveal) {
          setSweepOrigin(innerWidth - 24, 24);
          root.toggleAttribute('data-page-return', returning);
          root.dataset.pageReveal = reveal;
        }
      }
      if (reducedMotion.matches) showPage(null);
      else if (document.startViewTransition) {
        const transition = document.startViewTransition(() => showPage('native'));
        workReveal = transition;
        transition.ready.catch(() => {}); // A second tap can skip this reveal.
        transition.finished.then(() => {
          if (workReveal === transition) {
            workReveal = null;
            clearArrival();
          }
        }).catch(() => {});
        await transition.updateCallbackDone;
      } else showPage('fallback');
    } catch {
      if (signal.aborted) return;
      exitPendingWork();
      location.replace(url.href);
    }
  }

  if (workBrowsing) {
    window.addEventListener('popstate', () => {
      const url = new URL(location.href);
      if (workPath(url)) goToWorkPage(url, true);
    });
    window.addEventListener('hashchange', () => {
      if (pendingWork) return;
      shownURL = new URL(location.href);
      entryId = history.state?.portfolioWorkEntry || newEntryId();
      if (!history.state?.portfolioWorkEntry) {
        history.replaceState({...history.state, portfolioWorkEntry: entryId}, '');
      }
    });
  }

  // Start feedback on activation. Modified clicks, downloads and chapter
  // anchors keep their normal browser behavior.
  window.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('a[href]');
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    const url = new URL(link.getAttribute('href'), document.baseURI);
    if (workBrowsing && workPath(url)) {
      if (pendingWork && url.href === location.href) {
        event.preventDefault();
        return;
      }
      if (isPageChange(url)) {
        event.preventDefault();
        goToWorkPage(url, false);
        return;
      }
    }
    if (!isPageChange(url)) return;
    if (departure?.href === url.href && performance.now() - departure.started < 600) {
      event.preventDefault();
      return;
    }
    beginDeparture(url);
    if (mobileWebKit && !reducedMotion.matches) {
      // Give WebKit a composited frame before a full document navigation.
      // The outgoing gradient starts on the tap itself.
      event.preventDefault();
      const action = departure;
      let handedOff = false;
      function followLink() {
        if (handedOff || departure !== action) return;
        handedOff = true;
        location.assign(url.href);
      }
      requestAnimationFrame(() => requestAnimationFrame(followLink));
      setTimeout(followLink, 100); // Frames may stop if the tab is backgrounded.
    }
  });

  window.navigation?.addEventListener('navigate', event => {
    const url = new URL(event.destination.url);
    if (workBrowsing && workPath(url) && (pendingWork || event.destination.sameDocument)) return;
    if (event.defaultPrevented || event.navigationType === 'reload' || event.downloadRequest != null ||
        event.formData || !isPageChange(url)) return;
    beginDeparture(url);
    const pending = departure;
    event.signal.addEventListener('abort', () => {
      if (departure === pending) clearDeparture();
    }, {once: true});
  });
  window.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (pendingWork) {
      exitPendingWork();
      if (pushedWorkEntry) history.back();
      else history.replaceState({...history.state, portfolioWorkEntry: entryId}, '', shownURL);
    } else clearDeparture();
  });

  // Native navigation preserves fragment landings, history and scroll restoration.
  // On browsers without a shared snapshot, reveal the destination from a themed surface.
  function revealArrival(transition, restored = false) {
    // The browser can discard a cross-page snapshot during a long load.
    transition?.ready.catch(() => {});
    if (reducedMotion.matches) {
      transition?.skipTransition();
      return;
    }
    if (!transition && !restored) {
      const entry = performance.getEntriesByType('navigation')[0];
      if (entry?.type === 'reload') return;
      if (entry?.type !== 'back_forward') {
        if (!document.referrer) return;
        const from = new URL(document.referrer);
        if (from.origin !== location.origin ||
            (from.pathname === location.pathname && from.search === location.search)) return;
      }
    }
    // The upper-right origin stays in view even when arriving at a deep link.
    setSweepOrigin(innerWidth - 24, 24);
    root.toggleAttribute('data-page-return', returningFromProject(restored));
    root.dataset.pageReveal = transition ? 'native' : 'fallback';
    if (transition) transition.finished.then(clearArrival, clearArrival);
  }

  function clearArrival() {
    delete root.dataset.pageReveal;
    delete root.dataset.pageReturn;
  }
  if ('onpagereveal' in window) {
    window.addEventListener('pagereveal', event => revealArrival(event.viewTransition, wasCached));
  } else {
    revealArrival(null);
    window.addEventListener('pageshow', event => {
      if (event.persisted) revealArrival(null, true);
    });
  }
  root.addEventListener('animationend', event => {
    if (root.dataset.pageReveal === 'fallback' && event.target === root && event.pseudoElement === '::after') clearArrival();
  });
  window.addEventListener('pagehide', event => {
    exitPendingWork();
    clearDeparture();
    wasCached = event.persisted;
    try {
      sessionStorage.setItem(departureKey, isProjectRoute(route) ? 'project' : 'other');
    } catch { /* Navigation and the fade remain available without storage. */ }
    clearArrival();
  });

  function readTheme() {
    const preview = new URLSearchParams(location.search).get('coins');
    if (preview === 'colourful') return 'dark';
    if (preview === 'silver') return 'light';
    try {
      return localStorage.getItem(key) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  }

  function applyTheme(theme, sweep = null) {
    const changed = root.dataset.theme !== theme;
    const dark = theme === 'dark';
    root.dataset.theme = theme;
    themeColor.content = dark ? (themeColor.dataset.dark || '#181917') : (themeColor.dataset.light || lightChrome);
    if (changed) window.dispatchEvent(new CustomEvent('portfolio:themechange', {detail: {sweep}}));
  }

  let requestedTheme = readTheme();
  applyTheme(requestedTheme);

  function syncControl() {
    if (!toggle) return;
    const dark = requestedTheme === 'dark';
    toggle.setAttribute('aria-pressed', String(dark));
    toggle.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
  }

  function showRequestedTheme(animate) {
    syncControl();
    if (activeSweep) {
      if (!animate || reducedMotion.matches || document.hidden) activeSweep.finish();
      else activeSweep.aim();
      return;
    }
    if (root.dataset.theme === requestedTheme) return;
    const theme = requestedTheme;
    if (!animate || reducedMotion.matches || document.hidden) {
      applyTheme(theme);
      return;
    }

    const button = toggle.getBoundingClientRect();
    const x = button.left + button.width / 2;
    const y = button.top + button.height / 2;
    clearArrival();
    const radius = setSweepOrigin(x, y);
    const wash = document.createElement('div');
    wash.className = 'theme-wash';
    wash.setAttribute('aria-hidden', 'true');
    document.body.append(wash);
    root.dataset.themeSweep = theme;

    const poster = document.querySelector('.skill-fallback');
    function locatePoster() {
      // The hidden poster occupies the same origin as its stage once WebGL is ready.
      const rect = (poster.hidden ? poster.parentElement : poster).getBoundingClientRect();
      root.style.setProperty('--sweep-stage-left', rect.left + 'px');
      root.style.setProperty('--sweep-stage-top', rect.top + 'px');
    }
    if (poster) {
      locatePoster();
      window.addEventListener('scroll', locatePoster, {passive: true});
      window.addEventListener('resize', locatePoster);
    }

    const expands = theme === 'dark';
    const maskPseudo = expands ? '::view-transition-new(root)' : '::view-transition-old(root)';
    let nativeTransition;
    let nativeReady = false;
    let complete = false;
    let tracks = [];
    let posterObserver;
    let clock;
    let rate = 0;
    const sweep = {
      x, y,
      radiusAt() {
        if (complete) return requestedTheme === 'dark' ? radius : 0;
        // Sample the visible CSS mask once per coin frame. Native captures can
        // take longer on a busy device, so a separate animation clock can drift.
        if (nativeReady) {
          const size = parseFloat(getComputedStyle(root, maskPseudo).maskSize);
          if (Number.isFinite(size)) return size / 2;
        }
        const size = parseFloat(getComputedStyle(wash, '::before').maskSize);
        return Number.isFinite(size) ? size / 2 : (expands ? 0 : radius);
      },
      coverageAt(distance, currentRadius) {
        if (currentRadius <= 0) return 0;
        const t = (distance / currentRadius - sweepCore) / (1 - sweepCore);
        return feather(Math.max(0, Math.min(1, t)));
      }
    };
    function commit() {
      if (complete) return;
      root.classList.add('theme-sweep-playing');
      window.portfolioThemeSweep = sweep;
      applyTheme(theme, sweep);
    }
    function sweepTracks() {
      return document.getAnimations().filter(track =>
        track.animationName === 'theme-sweep' || track.animationName === 'theme-header-fade');
    }
    function playAt(track, time) {
      track.playbackRate = rate;
      track.currentTime = time;
      track.play();
    }
    function aim() {
      // The native image pair stays fixed until the endpoint. Playing its mask
      // backwards reveals the original page from the exact same radius.
      if (!clock || complete) return;
      const nextRate = requestedTheme === theme ? 1 : -1;
      if (rate === nextRate) return;
      const time = Math.max(0, Math.min(sweepDuration, Number(clock.currentTime)));
      if ((time <= 0 && nextRate < 0) || (time >= sweepDuration && nextRate > 0)) {
        finish();
        return;
      }
      rate = nextRate;
      if (!nativeTransition) applyTheme(requestedTheme, sweep);
      for (const track of tracks) playAt(track, time);
    }
    function beginPlayback() {
      if (complete) return;
      tracks = sweepTracks();
      clock = wash.getAnimations({subtree: true}).find(track => track.animationName === 'theme-sweep');
      if (!clock) {
        finish();
        return;
      }
      if (poster) {
        // If WebGL becomes unavailable, its replacement poster joins mid-sweep.
        posterObserver = new MutationObserver(() => {
          if (complete) return;
          const current = sweepTracks();
          for (const track of current) {
            if (!tracks.includes(track)) playAt(track, clock.currentTime);
          }
          tracks = current;
        });
        posterObserver.observe(poster, {attributes: true, attributeFilter: ['hidden']});
      }
      aim();
      if (!complete) clock.finished.then(finish, () => {});
    }
    function finish() {
      if (complete) return;
      complete = true;
      posterObserver?.disconnect();
      activeSweep = null;
      window.portfolioThemeSweep = null;
      applyTheme(requestedTheme);
      window.dispatchEvent(new Event('portfolio:themesweepend'));
      nativeTransition?.skipTransition();
      if (poster) {
        window.removeEventListener('scroll', locatePoster);
        window.removeEventListener('resize', locatePoster);
      }
      wash.remove();
      root.classList.remove('theme-sweep-playing', 'theme-sweep-fallback');
      delete root.dataset.themeSweep;
    }
    activeSweep = {aim, finish};
    if (!document.getAnimations) {
      finish();
    } else if (document.startViewTransition && CSS.supports('mask-image', 'radial-gradient(black, transparent)')) {
      nativeTransition = document.startViewTransition(commit);
      nativeTransition.ready.then(() => {
        nativeReady = true;
        beginPlayback();
      }, finish);
      nativeTransition.finished.then(finish, finish);
    } else {
      root.classList.add('theme-sweep-fallback');
      commit();
      beginPlayback();
    }
  }

  function restoreTheme() {
    requestedTheme = readTheme();
    showRequestedTheme(false);
  }
  function switchTheme() {
    requestedTheme = requestedTheme === 'light' ? 'dark' : 'light';
    try { localStorage.setItem(key, requestedTheme); } catch { /* Use this visit's choice. */ }
    const url = new URL(location.href);
    if (['silver', 'colourful'].includes(url.searchParams.get('coins'))) {
      url.searchParams.delete('coins');
      history.replaceState(history.state, '', url);
    }
    showRequestedTheme(true);
  }
  function bindThemeControl() {
    toggle = document.getElementById('theme-toggle');
    syncControl();
    toggle.hidden = false;
    toggle.addEventListener('click', switchTheme);
  }
  document.addEventListener('DOMContentLoaded', () => {
    bindThemeControl();
    // Native snapshots can retarget a tap to the document during the reveal.
    document.addEventListener('click', event => {
      if (!activeSweep || event.target !== root || !event.detail) return;
      const bounds = toggle.getBoundingClientRect();
      if (event.clientX >= bounds.left && event.clientX < bounds.right &&
          event.clientY >= bounds.top && event.clientY < bounds.bottom) {
        toggle.focus({preventScroll: true});
        switchTheme();
      }
    });
  }, { once: true });
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) restoreTheme();
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      restoreTheme();
      if (workBrowsing && (shownURL.pathname !== location.pathname || shownURL.search !== location.search)) {
        goToWorkPage(new URL(location.href), true);
      }
    }
  });
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) {
      clearArrival();
      clearDeparture();
      activeSweep?.finish();
    } else prepareDeparture();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) activeSweep?.finish();
  });
})();
