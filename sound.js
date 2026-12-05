import { createCueSamples } from './sound-synthesis.js?v=2';
import { onWorkPage } from './work-lifecycle.js';

const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const selector = 'a[href], button, summary, [role="button"], [role="tab"]';
let soundButton;
let muted = false;

function syncSoundButton() {
  soundButton?.setAttribute('aria-pressed', String(!muted));
  soundButton?.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
  const label = soundButton?.querySelector('.sound-label');
  if (label) label.textContent = muted ? 'Sound off' : 'Sound on';
}

function setMuted(value) {
  muted = value;
  if (muted) stopVoices();
  if (master) master.gain.value = muted ? 0 : cueGain;
  syncSoundButton();
}

function restoreSoundPreference() {
  try { setMuted(localStorage.getItem('mv-sound') === 'off'); } catch {}
}

const cueGain = .35 * .35;
let context, master;
let hoverTimer, hoverTarget, variation = 0, lastHover = -Infinity, lastPress = -Infinity;
let pointerActivation = null;
let firstClick = true;
const buffers = new Map(), voices = new Set();

function cancelHover() {
  clearTimeout(hoverTimer);
  hoverTarget = null;
}

function stopVoices() {
  cancelHover();
  for (const voice of voices) {
    try { voice.stop(); } catch {}
    voice.disconnect();
  }
  voices.clear();
}

// Try playback on load. A trusted click can resume a browser-blocked context.
// Hover never queues audio while the browser is waiting for permission to play.
function unlock() {
  if (muted || document.hidden) return Promise.resolve(false);
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return Promise.resolve(false);
    if (!context) {
      context = new Audio({ latencyHint: 'interactive' });
      master = context.createGain();
      master.gain.value = cueGain;
      master.connect(context.destination);
    }
    if (context.state === 'running') return Promise.resolve(true);
    return context.resume().then(() => context.state === 'running').catch(() => false);
  } catch { return Promise.resolve(false); }
}

function play(kind, pan = 0, { throttleHover = true } = {}) {
  if (muted || document.hidden || context?.state !== 'running') return;
  const now = performance.now();
  const isHover = kind === 'hover' || kind === 'coin';
  if (isHover && throttleHover && (now - lastHover < 130 || (lastHover !== -Infinity && now - lastPress < 160))) return;
  if (!isHover && now - lastPress < 65) return;
  if (isHover) lastHover = now;
  else { lastPress = now; cancelHover(); }
  // Tiny variations make repeated taps feel physical, without a melodic sequence.
  const index = isHover ? (variation++ % 5) : 0;
  const key = `${kind}-${index}`;
  if (!buffers.has(key)) {
    const samples = createCueSamples(context.sampleRate, kind, index);
    const buffer = context.createBuffer(1, samples.length, context.sampleRate);
    buffer.copyToChannel(samples, 0);
    buffers.set(key, buffer);
  }
  while (voices.size >= 3) {
    const oldest = voices.values().next().value;
    oldest.stop();
    oldest.disconnect();
    voices.delete(oldest);
  }
  const voice = context.createBufferSource();
  voice.buffer = buffers.get(key);
  const stereo = context.createStereoPanner?.();
  if (stereo) {
    stereo.pan.value = Math.max(-.18, Math.min(.18, pan * .18));
    voice.connect(stereo);
    stereo.connect(master);
  } else voice.connect(master);
  voices.add(voice);
  voice.onended = () => { voices.delete(voice); voice.disconnect(); stereo?.disconnect(); };
  voice.start();
}

function activate(kind) {
  const requested = performance.now();
  unlock().then(ready => {
    // Never replay an old click after a delayed resume.
    if (ready && performance.now() - requested < 250) play(kind);
  });
}

function controlFor(target) {
  const control = target instanceof Element ? target.closest(selector) : null;
  if (!control || control.matches(':disabled, [aria-disabled="true"]')
    || control.closest('[inert], .sound-toggle--header')) return null;
  return control;
}

function pressKind(control) {
  if (control.matches('.menu-toggle')) return control.closest('details').open ? 'close' : 'open';
  return 'click';
}

