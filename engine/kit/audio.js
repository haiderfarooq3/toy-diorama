// toy-diorama sound: an original light score and a sound-effects bank, synthesized at render time in an
// OfflineAudioContext (no samples, seeded noise, deterministic). Mallet arpeggios, a round bass, a warm pad,
// a soft shaker and a few sparkles, in major keys. Sections by line id in piece.json:
//   "music": { "sections": [{ "at": "hook", "mood": "playful" }, { "at": "sad", "mood": "tender" }], "bpm": 100, "root": 60 }
// Moods: playful, bright, tender, wonder, hush, deadpan (dry 'documentary' walk for the fact), silly (bouncy oom-pah
// for the punchline), spa (soft bells), silent (no music: a beat of dead air before a twist).
// Effects (S.sfx(name, { at, gain, dur, pitch })): whoosh, swish, pop, tick, chime, sparkle, waves, wind, seabird, clack,
// click, thud, boom, cheer, flap, splash, plane, riser, ding, shutter, and for 'what if' pieces: scratch (record
// scratch), boing, rimshot (ba-dum-tss), bleat, cluck, oink, squish, bubble, rain, poof, thunder, coin, chalk
// Built on event-reel's audio.js engine (MIT, Haider Farooq); the score is new.
import { RNG, clamp } from './core.js';

const SR = 48000;
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
// chords as semitones from the key root
const PROGS = {
  playful: [[0, 4, 7, 12], [7, 11, 14, 19], [9, 12, 16, 21], [5, 9, 12, 17]],
  bright: [[0, 4, 7, 11], [5, 9, 12, 16], [9, 12, 16, 19], [7, 11, 14, 17]],
  tender: [[0, 4, 7, 11], [4, 7, 11, 14], [5, 9, 12, 16], [7, 11, 14, 17]],
  wonder: [[0, 4, 7, 14], [5, 9, 12, 19], [9, 12, 16, 23], [7, 11, 14, 21]],
  hush: [[0, 7, 12, 16], [5, 12, 16, 21]],
  deadpan: [[0, 4, 7, 12], [2, 5, 9, 14], [4, 7, 11, 16], [5, 9, 12, 17]],
  silly: [[0, 4, 7, 12], [7, 11, 14, 19], [0, 4, 7, 12], [5, 9, 12, 17]],
  spa: [[0, 4, 7, 11], [5, 9, 12, 16]],
  silent: [[0]],
};
const MOODS = {
  playful: { arp: 0.11, bass: 0.16, pad: 0.035, shaker: 0.035, kick: 0.12, snap: 0.05, bell: 0.0, steps: 8, bright: 3200 },
  bright: { arp: 0.12, bass: 0.17, pad: 0.045, shaker: 0.045, kick: 0.15, snap: 0.06, bell: 0.03, steps: 8, bright: 4200 },
  tender: { arp: 0.085, bass: 0.13, pad: 0.06, shaker: 0.0, kick: 0.0, snap: 0.0, bell: 0.02, steps: 6, bright: 2200 },
  wonder: { arp: 0.08, bass: 0.12, pad: 0.07, shaker: 0.012, kick: 0.0, snap: 0.0, bell: 0.05, steps: 8, bright: 3600 },
  hush: { arp: 0.04, bass: 0.07, pad: 0.06, shaker: 0.0, kick: 0.0, snap: 0.0, bell: 0.02, steps: 4, bright: 1600 },
  deadpan: { arp: 0.075, bass: 0.13, pad: 0.0, shaker: 0.0, kick: 0.0, snap: 0.035, bell: 0.0, steps: 4, bright: 2100 },
  silly: { arp: 0.12, bass: 0.19, pad: 0.0, shaker: 0.03, kick: 0.15, snap: 0.07, bell: 0.0, steps: 8, bright: 3900 },
  spa: { arp: 0.055, bass: 0.08, pad: 0.075, shaker: 0.0, kick: 0.0, snap: 0.0, bell: 0.045, steps: 6, bright: 2000 },
  silent: { silent: true, arp: 0, bass: 0, pad: 0, shaker: 0, kick: 0, snap: 0, bell: 0, steps: 4, bright: 1000 },
};

