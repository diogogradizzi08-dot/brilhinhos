// Brilhinhos — sons fofinhos feitos na hora (sem arquivos) e uma caixinha de música.
let ctx = null, master = null, musicGain = null, musicOn = true, sfxOn = true, musicTimer = 0;
function ac() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.gain.value = 0.12; musicGain.connect(master);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, t0, dur, { type = 'sine', vol = 0.3, slide = 0, out = null } = {}) {
  const c = ac(); const o = c.createOscillator(); const g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(out || master); o.start(t0); o.stop(t0 + dur + 0.02);
}
function noise(t0, dur, vol, cutoff) {
  const c = ac(); const len = Math.floor(c.sampleRate * dur); const buf = c.createBuffer(1, len, c.sampleRate); const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
  const src = c.createBufferSource(); src.buffer = buf; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff;
  const g = c.createGain(); g.gain.value = vol; src.connect(f); f.connect(g); g.connect(master); src.start(t0);
}
const N = (n) => 440 * Math.pow(2, (n - 69) / 12);
export const SFX = {
  tap() { const t = ac().currentTime; tone(880, t, 0.08, { type: 'triangle', vol: 0.18 }); },
  pop() { const t = ac().currentTime; tone(600, t, 0.12, { vol: 0.3, slide: 2.2 }); },
  drop() { const t = ac().currentTime; tone(1200, t, 0.18, { vol: 0.2, slide: 0.4 }); tone(300, t + 0.12, 0.15, { type: 'triangle', vol: 0.25, slide: 1.6 }); },
  splash() { const t = ac().currentTime; for (let i = 0; i < 5; i++) tone(500 + Math.random() * 900, t + i * 0.025, 0.1, { vol: 0.08 }); },
  stir() { const t = ac().currentTime; tone(N(72 + Math.floor(Math.random() * 12)), t, 0.25, { type: 'sine', vol: 0.1 }); },
  collect() { const t = ac().currentTime; tone(N(84), t, 0.1, { type: 'triangle', vol: 0.2 }); tone(N(91), t + 0.07, 0.16, { type: 'triangle', vol: 0.2 }); },
  coin() { const t = ac().currentTime; tone(N(88), t, 0.08, { type: 'square', vol: 0.06 }); tone(N(95), t + 0.06, 0.18, { type: 'square', vol: 0.06 }); },
  wobble() { const t = ac().currentTime; tone(300, t, 0.15, { type: 'triangle', vol: 0.25, slide: 1.5 }); },
  hatch(level = 1) {
    const t = ac().currentTime; const seq = [72, 76, 79, 84, 88, 91].slice(0, 3 + Math.min(3, level));
    seq.forEach((n, i) => tone(N(n), t + i * 0.09, 0.4, { type: 'triangle', vol: 0.22 }));
    if (level >= 3) seq.forEach((n, i) => tone(N(n + 12), t + 0.6 + i * 0.07, 0.3, { vol: 0.12 }));
  },
  fanfare() { const t = ac().currentTime; [[72, 0], [76, 0.12], [79, 0.24], [84, 0.36], [79, 0.55], [84, 0.68]].forEach(([n, d]) => { tone(N(n), t + d, 0.35, { type: 'triangle', vol: 0.22 }); tone(N(n - 12), t + d, 0.35, { vol: 0.1 }); }); },
  sad() { const t = ac().currentTime; tone(N(67), t, 0.2, { type: 'triangle', vol: 0.15 }); tone(N(64), t + 0.18, 0.3, { type: 'triangle', vol: 0.15 }); },
  anvil(n = 1) { // martelada metálica
    const c = ac(), t = c.currentTime;
    [1, 2.76, 5.4, 8.93].forEach((m, i) => tone(520 * m * (1 + n * 0.02), t, 0.6 - i * 0.1, { type: 'sine', vol: 0.18 / (i + 1) }));
    noise(t, 0.08, 0.35, 2500);
  },
  thunder() { // trovão: ruído grave que rola
    const c = ac(), t = c.currentTime; noise(t, 1.6, 0.7, 400); noise(t + 0.05, 0.25, 0.5, 3000);
  },
  heart() { const t = ac().currentTime; tone(N(79), t, 0.12, { vol: 0.2 }); tone(N(83), t + 0.1, 0.2, { vol: 0.2 }); },
  // ---------- batalha (rodada 20) ----------
  whoosh() { const t = ac().currentTime; noise(t, 0.22, 0.25, 1800); tone(260, t, 0.2, { type: 'triangle', vol: 0.1, slide: 2.4 }); },
  hit() { const t = ac().currentTime; tone(180, t, 0.16, { type: 'square', vol: 0.18, slide: 0.45 }); noise(t, 0.1, 0.5, 1400); },
  superhit() { const t = ac().currentTime; tone(150, t, 0.22, { type: 'square', vol: 0.22, slide: 0.4 }); noise(t, 0.16, 0.6, 2200); tone(N(84), t + 0.08, 0.12, { type: 'triangle', vol: 0.12 }); },
  // fome: a barriguinha ronca (grave e tremido); sede: um "plic" pedindo água
  fome() { const t = ac().currentTime; tone(110, t, 0.35, { type: 'triangle', vol: 0.22, slide: 0.8 }); tone(95, t + 0.28, 0.4, { type: 'triangle', vol: 0.2, slide: 1.25 }); tone(N(79), t + 0.75, 0.14, { type: 'sine', vol: 0.12, slide: 0.85 }); },
  sede() { const t = ac().currentTime; tone(N(86), t, 0.1, { vol: 0.14, slide: 0.7 }); tone(N(81), t + 0.12, 0.16, { vol: 0.12, slide: 0.7 }); },
  dodge() { const t = ac().currentTime; tone(520, t, 0.16, { type: 'triangle', vol: 0.22, slide: 2.4 }); noise(t, 0.18, 0.2, 2600); },
  // tomar dano: um "plim" de sino (o forte toca mais alto e com um segundo sino)
  bell(forte = false) { const t = ac().currentTime; const f = forte ? N(88) : N(84); [1, 2.76, 5.4].forEach((m, i) => tone(f * m, t, (0.9 - i * 0.25) * (forte ? 1.2 : 1), { type: 'sine', vol: (forte ? 0.24 : 0.18) / (i + 1) })); if (forte) [1, 2.76].forEach((m, i) => tone(N(91) * m, t + 0.12, 0.7 - i * 0.2, { type: 'sine', vol: 0.14 / (i + 1) })); },
  ouch() { const t = ac().currentTime; tone(N(81), t, 0.09, { type: 'triangle', vol: 0.22 }); tone(N(74), t + 0.08, 0.18, { type: 'triangle', vol: 0.2, slide: 0.8 }); },
  disc() { const t = ac().currentTime; for (let i = 0; i < 6; i++) tone(N(84 + i * 2), t + i * 0.05, 0.12, { type: 'sine', vol: 0.1 }); },
  catch() { const t = ac().currentTime; [79, 83, 86, 91].forEach((n, i) => tone(N(n), t + i * 0.08, 0.3, { type: 'triangle', vol: 0.2 })); },
};
export function play(name, ...a) { if (!sfxOn) return; try { SFX[name]?.(...a); } catch {} }
export function setSfx(v) { sfxOn = v; }