document.addEventListener('pointerover', event => {
  if (!event.isTrusted || event.pointerType !== 'mouse' || !(event.target instanceof Element)) return;
  // The note replaces the logo under the pointer when the card opens.
  // Treat both faces (including the project link) as a single hover surface.
  const card = event.target.closest('.client-card');
  if (card) {
    if (card.contains(event.relatedTarget) || card.closest('[inert]')) return;
    cancelHover();
    play('hover', event.clientX / innerWidth * 2 - 1, { throttleHover: false });
    return;
  }
  if (!finePointer.matches) return;
  // Treat the entire project as one hover target, including its image and copy.
  // Moving between children or cycling preview images must not retrigger a cue.
  const project = event.target.closest('.story, .work-card');
  const control = project?.closest('[inert]') ? null : project || controlFor(event.target);
  if (!control || control.contains(event.relatedTarget)) return;
  cancelHover();
  hoverTarget = control;
  hoverTimer = setTimeout(() => {
    if (hoverTarget === control) play('hover', event.clientX / innerWidth * 2 - 1);
  }, 45);
}, { passive: true });
document.addEventListener('pointerout', event => {
  if (hoverTarget && !hoverTarget.contains(event.relatedTarget)) cancelHover();
}, { passive: true });

document.addEventListener('pointerdown', event => {
  cancelHover();
  pointerActivation = null;
  if (!event.isTrusted || event.button !== 0 || event.pointerType !== 'mouse') return;
  if (context?.state !== 'running') {
    // Begin resuming on the press so the following click can sound immediately.
    unlock();
    return;
  }
  const control = controlFor(event.target);
  if (!control) return;
  pointerActivation = { control, at: performance.now() };
  activate(pressKind(control));
}, { capture: true, passive: true });

document.addEventListener('click', event => {
  if (!event.isTrusted || document.hidden) return;
  const isFirstClick = firstClick;
  firstClick = false;
  if (soundButton?.contains(event.target)) {
    setMuted(!muted);
    try { localStorage.setItem('mv-sound', muted ? 'off' : 'on'); } catch {}
    if (!muted) activate('enable');
    return;
  }
  // The canvas picks the tapped coin and requests its own cue.
  if (event.target.id === 'skill-coins') {
    unlock();
    return;
  }
  const control = controlFor(event.target);
  // A click on empty space can also resume sound after returning to this tab.
  if (!control) {
    if (isFirstClick) activate('click');
    else unlock();
    return;
  }
  const alreadyPlayed = pointerActivation?.control === control && performance.now() - pointerActivation.at < 700;
  pointerActivation = null;
  if (!alreadyPlayed) activate(pressKind(control)); // Touch and keyboard activation.
}, { capture: true });

document.addEventListener('portfolio:coin-tap', event => {
  if (muted || document.hidden) return;
  const stage = event.target;
  const skill = stage.dataset.hoveredSkill;
  const ring = () => play('coin', event.detail.pan, { throttleHover: false });
  if (context?.state === 'running') ring();
  else unlock().then(ready => {
    if (ready && stage.dataset.hoveredSkill === skill) ring();
  });
});

// Desktop hover only rings when the pointer moves onto a new coin.
document.addEventListener('portfolio:coin-hover', event => {
  if (muted || !finePointer.matches) return;
  const pan = event.detail?.pan || 0;
  if (context?.state === 'running') {
    play('coin', pan);
    return;
  }
  const stage = event.target;
  const skill = stage.dataset.hoveredSkill;
  const started = performance.now();
  if (!context || !skill) return;
  const onReady = () => {
    if (context.state === 'running' && stage.dataset.hoveredSkill === skill && firstClick && performance.now() - started < 250) play('coin', pan);
  };
  context.addEventListener('statechange', onReady, { once: true });
  setTimeout(() => context.removeEventListener('statechange', onReady), 250);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { stopVoices(); context?.suspend().catch(() => {}); }
  else unlock();
});
addEventListener('blur', stopVoices);
addEventListener('pagehide', stopVoices);
addEventListener('scroll', cancelHover, { passive: true });
addEventListener('storage', event => {
  if (event.key === 'mv-sound' || event.key === null) restoreSoundPreference();
});
addEventListener('pageshow', restoreSoundPreference);
restoreSoundPreference();
onWorkPage(signal => {
  soundButton = document.querySelector('.sound-toggle--header');
  syncSoundButton();
  signal.addEventListener('abort', () => {
    cancelHover();
    pointerActivation = null;
    soundButton = null;
  }, {once:true});
});
unlock();