export async function renderScore(duration, opts = {}, ctx = {}) {
  const len = Math.ceil((duration + 1) * SR), ac = new OfflineAudioContext(2, len, SR), R = RNG('score', opts.seed ?? 'toy');
  const master = ac.createGain(); master.gain.value = opts.gain ?? 0.9;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = 0.008; comp.release.value = 0.2; master.connect(comp); comp.connect(ac.destination);
  const irLen = Math.floor(SR * 2.2), ir = ac.createBuffer(2, irLen, SR);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c), RR = RNG('ir', c); for (let i = 0; i < irLen; i++) d[i] = (RR.f() * 2 - 1) * Math.pow(1 - i / irLen, 3.0) * (i < 400 ? i / 400 : 1); }
  const verb = ac.createConvolver(); verb.buffer = ir; const wet = ac.createGain(); wet.gain.value = 0.22; verb.connect(wet); wet.connect(master);
  const music = ac.createGain(); music.gain.value = opts.off ? 0 : (opts.musicGain ?? 1); music.connect(master); const mSend = ac.createGain(); mSend.gain.value = 0.7; music.connect(mSend); mSend.connect(verb);
  const fx = ac.createGain(); fx.gain.value = opts.sfxGain ?? 1; fx.connect(master); const fxSend = ac.createGain(); fxSend.gain.value = 0.25; fx.connect(fxSend); fxSend.connect(verb);
  const noiseBuf = (sec, seed, brown = false) => { const b = ac.createBuffer(1, Math.floor(SR * sec), SR), d = b.getChannelData(0), N = RNG('nz', seed); let last = 0; for (let i = 0; i < d.length; i++) { const w = N.f() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; } return b; };
  const WHITE = noiseBuf(4, 'w'), BROWN = noiseBuf(6, 'b', true);
  const env = (g, t0, a, peak, hold, rel) => { g.gain.setValueAtTime(0.0001, Math.max(0, t0)); g.gain.linearRampToValueAtTime(peak, t0 + a); g.gain.setValueAtTime(peak, t0 + a + hold); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + hold + rel); };
  const noise = (buf, t0, dur, dest) => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(dest); s.start(Math.max(0, t0), (Math.max(0, t0) * 0.37) % (buf.duration - 0.1)); s.stop(Math.max(0, t0) + dur); return s; };
  const pan = (dest, p) => { const pn = ac.createStereoPanner(); pn.pan.value = p; pn.connect(dest); return pn; };
  const bp = (type, f, q = 1) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  // a mallet note (marimba / kalimba-ish): sine + bright overtone, quick decay
  const mallet = (t, m, amp, dest, decay = 0.9, p = 0) => {
    const out = p ? pan(dest, p) : dest;
    for (const [mul, a, dk] of [[1, 1, 1], [3.95, 0.22, 0.25], [9.2, 0.05, 0.08]]) { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = mtof(m) * mul; const g = ac.createGain(); env(g, t, 0.004, amp * a, 0.0, decay * dk); o.connect(g); g.connect(out); o.start(t); o.stop(t + decay * dk + 0.1); }
  };
  const bell = (t, m, amp, dest) => { for (const [mul, a, dk] of [[1, 1, 2.2], [2.76, 0.4, 1.2], [5.4, 0.15, 0.6]]) { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = mtof(m) * mul; const g = ac.createGain(); env(g, t, 0.003, amp * a, 0.0, dk); o.connect(g); g.connect(dest); o.start(t); o.stop(t + dk + 0.1); } };

  // ---------- sections ----------
  const lineAt = ctx.lineAt || (() => null);
  const secs = (opts.sections && opts.sections.length ? opts.sections : [{ at: 0, mood: opts.mood || 'playful' }]).map((s) => ({ mood: s.mood, t: typeof s.at === 'number' ? s.at : (lineAt(s.at) ?? 0) - (s.lead ?? 0.15) })).sort((a, b) => a.t - b.t);
  if (secs[0].t > 0) secs.unshift({ mood: secs[0].mood, t: 0 });
  const bpm = opts.bpm ?? 100, beat = 60 / bpm, bar = beat * 4, root = opts.root ?? 60; // C4
  const fadeOut = opts.fadeOut ?? 2.2;
  let barIndex = 0;
  for (let si = 0; si < secs.length; si++) {
    const S0 = Math.max(0, secs[si].t), S1 = si + 1 < secs.length ? secs[si + 1].t : duration + 0.5, M = MOODS[secs[si].mood] || MOODS.playful, prog = PROGS[secs[si].mood] || PROGS.playful;
    if (S1 - S0 < 0.2 || M.silent) continue;
    const xf = 0.5, sg = ac.createGain(); sg.connect(music);
    sg.gain.setValueAtTime(0.0001, S0); sg.gain.linearRampToValueAtTime(1, S0 + xf); sg.gain.setValueAtTime(1, Math.max(S0 + xf, S1 - 0.05)); sg.gain.linearRampToValueAtTime(0.0001, S1 + xf * 0.6);
    if (S1 > duration - fadeOut) { sg.gain.setValueAtTime(1, Math.max(S0 + xf, duration - fadeOut)); sg.gain.linearRampToValueAtTime(0.0001, duration + 0.2); }
    const lp = bp('lowpass', M.bright, 0.6); lp.connect(sg);
    // bars aligned to a global grid so sections keep the beat
    const firstBar = Math.floor(S0 / bar);
    for (let b = firstBar; b * bar < S1; b++) {
      const t0 = b * bar, ch = prog[(b - 0) % prog.length];
      // pad
      if (M.pad) for (const n of ch.slice(0, 3)) for (const det of [-6, 6]) { if (t0 + bar < S0) break; const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = mtof(root - 12 + n); o.detune.value = det; const g = ac.createGain(); const ts = Math.max(t0, S0 - 0.2); env(g, ts, bar * 0.35, M.pad / 3, bar * 0.45, bar * 0.6); o.connect(g); g.connect(lp); o.start(ts); o.stop(ts + bar * 1.6); }
      // bass on 1 and 3
      for (const q of [0, 2]) { const tt = t0 + q * beat; if (tt < S0 - 0.01 || tt > S1) continue; const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = mtof(root - 24 + ch[0] + (q === 2 && R.f() < 0.3 ? 7 : 0)); const g = ac.createGain(); env(g, tt, 0.01, M.bass, beat * 0.6, beat * 0.9); o.connect(g); g.connect(sg); o.start(tt); o.stop(tt + beat * 2); }
      // mallet arpeggio
      const steps = M.steps, pattern = [0, 1, 2, 3, 2, 1, 3, 2];
      for (let s = 0; s < steps; s++) { const sw = s % 2 ? beat * 0.06 : 0; const tt = t0 + s * (bar / steps) + sw; if (tt < S0 - 0.01 || tt > S1) continue; if (R.f() < 0.12 && s % 2) continue; const n = ch[pattern[s % pattern.length] % ch.length] + (s >= 4 && R.f() < 0.3 ? 12 : 0); mallet(tt, root + n, M.arp * (s % 4 === 0 ? 1.1 : 0.85), lp, 0.85, ((s % 3) - 1) * 0.25); }
      // bells: a few sparkles on top
      if (M.bell) for (let s = 0; s < 4; s++) { if (R.f() < 0.5) continue; const tt = t0 + s * beat + beat * 0.5; if (tt < S0 || tt > S1) continue; bell(tt, root + 24 + ch[R.i(0, ch.length - 1)], M.bell, sg); }
      // shaker (16ths, swung) + kick + snap
      if (M.shaker) for (let s = 0; s < 16; s++) { const tt = t0 + s * (bar / 16) + (s % 2 ? beat * 0.05 : 0); if (tt < S0 || tt > S1) continue; const h = bp('highpass', 7000, 0.7), g = ac.createGain(); env(g, tt, 0.004, M.shaker * (s % 4 === 2 ? 1.4 : 0.7), 0.01, 0.05); h.connect(g); g.connect(sg); noise(WHITE, tt, 0.1, h); }
      if (M.kick) for (const q of [0, 2]) { const tt = t0 + q * beat; if (tt < S0 || tt > S1) continue; const o = ac.createOscillator(); o.frequency.setValueAtTime(110, tt); o.frequency.exponentialRampToValueAtTime(45, tt + 0.12); const g = ac.createGain(); env(g, tt, 0.003, M.kick, 0.02, 0.18); o.connect(g); g.connect(sg); o.start(tt); o.stop(tt + 0.3); }
      if (M.snap) for (const q of [1, 3]) { const tt = t0 + q * beat; if (tt < S0 || tt > S1) continue; const h = bp('bandpass', 2400, 1.2), g = ac.createGain(); env(g, tt, 0.002, M.snap, 0.005, 0.08); h.connect(g); g.connect(sg); noise(WHITE, tt, 0.12, h); }
      barIndex++;
    }
  }

  // ---------- sound effects ----------
  function sfx(name, t, o = {}) {
    if (t < 0 || t > duration + 0.5) return; const G = o.gain ?? 1, P = o.pan ?? 0, D = o.dur, pitch = o.pitch ?? 1;
    const out = ac.createGain(); out.gain.value = G; out.connect(P ? pan(fx, P) : fx);
    switch (name) {
      case 'whoosh': case 'swish': { const short = name === 'swish'; const f = bp('bandpass', 500, 1.1); const g = ac.createGain(); const a = short ? 0.18 : 0.3; f.frequency.setValueAtTime(400 * pitch, t - a); f.frequency.exponentialRampToValueAtTime(3000 * pitch, t - 0.03); f.frequency.exponentialRampToValueAtTime(900 * pitch, t + 0.1); env(g, t - a - 0.02, a, short ? 0.32 : 0.4, 0.0, 0.14); f.connect(g); g.connect(out); noise(WHITE, t - a - 0.05, a + 0.4, f); break; }
      case 'pop': { const o2 = ac.createOscillator(); o2.type = 'sine'; o2.frequency.setValueAtTime(520 * pitch, t); o2.frequency.exponentialRampToValueAtTime(1100 * pitch, t + 0.05); const g = ac.createGain(); env(g, t, 0.003, 0.3, 0.02, 0.09); o2.connect(g); g.connect(out); o2.start(t); o2.stop(t + 0.2); break; }
      case 'tick': { const o2 = ac.createOscillator(); o2.frequency.value = 2400 * pitch; const g = ac.createGain(); env(g, t, 0.001, 0.15, 0.002, 0.03); o2.connect(g); g.connect(out); o2.start(t); o2.stop(t + 0.05); break; }
      case 'ding': case 'chime': { const base = name === 'ding' ? 84 : 79; bell(t, base + 12 * Math.log2(pitch), 0.18, out); if (name === 'chime') { bell(t + 0.12, base + 4, 0.14, out); bell(t + 0.24, base + 7, 0.12, out); } break; }
      case 'sparkle': { for (let k = 0; k < 6; k++) bell(t + k * 0.06, 88 + [0, 4, 7, 12, 16, 19][k], 0.06, out); break; }
      case 'waves': { const d = D ?? 4, f = bp('lowpass', 900, 0.5), g = ac.createGain(); env(g, t, 0.8, 0.5, d - 1.6, 0.8); const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 0.18; lg.gain.value = 0.25; l.connect(lg); lg.connect(g.gain); l.start(t); l.stop(t + d + 1); f.connect(g); g.connect(out); noise(BROWN, t, d + 0.5, f); const h = bp('bandpass', 2500, 0.5), hg = ac.createGain(); env(hg, t, 0.8, 0.08, d - 1.6, 0.8); h.connect(hg); hg.connect(out); noise(WHITE, t, d + 0.5, h); break; }
      case 'wind': { const d = D ?? 3, f = bp('bandpass', 600, 0.6), g = ac.createGain(); env(g, t, 0.6, 0.2, d - 1, 0.6); const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 0.35; lg.gain.value = 300; l.connect(lg); lg.connect(f.frequency); l.start(t); l.stop(t + d + 1); f.connect(g); g.connect(out); noise(WHITE, t, d + 0.5, f); break; }
      // a seabird call: a nasal whistle that bends, twice
      case 'seabird': { for (let k = 0; k < (o.n ?? 2); k++) { const tt = t + k * 0.32, o2 = ac.createOscillator(); o2.type = 'sawtooth'; const f0 = 620 * pitch; o2.frequency.setValueAtTime(f0, tt); o2.frequency.linearRampToValueAtTime(f0 * 1.5, tt + 0.08); o2.frequency.linearRampToValueAtTime(f0 * 1.15, tt + 0.22); const f = bp('bandpass', 1500 * pitch, 2.2), g = ac.createGain(); env(g, tt, 0.02, 0.16, 0.12, 0.08); o2.connect(f); f.connect(g); g.connect(out); o2.start(tt); o2.stop(tt + 0.35); } break; }
      case 'clack': { for (let k = 0; k < (o.n ?? 5); k++) { const tt = t + k * 0.075, h = bp('bandpass', 1800, 2), g = ac.createGain(); env(g, tt, 0.001, 0.35, 0.004, 0.03); h.connect(g); g.connect(out); noise(WHITE, tt, 0.05, h); } break; }
      case 'click': case 'shutter': { const h = bp('highpass', 2500, 0.7), g = ac.createGain(); env(g, t, 0.001, 0.5, 0.004, 0.03); h.connect(g); g.connect(out); noise(WHITE, t, 0.08, h); if (name === 'shutter') { const h2 = bp('bandpass', 1200, 1), g2 = ac.createGain(); env(g2, t + 0.07, 0.001, 0.3, 0.01, 0.05); h2.connect(g2); g2.connect(out); noise(WHITE, t + 0.07, 0.1, h2); } break; }
      case 'thud': { const o2 = ac.createOscillator(); o2.frequency.setValueAtTime(150, t); o2.frequency.exponentialRampToValueAtTime(55, t + 0.12); const g = ac.createGain(); env(g, t, 0.003, 0.45, 0.01, 0.2); o2.connect(g); g.connect(out); o2.start(t); o2.stop(t + 0.4); break; }
      case 'boom': { const o2 = ac.createOscillator(); o2.frequency.setValueAtTime(80, t); o2.frequency.exponentialRampToValueAtTime(28, t + 1); const g = ac.createGain(); env(g, t, 0.005, 0.6, 0.05, 1.4); o2.connect(g); g.connect(out); o2.start(t); o2.stop(t + 2); const l = bp('lowpass', 1200, 0.7), ng = ac.createGain(); env(ng, t, 0.004, 0.4, 0.04, 1.0); l.connect(ng); ng.connect(out); noise(BROWN, t, 2, l); break; }
      case 'cheer': { const d = D ?? 2.5, f = bp('bandpass', 1300, 0.6), g = ac.createGain(); env(g, t, 0.25, 0.3, d - 1, 0.8); const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 5.3; lg.gain.value = 0.05; l.connect(lg); lg.connect(g.gain); l.start(t); l.stop(t + d + 1); f.connect(g); g.connect(out); noise(WHITE, t, d + 0.5, f); break; }
      case 'flap': { for (let k = 0; k < (o.n ?? 4); k++) { const tt = t + k * 0.22, f = bp('bandpass', 700, 0.8), g = ac.createGain(); env(g, tt, 0.03, 0.25, 0.02, 0.12); f.connect(g); g.connect(out); noise(WHITE, tt, 0.25, f); } break; }
      case 'splash': { const l = bp('lowpass', 3000, 0.6), g = ac.createGain(); l.frequency.setValueAtTime(4000, t); l.frequency.exponentialRampToValueAtTime(500, t + 0.9); env(g, t, 0.01, 0.5, 0.05, 1.0); l.connect(g); g.connect(out); noise(WHITE, t, 1.5, l); break; }
      case 'plane': { const d = D ?? 3, o2 = ac.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = 62; const l = bp('lowpass', 500, 0.8), g = ac.createGain(); env(g, t, 0.6, 0.18, d - 1.2, 0.6); const tr = ac.createOscillator(), tg = ac.createGain(); tr.frequency.value = 21; tg.gain.value = 0.06; tr.connect(tg); tg.connect(g.gain); tr.start(t); tr.stop(t + d + 1); o2.connect(l); l.connect(g); g.connect(out); o2.start(t); o2.stop(t + d + 0.5); break; }
      case 'riser': { const d = D ?? 1.6, f = bp('bandpass', 300, 2.5); f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(5000, t + d); const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + d); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.05); f.connect(g); g.connect(out); noise(WHITE, t, d + 0.1, f); break; }
      // ---- 'what if' comedy and farm effects ----
      case 'scratch': { for (const [dt, up] of [[0, 1], [0.13, 0]]) { const tt = t + dt, f = bp('bandpass', 800, 3.2), g = ac.createGain(); f.frequency.setValueAtTime(up ? 450 : 2600, tt); f.frequency.exponentialRampToValueAtTime(up ? 2600 : 360, tt + 0.11); env(g, tt, 0.005, 0.9, 0.06, 0.05); f.connect(g); g.connect(out); noise(WHITE, tt, 0.2, f); const o2 = ac.createOscillator(); o2.type = 'sawtooth'; o2.frequency.setValueAtTime(up ? 150 : 520, tt); o2.frequency.exponentialRampToValueAtTime(up ? 520 : 110, tt + 0.11); const g2 = ac.createGain(); env(g2, tt, 0.005, 0.14, 0.05, 0.05); const l2 = bp('lowpass', 1800, 0.7); o2.connect(l2); l2.connect(g2); g2.connect(out); o2.start(tt); o2.stop(tt + 0.25); } break; }
      case 'boing': { const d = D ?? 0.75, o2 = ac.createOscillator(); o2.type = 'triangle'; o2.frequency.setValueAtTime(105 * pitch, t); o2.frequency.exponentialRampToValueAtTime(320 * pitch, t + 0.1); o2.frequency.exponentialRampToValueAtTime(250 * pitch, t + d); const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 15; lg.gain.setValueAtTime(70 * pitch, t); lg.gain.exponentialRampToValueAtTime(2, t + d); l.connect(lg); lg.connect(o2.frequency); const g = ac.createGain(); env(g, t, 0.005, 0.42, 0.04, d); o2.connect(g); g.connect(out); o2.start(t); o2.stop(t + d + 0.2); l.start(t); l.stop(t + d + 0.2); break; }
      case 'rimshot': { const tom = (tt, f0, a) => { const o2 = ac.createOscillator(); o2.frequency.setValueAtTime(f0, tt); o2.frequency.exponentialRampToValueAtTime(f0 * 0.62, tt + 0.15); const g = ac.createGain(); env(g, tt, 0.002, a, 0.01, 0.24); o2.connect(g); g.connect(out); o2.start(tt); o2.stop(tt + 0.45); const h = bp('bandpass', 1700, 0.9), ng = ac.createGain(); env(ng, tt, 0.001, a * 0.55, 0.005, 0.07); h.connect(ng); ng.connect(out); noise(WHITE, tt, 0.1, h); }; tom(t, 200, 0.5); tom(t + 0.15, 150, 0.5); const tc = t + 0.38, h = bp('highpass', 5200, 0.6), g = ac.createGain(); env(g, tc, 0.002, 0.32, 0.03, 1.2); h.connect(g); g.connect(out); noise(WHITE, tc, 1.5, h); const h2 = bp('bandpass', 2500, 1), g2 = ac.createGain(); env(g2, tc, 0.001, 0.5, 0.004, 0.09); h2.connect(g2); g2.connect(out); noise(WHITE, tc, 0.15, h2); break; }
      case 'bleat': { const d = D ?? 0.8, f0 = 290 * pitch, o2 = ac.createOscillator(); o2.type = 'sawtooth'; o2.frequency.setValueAtTime(f0 * 0.9, t); o2.frequency.linearRampToValueAtTime(f0, t + 0.12); o2.frequency.linearRampToValueAtTime(f0 * 0.86, t + d); const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 7.5; lg.gain.value = f0 * 0.07; l.connect(lg); lg.connect(o2.frequency); const tg = ac.createGain(); tg.gain.value = 0.7; const lt = ac.createGain(); lt.gain.value = 0.3; l.connect(lt); lt.connect(tg.gain); for (const [fc, q, a] of [[720, 3, 1.4], [1200, 4, 0.9], [2600, 5, 0.35]]) { const f = bp('bandpass', fc, q), fg = ac.createGain(); fg.gain.value = a; o2.connect(f); f.connect(fg); fg.connect(tg); } const g = ac.createGain(); env(g, t, 0.05, 0.55, Math.max(0.05, d - 0.3), 0.22); tg.connect(g); g.connect(out); o2.start(t); o2.stop(t + d + 0.4); l.start(t); l.stop(t + d + 0.4); break; }
      case 'cluck': { const n = o.n ?? 3; for (let k = 0; k <= n; k++) { const last = k === n, tt = t + k * 0.14 + (last ? 0.06 : 0), dd = last ? 0.26 : 0.07, o2 = ac.createOscillator(); o2.type = 'sawtooth'; const f0 = (last ? 420 : 380) * pitch; o2.frequency.setValueAtTime(f0, tt); if (last) { o2.frequency.linearRampToValueAtTime(f0 * 1.6, tt + 0.08); o2.frequency.linearRampToValueAtTime(f0 * 1.2, tt + dd); } else o2.frequency.exponentialRampToValueAtTime(f0 * 0.7, tt + dd); const f = bp('bandpass', 1300, 2.2), g = ac.createGain(); env(g, tt, 0.006, last ? 0.5 : 0.42, dd * 0.4, dd * 0.6); o2.connect(f); f.connect(g); g.connect(out); o2.start(tt); o2.stop(tt + dd + 0.15); } break; }
      case 'oink': { for (let k = 0; k < (o.n ?? 2); k++) { const tt = t + k * 0.3, o2 = ac.createOscillator(); o2.type = 'sawtooth'; const f0 = 150 * pitch; o2.frequency.setValueAtTime(f0, tt); o2.frequency.linearRampToValueAtTime(f0 * 1.35, tt + 0.07); o2.frequency.linearRampToValueAtTime(f0 * 0.95, tt + 0.2); const g = ac.createGain(); env(g, tt, 0.01, 0.75, 0.08, 0.1); for (const [fc, q] of [[600, 3], [1500, 4]]) { const f = bp('bandpass', fc, q); o2.connect(f); f.connect(g); } g.connect(out); o2.start(tt); o2.stop(tt + 0.35); const l = bp('lowpass', 500, 0.7), ng = ac.createGain(); env(ng, tt, 0.01, 0.25, 0.05, 0.1); l.connect(ng); ng.connect(out); noise(BROWN, tt, 0.25, l); } break; }
      case 'squish': { const l = bp('lowpass', 1400, 1.2), g = ac.createGain(); l.frequency.setValueAtTime(1500, t); l.frequency.exponentialRampToValueAtTime(220, t + 0.35); env(g, t, 0.01, 0.6, 0.08, 0.3); l.connect(g); g.connect(out); noise(BROWN, t, 0.6, l); for (let k = 0; k < 3; k++) { const tt = t + 0.12 + k * 0.09, o2 = ac.createOscillator(); o2.frequency.setValueAtTime(260 + k * 70, tt); o2.frequency.exponentialRampToValueAtTime(700 + k * 120, tt + 0.06); const g2 = ac.createGain(); env(g2, tt, 0.003, 0.18, 0.01, 0.05); o2.connect(g2); g2.connect(out); o2.start(tt); o2.stop(tt + 0.12); } break; }
      case 'bubble': { for (let k = 0; k < (o.n ?? 3); k++) { const tt = t + k * 0.11, o2 = ac.createOscillator(), f0 = (300 + ((k * 37) % 90)) * pitch; o2.frequency.setValueAtTime(f0, tt); o2.frequency.exponentialRampToValueAtTime(f0 * 2.6, tt + 0.07); const g = ac.createGain(); env(g, tt, 0.003, 0.25, 0.01, 0.06); o2.connect(g); g.connect(out); o2.start(tt); o2.stop(tt + 0.12); } break; }
      case 'rain': { const d = D ?? 3, h = bp('bandpass', 5200, 0.5), g = ac.createGain(); env(g, t, 0.4, 0.22, Math.max(0.1, d - 0.8), 0.4); h.connect(g); g.connect(out); noise(WHITE, t, d + 0.5, h); const N2 = RNG('rain', t); for (let tt = t + 0.05; tt < t + d; tt += 0.03 + N2.f() * 0.06) { const o2 = ac.createOscillator(), f0 = 900 + N2.f() * 1800; o2.frequency.setValueAtTime(f0, tt); o2.frequency.exponentialRampToValueAtTime(f0 * 1.6, tt + 0.02); const g2 = ac.createGain(); env(g2, tt, 0.001, 0.05 + N2.f() * 0.05, 0.002, 0.03); o2.connect(g2); g2.connect(out); o2.start(tt); o2.stop(tt + 0.06); } break; }
      case 'poof': { const l = bp('lowpass', 1800, 0.8), g = ac.createGain(); l.frequency.setValueAtTime(2200, t); l.frequency.exponentialRampToValueAtTime(300, t + 0.45); env(g, t, 0.01, 0.55, 0.03, 0.45); l.connect(g); g.connect(out); noise(WHITE, t, 0.7, l); break; }
      case 'thunder': { const l = bp('lowpass', 260, 0.7), g = ac.createGain(); env(g, t + 0.05, 0.12, 0.7, 0.2, 1.3); l.connect(g); g.connect(out); noise(BROWN, t, 2.2, l); const h = bp('bandpass', 1400, 0.6), g2 = ac.createGain(); env(g2, t, 0.003, 0.3, 0.02, 0.25); h.connect(g2); g2.connect(out); noise(WHITE, t, 0.4, h); break; }
      case 'coin': { for (let k = 0; k < (o.n ?? 2); k++) { const tt = t + k * 0.085; for (const [mul, a] of [[1, 1], [2.4, 0.5], [3.9, 0.25]]) { const o2 = ac.createOscillator(); o2.type = 'square'; o2.frequency.value = 1900 * pitch * mul * (k ? 1.335 : 1); const f = bp('highpass', 1200, 0.7), g = ac.createGain(); env(g, tt, 0.002, 0.05 * a, 0.01, 0.35); o2.connect(f); f.connect(g); g.connect(out); o2.start(tt); o2.stop(tt + 0.5); } } break; }
      case 'chalk': { const d = D ?? 1.2, N2 = RNG('chalk', t); for (let tt = t; tt < t + d; tt += 0.07 + N2.f() * 0.09) { const h = bp('bandpass', 3200 + N2.f() * 2200, 3), g = ac.createGain(); const dd = 0.03 + N2.f() * 0.07; env(g, tt, 0.004, 0.32, dd, 0.03); h.connect(g); g.connect(out); noise(WHITE, tt, dd + 0.08, h); } break; }
      default: console.warn('sfx: unknown', name);
    }
  }
  (ctx.cuts || []).forEach((c, i) => sfx('swish', c.t, { gain: (opts.whoosh ?? 0.22) * (i % 2 ? 0.7 : 1), pan: ((i % 3) - 1) * 0.3, pitch: 0.9 + (i % 4) * 0.08 }));
  for (const e of ctx.events || []) sfx(e.name, e.t, e);
  const buf = await ac.startRendering();
  return encodeWav(buf.getChannelData(0), buf.getChannelData(1), SR, Math.ceil(duration * SR));
}

function encodeWav(L, Rr, sr, n) {
  n = Math.min(n, L.length);
  const buf = new ArrayBuffer(44 + n * 4), v = new DataView(buf);
  const ws = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  ws(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); ws(8, 'WAVE'); ws(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); ws(36, 'data'); v.setUint32(40, n * 4, true);
  let o = 44; for (let i = 0; i < n; i++) { v.setInt16(o, Math.round(clamp(L[i], -1, 1) * 32767), true); v.setInt16(o + 2, Math.round(clamp(Rr[i], -1, 1) * 32767), true); o += 4; }
  const bytes = new Uint8Array(buf); let s = ''; const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  return btoa(s);
}