// três músicas de fundo (feitas na hora, sem arquivos); a escolhida fica salva
export const TRACKS = [
  { id: 'caixinha', nome: 'Caixinha de música', icone: '🎐', desc: 'Calminha, para explorar' },
  { id: 'fazenda', nome: 'Festa na fazenda', icone: '🪕', desc: 'Alegre e saltitante' },
  { id: 'estrelas', nome: 'Noite estrelada', icone: '🌙', desc: 'Suave, para relaxar' },
];
let track = 0;
const SONGS = [
  { beat: 0.42, mel: [72, 76, 79, 81, 79, 76, 74, 76, 72, 74, 76, 79, 76, 74, 72, 67], bass: [48, 48, 55, 55, 52, 52, 55, 55], melType: 'sine', bassType: 'triangle', len: 1.6 },
  { beat: 0.26, mel: [67, 72, 76, 72, 74, 77, 81, 77, 76, 72, 79, 76, 74, 71, 72, null, 69, 72, 77, 72, 76, 79, 84, 79, 81, 77, 74, 77, 76, 74, 72, null], bass: [48, 55, 52, 55, 50, 57, 53, 57, 48, 55, 52, 55, 43, 50, 47, 50], melType: 'triangle', bassType: 'square', len: 0.8, bassVol: 0.14, chime: true },
  { beat: 0.62, mel: [76, null, 79, 77, 76, null, 72, 74, 71, null, 74, 72, 69, null, 67, null], bass: [45, 52, 41, 48, 43, 50, 40, 47], melType: 'sine', bassType: 'sine', len: 2.4, pad: [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59]] },
];
export function setMusic(v) {
  musicOn = v;
  if (!v) { clearTimeout(musicTimer); return; }
  startMusic();
}
export function setTrack(i) { track = Math.max(0, Math.min(SONGS.length - 1, i | 0)); if (musicOn) { clearTimeout(musicTimer); try { musicGain.gain.setTargetAtTime(0.0001, ac().currentTime, 0.05); setTimeout(() => { musicGain.gain.setTargetAtTime(0.12, ac().currentTime, 0.2); startMusic(); }, 220); } catch { startMusic(); } } }
export const currentTrack = () => track;
function startMusic() {
  if (!musicOn) return;
  clearTimeout(musicTimer);
  const c = ac(); const S = SONGS[track]; const beat = S.beat; const t0 = c.currentTime + 0.1;
  S.mel.forEach((n, i) => { if (n != null && Math.random() < 0.95) tone(N(n), t0 + i * beat, beat * S.len, { type: S.melType, vol: 0.5, out: musicGain }); });
  const bstep = (S.mel.length * beat) / S.bass.length;
  S.bass.forEach((n, i) => tone(N(n), t0 + i * bstep, bstep * 1.05, { type: S.bassType, vol: S.bassVol ?? 0.35, out: musicGain }));
  if (S.chime) for (let i = 0; i < S.mel.length; i += 4) tone(N(96), t0 + i * beat + beat * 2, 0.15, { type: 'sine', vol: 0.12, out: musicGain });
  if (S.pad) { const pl = (S.mel.length * beat) / S.pad.length; S.pad.forEach((ch, i) => ch.forEach((n) => tone(N(n), t0 + i * pl, pl * 1.1, { type: 'sine', vol: 0.12, out: musicGain }))); }
  musicTimer = setTimeout(startMusic, S.mel.length * beat * 1000 + (track === 1 ? 300 : 1600));
}
export function unlockAudio() { ac(); }
