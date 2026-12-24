// Aurelia Vale — tiny WebAudio synth: footsteps of the score, quest chimes, combat thuds.
let ctx = null, master = null;
export function unlockAudio() {
  if (ctx) { ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0.16; master.connect(ctx.destination); } catch { ctx = null; }
}
function tone(freq, dur, type = "sine", vol = 1, slide = 0) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur);
}
export const sfx = {
  swing: () => tone(620, 0.12, "triangle", 0.5, -380),
  hit: () => tone(160, 0.14, "square", 0.7, -70),
  coin: () => { tone(988, 0.09, "sine", 0.6); setTimeout(() => tone(1319, 0.14, "sine", 0.6), 60); },
  quest: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.24, "triangle", 0.8), i * 110)),
  levelup: () => [392, 523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.3, "sine", 0.8), i * 90)),
  mount: () => tone(330, 0.2, "triangle", 0.7, 220),
  hurt: () => tone(220, 0.16, "sawtooth", 0.5, -110),
  gate: () => { tone(784, 0.16, "triangle", 0.8); setTimeout(() => tone(1175, 0.22, "triangle", 0.8), 90); },
};
let musicTimer = 0;
export function tickMusic(dt, regionId) {
  if (!ctx) return;
  musicTimer -= dt;
  if (musicTimer > 0) return;
  musicTimer = 2.4;
  const scales = { brambleford:[262,330,392,494], verdant:[294,370,440,554], sunspill:[330,415,494,659], amber:[311,392,466,587], frostveil:[349,440,523,698], emberfall:[233,311,370,466] };
  const scale = scales[regionId] || scales.brambleford;
  const note = scale[Math.floor(Math.random() * scale.length)];
  tone(note, 2.2, "sine", 0.22); tone(note / 2, 2.4, "triangle", 0.16);
}
