import { onWorkPage } from './work-lifecycle.js';

export function mount(signal) {
  const video = document.getElementById('sani-logo-loop');
  const emblems = document.getElementById('logo-motion');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let inView = false;
  let emblemInView = false;

  function updatePlayback() {
    if (signal.aborted) return;
    if (emblems) {
      const run = emblemInView && !document.hidden && !reducedMotion.matches;
      emblems.style.setProperty('--sani-emblem-playback', run ? 'running' : 'paused');
    }

    if (reducedMotion.matches) {
      video.pause();
      // Restore the finished wordmark poster when the visitor turns motion off.
      if (video.readyState !== HTMLMediaElement.HAVE_NOTHING) video.load();
    } else if (inView && !document.hidden) {
      video.play().catch(() => {}); // Keep the poster if the browser blocks autoplay.
    } else {
      video.pause();
    }
  }

  let visibility;
  if ('IntersectionObserver' in window) {
    visibility = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.target === video) inView = entry.isIntersecting;
        else emblemInView = entry.isIntersecting;
      }
      updatePlayback();
    });
    visibility.observe(video);
    if (emblems) visibility.observe(emblems);
  } else {
    inView = true;
    emblemInView = true;
  }
  updatePlayback();
  reducedMotion.addEventListener('change', updatePlayback, { signal });
  document.addEventListener('visibilitychange', updatePlayback, { signal });
  signal.addEventListener('abort', () => {
    visibility?.disconnect();
    video.pause();
    emblems?.style.setProperty('--sani-emblem-playback', 'paused');
  }, { once: true });
}

onWorkPage(mount, '#sani-logo-loop');
