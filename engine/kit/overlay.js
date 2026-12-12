// toy-diorama overlay: drawn in 2D on top of the 3D frame at full output resolution, so text is always sharp.
//   captions   1-3 words at a time just below the middle of the frame; each word pops in as it is spoken
//   pills      the place / date pill at the top (dark pill, round icon, white caps)
//   labels     yellow / cream / coral / dark pills pinned to a 3D point (a name over a head) or fixed on screen
//   charts     a white card with outlined bars that grow and count up, or a line that draws itself with a big delta
//   counters   a big number in a pill that counts up
//   flashes    quick white flashes
import { clamp, EASE, lerp } from './core.js';

const norm = (w) => w.toLowerCase().replace(/[^a-z0-9']/g, '');
const INK = '#221a26';
export const STYLES = {
  yellow: { bg: '#ffd84d', fg: INK, line: INK },
  cream: { bg: '#fff7e6', fg: INK, line: INK },
  coral: { bg: '#ff6f5b', fg: '#ffffff', line: '#7a2a22' },
  dark: { bg: 'rgba(27,22,34,0.94)', fg: '#ffffff', line: null },
  sky: { bg: '#8fd6ff', fg: INK, line: INK },
  mint: { bg: '#8ee6b4', fg: INK, line: INK },
  pink: { bg: '#ffb3c9', fg: INK, line: INK },
};

// caption fragments: up to maxWords / maxChars, broken after punctuation or a pause
export function buildChunks(voice, opts = {}) {
  const maxW = opts.maxWords ?? 3, maxC = opts.maxChars ?? 18, out = [];
  if (!voice) return out;
  for (const L of voice.lines) {
    let cur = [];
    const flush = () => { if (cur.length) out.push({ words: cur, text: cur.map((w) => w.w).join(' '), t0: cur[0].t0, t1: cur[cur.length - 1].t1, line: L.id }); cur = []; };
    L.words.forEach((w, i) => {
      const next = [...cur, w], chars = next.map((x) => x.w).join(' ').length;
      if (cur.length && (next.length > maxW || chars > maxC)) flush();
      cur.push(w);
      const nx = L.words[i + 1];
      if (/[.!?;:]["”']?$/.test(w.w) || (/,["”']?$/.test(w.w)) || (nx && nx.t0 - w.t1 > 0.3)) flush();
    });
    flush();
  }
  for (let i = 0; i < out.length; i++) { const nx = out[i + 1]; out[i].show = out[i].t0 - 0.05; out[i].hide = nx ? Math.min(nx.t0 - 0.05, out[i].t1 + 0.5) : out[i].t1 + 0.8; }
  return out;
}

const fmtNum = (v, o = {}) => {
  if (o.format === 'raw') return String(Math.round(v));
  if (o.format === 'short') { const a = Math.abs(v); if (a >= 1e9) return (v / 1e9).toFixed(o.dec ?? 1).replace(/\.0$/, '') + 'B'; if (a >= 1e6) return (v / 1e6).toFixed(o.dec ?? 1).replace(/\.0$/, '') + 'M'; if (a >= 1e4) return Math.round(v / 1e3) + 'K'; }
  const s = Math.abs(v).toFixed(o.dec ?? 0).split('.'); s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ','); return (v < 0 ? '-' : '') + s.join('.');
};

export function makeOverlay(W, H, PIECE) {
  const wide = W > H, base = wide ? H : W, U = base / 1080;
  const C = { size: wide ? 0.072 : 0.07, y: wide ? 0.8 : 0.715, ...(PIECE.captions || {}) };
  const F = (wt, px) => `${wt} ${Math.round(px)}px TDRound`;
  function fit(x, str, size, maxW, wt = 700) { let s = size; for (;;) { x.font = F(wt, s); if (x.measureText(str).width <= maxW || s <= 12) break; s -= 2; } return s; }
  function rr(x, X, Y, w, h, r) { x.beginPath(); x.roundRect(X, Y, w, h, r); }

  // ---------- captions ----------
  function captionLayout(x, ch) {
    const s = fit(x, ch.text, Math.round(base * C.size), W * (C.maxWidth ?? (wide ? 0.6 : 0.8)), 700);
    x.font = F(700, s);
    const sp = x.measureText(' ').width, ws = ch.words.map((w) => x.measureText(w.w).width), total = ws.reduce((a, b) => a + b, 0) + sp * (ws.length - 1);
    return { s, sp, ws, total, x0: W / 2 - total / 2, y: H * C.y };
  }
  function drawCaption(x, t, ch) {
    const L = captionLayout(x, ch), out = clamp((ch.hide - t) / 0.08);
    x.save(); x.font = F(700, L.s); x.textBaseline = 'middle'; x.textAlign = 'left'; x.lineJoin = 'round';
    let cx = L.x0;
    ch.words.forEach((w, i) => {
      const k = clamp((t - (w.t0 - 0.04)) / 0.16); if (k <= 0) { cx += L.ws[i] + L.sp; return; }
      const sc = 0.72 + 0.28 * EASE.spring(k), a = clamp(k * 3) * out;
      const mx = cx + L.ws[i] / 2;
      x.save(); x.globalAlpha = a; x.translate(mx, L.y + (1 - EASE.out(k)) * L.s * 0.12); x.scale(sc, sc);
      x.shadowColor = 'rgba(20,10,30,0.45)'; x.shadowBlur = L.s * 0.16; x.shadowOffsetY = L.s * 0.07;
      x.lineWidth = L.s * 0.2; x.strokeStyle = INK; x.strokeText(w.w, -L.ws[i] / 2, 0);
      x.shadowColor = 'transparent'; x.fillStyle = '#ffffff'; x.fillText(w.w, -L.ws[i] / 2, 0);
      x.restore();
      cx += L.ws[i] + L.sp;
    });
    x.restore();
  }
  const captionAt = (t, chunks) => chunks.find((c) => t >= c.show && t < c.hide);

  // ---------- place / date pill ----------
  function pillBox(x, p, idx) {
    const s = Math.round(base * (wide ? 0.042 : 0.05)); x.font = F(700, s);
    const tw = x.measureText(p.text.toUpperCase()).width, h = s * 1.62, ic = p.icon ? h * 0.62 : 0, w = tw + h * 0.75 + (ic ? ic + h * 0.22 : 0);
    const cx = p.x != null ? W * p.x : wide ? W * 0.05 + w / 2 : W / 2, cy = H * (p.y ?? (wide ? 0.1 : 0.118)) + idx * h * 1.25;
    return { s, h, w, tw, ic, cx, cy };
  }
  function drawIcon(x, kind, cx, cy, r, bg) {
    x.fillStyle = '#ffffff'; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
    x.strokeStyle = bg; x.fillStyle = bg; x.lineCap = 'round'; x.lineWidth = r * 0.24;
    if (kind === 'clock') { x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx, cy - r * 0.55); x.moveTo(cx, cy); x.lineTo(cx + r * 0.42, cy + r * 0.12); x.stroke(); }
    else if (kind === 'pin') { x.beginPath(); x.arc(cx, cy - r * 0.12, r * 0.42, Math.PI, 0); x.lineTo(cx, cy + r * 0.6); x.closePath(); x.fill(); x.fillStyle = '#ffffff'; x.beginPath(); x.arc(cx, cy - r * 0.12, r * 0.16, 0, Math.PI * 2); x.fill(); }
    else if (kind === 'q' || kind === 'i' || kind === '!') { x.font = F(800, r * (kind === 'q' ? 1.3 : 1.25)); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(kind === 'q' ? '?' : kind, cx, cy + r * 0.08); }
    else if (kind === 'star') { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr2 = i % 2 ? r * 0.28 : r * 0.62; x.lineTo(cx + Math.cos(a) * rr2, cy + Math.sin(a) * rr2); } x.closePath(); x.fill(); }
  }
  function drawPill(x, p, t, idx) {
    const k = p.cont ? 1 : clamp((t - p.t0) / 0.3), out = clamp((p.t1 - t) / 0.22); if (k <= 0 || out <= 0) return;
    const B = pillBox(x, p, idx), st = STYLES[p.style || 'dark'];
    const sc = p.cont ? 1 : 0.55 + 0.45 * EASE.spring(k);
    x.save(); x.globalAlpha = clamp(k * 2.5) * out; x.translate(B.cx, B.cy); x.scale(sc, sc);
    x.shadowColor = 'rgba(15,8,25,0.3)'; x.shadowBlur = B.h * 0.25; x.shadowOffsetY = B.h * 0.08;
    rr(x, -B.w / 2, -B.h / 2, B.w, B.h, B.h / 2); x.fillStyle = st.bg; x.fill(); x.shadowColor = 'transparent';
    if (st.line) { x.lineWidth = B.h * 0.07; x.strokeStyle = st.line; x.stroke(); }
    let tx = -B.w / 2 + B.h * 0.38;
    if (B.ic) { drawIcon(x, p.icon, tx + B.ic / 2, 0, B.ic / 2, '#1b1622'); tx += B.ic + B.h * 0.22; }
    x.font = F(700, B.s); x.fillStyle = st.fg; x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillText(p.text.toUpperCase(), tx, B.s * 0.05);
    x.restore();
  }

  // ---------- labels ----------
  function labelBox(x, g) {
    const s = Math.round(base * (g.size ?? (wide ? 0.036 : 0.042))); x.font = F(700, s);
    const str = g.upper === false ? g.text : g.text.toUpperCase(), tw = x.measureText(str).width, h = s * 1.65, w = tw + h * 0.8;
    const cx = g.sx + (g.dx ?? 0) * W, cy = g.sy - (g.fixed ? 0 : (g.dy ?? 0.03) * H);
    return { s, h, w, str, cx, cy };
  }
  function drawLabel(x, g, t) {
    if (g.sx == null || g.behind) return;
    const k = clamp((t - g.t0) / 0.32), out = clamp((g.t1 - t) / 0.18); if (k <= 0 || out <= 0) return;
    const B = labelBox(x, g), st = STYLES[g.style || 'yellow'];
    const sc = 0.5 + 0.5 * EASE.spring(k);
    x.save(); x.globalAlpha = clamp(k * 3) * out; x.translate(B.cx, B.cy + (1 - EASE.out(k)) * B.h * 0.3); x.scale(sc, sc); x.rotate((g.tilt ?? 0) * Math.PI / 180);
    x.shadowColor = 'rgba(15,8,25,0.28)'; x.shadowBlur = B.h * 0.22; x.shadowOffsetY = B.h * 0.08;
    rr(x, -B.w / 2, -B.h / 2, B.w, B.h, B.h / 2); x.fillStyle = st.bg; x.fill(); x.shadowColor = 'transparent';
    if (st.line) { x.lineWidth = B.h * 0.075; x.strokeStyle = st.line; x.stroke(); }
    if (g.pointer) { x.beginPath(); x.moveTo(-B.h * 0.22, B.h / 2 - 1); x.lineTo(0, B.h / 2 + B.h * 0.28); x.lineTo(B.h * 0.22, B.h / 2 - 1); x.closePath(); x.fillStyle = st.bg; x.fill(); if (st.line) { x.stroke(); x.fillRect(-B.h * 0.18, B.h / 2 - B.h * 0.09, B.h * 0.36, B.h * 0.08); } }
    x.font = F(700, B.s); x.fillStyle = st.fg; x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillText(B.str, 0, B.s * 0.05);
    x.restore();
  }

  // ---------- chart card ----------
  function chartGeom(c) {
    const w = W * (c.w ?? (wide ? 0.36 : 0.64)), h = w * (c.ratio ?? (c.kind === 'line' ? 0.62 : 0.78));
    return { w, h, cx: W * (c.x ?? (wide ? 0.27 : 0.5)), cy: H * (c.y ?? (wide ? 0.42 : 0.33)) };
  }
  function drawChart(x, c, t) {
    const k = clamp((t - c.t0) / 0.35), out = clamp((c.t1 - t) / 0.25); if (k <= 0 || out <= 0) return;
    const G = chartGeom(c), u = G.w / 700;
    const sc = 0.82 + 0.18 * EASE.spring(k) - (1 - out) * 0.05;
    x.save(); x.globalAlpha = clamp(k * 2.5) * out; x.translate(G.cx, G.cy); x.scale(sc, sc); x.translate(-G.w / 2, -G.h / 2);
    x.shadowColor = 'rgba(20,10,30,0.3)'; x.shadowBlur = 30 * u; x.shadowOffsetY = 10 * u;
    rr(x, 0, 0, G.w, G.h, 34 * u); x.fillStyle = c.bg || '#fffaf1'; x.fill(); x.shadowColor = 'transparent'; x.lineWidth = 7 * u; x.strokeStyle = INK; x.stroke();
    x.fillStyle = INK; x.textAlign = 'center'; x.textBaseline = 'middle';
    const ts = fit(x, (c.title || '').toUpperCase(), 40 * u, G.w * 0.86, 700); x.font = F(700, ts); x.fillText((c.title || '').toUpperCase(), G.w / 2, 56 * u);
    const g = clamp((t - c.grow) / (c.growDur ?? 1.1));
    if (c.kind === 'line') {
      const P = c.points || [[0, 0], [1, 1]], x0 = 70 * u, x1 = G.w - 70 * u, y0 = G.h - 70 * u, y1 = 120 * u;
      const vmax = c.max ?? Math.max(...P.map((p) => p[1])), vmin = c.min ?? Math.min(0, ...P.map((p) => p[1]));
      const px = (i) => lerp(x0, x1, i / (P.length - 1)), py = (v) => lerp(y0, y1, (v - vmin) / Math.max(1e-6, vmax - vmin));
      x.strokeStyle = INK; x.lineWidth = 5 * u; x.beginPath(); x.moveTo(x0 - 10 * u, y0 + 6 * u); x.lineTo(x1 + 10 * u, y0 + 6 * u); x.stroke();
      const e = EASE.inOut(g) * (P.length - 1);
      x.strokeStyle = c.color || '#b6b62e'; x.lineWidth = 12 * u; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath();
      for (let i = 0; i <= Math.floor(e); i++) { const X = px(i), Y = py(P[i][1]); i ? x.lineTo(X, Y) : x.moveTo(X, Y); }
      const fi = Math.floor(e), fr = e - fi; let ex = px(fi), ey = py(P[fi][1]);
      if (fi < P.length - 1) { ex = lerp(px(fi), px(fi + 1), fr); ey = lerp(py(P[fi][1]), py(P[fi + 1][1]), fr); x.lineTo(ex, ey); }
      x.stroke();
      x.fillStyle = c.color || '#b6b62e'; x.strokeStyle = INK; x.lineWidth = 5 * u; x.beginPath(); x.arc(ex, ey, 14 * u, 0, Math.PI * 2); x.fill(); x.stroke();
      x.font = F(600, 30 * u); x.fillStyle = INK; P.forEach((p, i) => { if (p[0] !== '' && p[0] != null) x.fillText(String(p[0]), px(i), y0 + 40 * u); });
      if (c.delta) { const dk = clamp((t - c.grow - (c.growDur ?? 1.1) * 0.6) / 0.4); if (dk > 0) { const ds = 78 * u * (0.6 + 0.4 * EASE.spring(dk)); x.save(); x.globalAlpha = clamp(dk * 3); x.font = F(700, ds); x.lineWidth = ds * 0.16; x.strokeStyle = INK; x.lineJoin = 'round'; x.strokeText(c.delta, G.w * 0.66, G.h * 0.5); x.fillStyle = c.deltaColor || '#ff6f4b'; x.fillText(c.delta, G.w * 0.66, G.h * 0.5); x.restore(); } }
    } else {
      const bars = c.bars || [], n = bars.length, vmax = c.max ?? Math.max(...bars.map((b) => b.value)) * 1.0;
      const x0 = 60 * u, x1 = G.w - 60 * u, yb = G.h - 78 * u, top = 150 * u, slot = (x1 - x0) / Math.max(1, n), bw = Math.min(slot * 0.62, 190 * u);
      x.strokeStyle = INK; x.lineWidth = 5 * u; x.beginPath(); x.moveTo(x0 - 8 * u, yb); x.lineTo(x1 + 8 * u, yb); x.stroke();
      bars.forEach((b, i) => {
        const bk = clamp((t - c.grow - i * (c.stagger ?? 0.35)) / (c.growDur ?? 1.0)), e = EASE.back(bk);
        const hh = Math.max(0, (yb - top) * (b.value / vmax) * e), bx = x0 + slot * (i + 0.5) - bw / 2;
        if (hh > 1) { rr(x, bx, yb - hh, bw, hh + 3 * u, [14 * u, 14 * u, 0, 0]); x.fillStyle = b.color || (i % 2 ? '#ff8a4c' : '#b6b62e'); x.fill(); x.lineWidth = 5 * u; x.strokeStyle = INK; x.stroke(); }
        x.font = F(600, 32 * u); x.fillStyle = INK; x.fillText(String(b.label ?? ''), bx + bw / 2, yb + 38 * u);
        if (bk > 0.05) { const v = b.value * EASE.out(clamp(bk * 1.15)); const txt = b.text && bk >= 1 ? b.text : (c.prefix || '') + fmtNum(v, { format: c.format, dec: c.dec }) + (c.suffix || ''); x.font = F(700, 36 * u); x.fillText(b.text && bk >= 1 ? b.text : txt, bx + bw / 2, Math.max(top - 22 * u, yb - hh - 28 * u)); }
      });
    }
    if (c.note) { x.font = F(500, 24 * u); x.fillStyle = '#6b5f6e'; x.fillText(c.note, G.w / 2, G.h - 26 * u); }
    x.restore();
  }

  // ---------- counter ----------
  function counterBox(x, c, t) {
    const s = Math.round(base * (c.size ?? 0.06)), k = clamp((t - c.t0 - (c.delay ?? 0.15)) / (c.dur ?? 1.2)), v = lerp(c.from ?? 0, c.to ?? 100, EASE.out(k));
    const str = (c.prefix || '') + fmtNum(v, c) + (c.suffix || ''), final = (c.prefix || '') + fmtNum(c.to ?? 100, c) + (c.suffix || '');
    x.font = F(700, s); const w = x.measureText(final).width + s * 1.1, h = s * 1.55;
    return { s, str, w, h, cx: W * (c.x ?? 0.5), cy: H * (c.y ?? (wide ? 0.18 : 0.29)) };
  }
  function drawCounter(x, c, t) {
    const k = clamp((t - c.t0) / 0.3), out = clamp((c.t1 - t) / 0.2); if (k <= 0 || out <= 0) return;
    const B = counterBox(x, c, t), st = STYLES[c.style || 'yellow'];
    x.save(); x.globalAlpha = clamp(k * 3) * out; x.translate(B.cx, B.cy); const sc = 0.6 + 0.4 * EASE.spring(k); x.scale(sc, sc);
    x.shadowColor = 'rgba(15,8,25,0.3)'; x.shadowBlur = B.h * 0.25; x.shadowOffsetY = B.h * 0.08;
    rr(x, -B.w / 2, -B.h / 2, B.w, B.h, B.h / 2); x.fillStyle = st.bg; x.fill(); x.shadowColor = 'transparent';
    if (st.line) { x.lineWidth = B.h * 0.07; x.strokeStyle = st.line; x.stroke(); }
    x.font = F(700, B.s); x.fillStyle = st.fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(B.str, 0, B.s * 0.05);
    x.restore();
  }

  return {
    C, fit,
    frame(x, t, { S, chunks }) {
      for (const g of S.tags) if (t >= g.t0 && t < g.t1) drawLabel(x, g, t);
      for (const c of S.charts) if (t >= c.t0 && t < c.t1) drawChart(x, c, t);
      for (const c of S.counters) if (t >= c.t0 && t < c.t1) drawCounter(x, c, t);
      let pi = 0; for (const p of S.pills) if (t >= p.t0 && t < p.t1) drawPill(x, p, t, p.row ?? pi++);
      for (const f of S.flashes) { const k = (t - f.t0) / f.dur; if (k >= 0 && k < 1) { x.save(); x.globalAlpha = f.peak * Math.pow(1 - k, 2); x.fillStyle = f.color; x.fillRect(0, 0, W, H); x.restore(); } }
      if (PIECE.captions !== false) { const ch = captionAt(t, chunks); if (ch) drawCaption(x, t, ch); }
    },
    boxes(x, t, { S, chunks }) {
      const out = [];
      const ch = PIECE.captions !== false ? captionAt(t, chunks) : null;
      if (ch) { const L = captionLayout(x, ch); out.push({ kind: 'caption', text: ch.text, x: L.x0 - L.s * 0.12, y: L.y - L.s * 0.62, w: L.total + L.s * 0.24, h: L.s * 1.24 }); }
      let pi = 0; for (const p of S.pills) if (t >= p.t0 && t < p.t1) { const B = pillBox(x, p, p.row ?? pi++); out.push({ kind: 'pill', text: p.text, x: B.cx - B.w / 2, y: B.cy - B.h / 2, w: B.w, h: B.h }); }
      for (const g of S.tags) if (t >= g.t0 && t < g.t1 && g.sx != null && !g.behind) { const B = labelBox(x, g); out.push({ kind: 'label', text: g.text, x: B.cx - B.w / 2, y: B.cy - B.h / 2, w: B.w, h: B.h, soft: g.soft }); }
      for (const c of S.charts) if (t >= c.t0 && t < c.t1) { const G = chartGeom(c); out.push({ kind: 'chart', text: c.title || 'chart', x: G.cx - G.w / 2, y: G.cy - G.h / 2, w: G.w, h: G.h }); }
      for (const c of S.counters) if (t >= c.t0 && t < c.t1) { const B = counterBox(x, c, t); out.push({ kind: 'counter', text: B.str, x: B.cx - B.w / 2, y: B.cy - B.h / 2, w: B.w, h: B.h }); }
      return out;
    },
  };
}

// SRT cues from the voice words: phrases up to ~42 characters / 7 words, broken at punctuation
export function srtFromVoice(voice) {
  const cues = []; if (!voice) return '';
  for (const L of voice.lines) {
    let cur = [];
    const flush = () => { if (cur.length) cues.push({ t0: cur[0].t0, t1: cur[cur.length - 1].t1, text: cur.map((w) => w.w).join(' ') }); cur = []; };
    for (const w of L.words) { const next = [...cur, w].map((q) => q.w).join(' '); if (cur.length && (next.length > 42 || cur.length >= 7)) flush(); cur.push(w); if (/[.!?;:]["”']?$/.test(w.w) || (/,$/.test(w.w) && cur.length >= 4)) flush(); }
    flush();
  }
  const ts = (s) => { const ms = Math.max(0, Math.round(s * 1000)), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, sec = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
  for (let i = 0; i < cues.length; i++) { const nx = cues[i + 1]; cues[i].end = Math.max(cues[i].t1 + 0.15, cues[i].t0 + 0.6); if (nx) cues[i].end = Math.min(cues[i].end, nx.t0 - 0.02); }
  return cues.map((c, i) => `${i + 1}\n${ts(c.t0)} --> ${ts(c.end)}\n${c.text}\n`).join('\n');
}
export { norm };
