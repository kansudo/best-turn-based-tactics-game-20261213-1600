// audio.js — tiny WebAudio synth: no files, mutable. All sounds are oscillator blips.
let ctx = null, muted = false;
export const isMuted = () => muted;
export function toggleMute() { muted = !muted; return muted; }
function tone(freq, dur, type = 'square', vol = 0.05, slide = 0) {
  if (muted) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ctx.currentTime + dur);
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + dur);
  } catch (e) { /* audio is optional */ }
}
export const sfx = {
  select: () => tone(660, 0.07, 'sine'),
  move:   () => tone(330, 0.09, 'triangle', 0.04, 120),
  hit:    () => tone(180, 0.14, 'square', 0.07, -90),
  crit:   () => { tone(880, 0.18, 'square', 0.08, -400); },
  miss:   () => tone(500, 0.12, 'sine', 0.04, 300),
  heal:   () => { tone(523, 0.12, 'sine'); setTimeout(() => tone(784, 0.16, 'sine'), 90); },
  death:  () => tone(220, 0.35, 'sawtooth', 0.06, -160),
  turn:   () => tone(440, 0.12, 'triangle', 0.05),
  win:    () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.07), i * 130)),
  lose:   () => [392, 330, 262].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.07), i * 180)),
  coin:   () => tone(1175, 0.1, 'square', 0.04),
};
