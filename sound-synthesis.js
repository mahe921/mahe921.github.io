// Original, short material-inspired cues. No downloaded audio or repeating soundtrack.
export function createCueSamples(sampleRate, kind, variant = 0) {
  const durations = { hover: .065, click: .095, open: .15, close: .12, enable: .24, coin: .22 };
  const duration = durations[kind] || durations.click;
  const data = new Float32Array(Math.ceil(sampleRate * duration));
  const pitch = [.94, .98, 1, 1.035, 1.07][variant % 5];
  const metalPitch = [.994, 1.003, 1, 1.008, .997][variant % 5];
  let seed = 137 + variant * 43, filteredNoise = 0;
  const partial = (t, hz, decay) => Math.sin(2 * Math.PI * hz * t) * Math.exp(-t / decay);
  for (let i = 0; i < data.length; i++) {
    const t = i / sampleRate;
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    filteredNoise += .18 * (noise - filteredNoise);
    let value;
    if (kind === 'hover') {
      // A dry, light touch: mostly contact texture, with almost no pitched tail.
      value = .10 * partial(t, 570 * pitch, .0055)
        + .035 * partial(t, 1190 * pitch, .003)
        + .17 * filteredNoise * Math.exp(-t / .005);
    } else if (kind === 'coin') {
      // A soft contact impulse excites damped, inharmonic metal modes. Closely
      // spaced modes add a little natural beating; upper modes die away first.
      const contact = .16 * filteredNoise * Math.exp(-t / .0028)
        + .13 * partial(t, 340, .006);
      const ring = .10 * partial(t, 1687 * metalPitch, .032)
        + .028 * partial(t, 1721 * metalPitch, .026)
        + .043 * partial(t, 2983 * metalPitch, .017)
        + .016 * partial(t, 4729 * metalPitch, .008);
      value = contact + ring;
    } else if (kind === 'enable') {
      const second = Math.max(0, t - .045);
      value = .19 * partial(t, 660, .046)
        + (t > .045 ? .14 * partial(second, 880, .052) * Math.min(1, second / .003) : 0);
    } else if (kind === 'open' || kind === 'close') {
      const opening = kind === 'open';
      value = .24 * filteredNoise * Math.exp(-t / .023)
        + .18 * partial(t, opening ? 370 : 290, .026)
        + .045 * partial(t, opening ? 740 : 580, .018);
    } else {
      // Selection has a rounder, lower body than hover, without a sharp snap.
      value = .26 * partial(t, 210, .012) + .075 * partial(t, 790, .005)
        + .16 * filteredNoise * Math.exp(-t / .006);
    }
    // Rounded attacks and silent boundaries eliminate digital clicks at start/stop.
    const attack = Math.min(1, t / .0015);
    const release = Math.min(1, (data.length - 1 - i) / (sampleRate * .012));
    data[i] = value * attack * release;
  }
  return data;
}
