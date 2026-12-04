#!/usr/bin/env node
// toy-diorama renderer: stills, side-by-side comparisons, checks and the final render, through headless Chromium on the GPU.
//   node tools/render.mjs still   <piece> <t1,t2,..|shots|early|late|mid> <out.png> [--format 9:16|16:9] [--thumb 0.3] [--cols 7]
//   node tools/render.mjs frame   <piece> <t> <out.png> [--format F] [--4k]            one full-size frame
//   node tools/render.mjs compare <piece> <ref.mp4> <ours t1,t2..> <ref t1,t2..> <out.png> [--format F] [--cols 4]
//   node tools/render.mjs check   <piece> [--format F]
//   node tools/render.mjs render  <piece> [out.mp4] [--format F] [--4k] [--ss 2] [--workers 3] [--crf 15] [--png] [--keep-frames]
//   node tools/render.mjs remix   <piece> [in.mp4 out.mp4] [--stems]   rebuild the score + mix only; with in/out, copy the video and swap the audio
// GPU: on Windows it asks Chromium for the high-performance GPU (a discrete card if there is one); --igpu keeps the default one.
// Based on event-reel's renderer (MIT, Haider Farooq).
import { createRequire } from 'node:module';
import { spawnSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './server.mjs';

const SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(SKILL, 'package.json'));
const { chromium } = require('playwright');
const argv = process.argv.slice(2); let cmd = argv[0]; if (cmd === 'export') cmd = 'render';
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const flag = (k) => argv.includes('--' + k);
const VALUED = new Set(['--debug', '--format', '--thumb', '--workers', '--cols', '--crf', '--ss', '--quality', '--preset']);
const pos = []; for (let i = 0; i < argv.length; i++) { if (VALUED.has(argv[i])) { i++; continue; } if (!argv[i].startsWith('--')) pos.push(argv[i]); }
const PIECE_DIR = path.resolve(pos[1] || '.');
if (!fs.existsSync(path.join(PIECE_DIR, 'piece.json'))) { console.error(`no piece.json in ${PIECE_DIR}`); process.exit(2); }
const PIECE = JSON.parse(fs.readFileSync(path.join(PIECE_DIR, 'piece.json'), 'utf8'));
const FORMAT = opt('format', (PIECE.formats || ['9:16'])[0]);
const K4 = flag('4k');
const GPU_ARGS = process.platform === 'win32' ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', ...(flag('igpu') ? [] : ['--force_high_performance_gpu'])]
  : process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=vulkan', '--enable-features=Vulkan', '--enable-gpu', '--ignore-gpu-blocklist'];

async function open(srv, browser, extra = '') {
  const [bw, bh] = FORMAT === '16:9' ? [1920, 1080] : FORMAT === '1:1' ? [1080, 1080] : [1080, 1920];
  const ctx = await browser.newContext({ viewport: { width: Math.min(bw, 1920), height: Math.min(bh, 1920) }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/Failed to load resource|GPU stall|GL_CLOSE_PATH/.test(m.text())) console.log(`  [page ${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => console.log('  [page error]', e.message));
  const q = `export=1&format=${encodeURIComponent(FORMAT)}${K4 ? '&scale=2' : ''}${opt('ss') ? `&ss=${opt('ss')}` : ''}${opt('debug') ? `&debug=${opt('debug')}` : ''}${extra}`;
  await page.goto(`http://127.0.0.1:${srv.port}/engine/page.html?${q}`);
  await page.waitForFunction(() => window.READY || window.LOAD_ERROR, null, { timeout: 240000 });
  const err = await page.evaluate(() => window.LOAD_ERROR || null);
  if (err) throw new Error('page failed to load: ' + err);
  return page;
}
async function start() {
  const srv = await serve({ '/engine/': path.join(SKILL, 'engine'), '/three/': path.join(SKILL, 'node_modules', 'three'), '/piece/': PIECE_DIR });
  const browser = await chromium.launch({ args: flag('no-gpu') ? [] : GPU_ARGS });
  return { srv, browser, done: async () => { await browser.close(); await srv.close(); } };
}
async function gpuName(page) { return page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' }); if (!gl) return 'none'; const e = gl.getExtension('WEBGL_debug_renderer_info'); return String(e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); }); }
const frameB64 = (page, t, type = 'image/jpeg', q = 0.97) => page.evaluate(([tt, ty, qq]) => { window.renderFrame(tt); return document.getElementById('c').toDataURL(ty, qq).split(',')[1]; }, [t, type, q]);
// Voice-over mix. The score (music + effects) sits musicDb under the voice and a sidechain compressor keyed on the
// voice ducks it about 9 dB further while someone speaks (the old 0.05 / 2.5 setting dipped about 3 dB, and a cheer
// under a line could cover words), then the mix is normalised to -14 LUFS. Per piece: piece.json "duck": { ... } or false.
const DUCK = { threshold: 0.02, ratio: 3, attack: 15, release: 400 };
const duckFilter = () => { if (PIECE.duck === false) return null; const d = { ...DUCK, ...(PIECE.duck || {}) }; return `sidechaincompress=threshold=${d.threshold}:ratio=${d.ratio}:attack=${d.attack}:release=${d.release}`; };
function mixAudio(score, voice, wav, dur) {
  const hasV = fs.existsSync(voice), mus = PIECE.musicDb ?? -11, dk = duckFilter(), LN = 'loudnorm=I=-14:TP=-1.5:LRA=9';
  let args;
  if (hasV && score) args = ['-i', score, '-i', voice, '-filter_complex', `[1:a]aresample=48000,aformat=channel_layouts=stereo,apad,asplit=2[v][k];[0:a]aresample=48000,aformat=channel_layouts=stereo,volume=${mus}dB[s];` + (dk ? `[s][k]${dk}[d];` : '[k]anullsink;[s]anull[d];') + `[d][v]amix=inputs=2:normalize=0:duration=first,${LN}[o]`, '-map', '[o]'];
  else if (hasV) args = ['-i', voice, '-af', `aresample=48000,aformat=channel_layouts=stereo,apad,${LN}`];
  else if (score) args = ['-i', score, '-af', LN];
  if (!args) return false;
  const r = spawnSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', ...args, '-ar', '48000', '-t', dur, wav], { stdio: 'inherit' });
  if (r.status !== 0) { console.error('audio mix failed'); process.exit(1); }
  return true;
}
const lufsOf = (file) => { const r = spawnSync('ffmpeg', ['-nostats', '-i', file, '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'], { encoding: 'utf8' }); const m = /I:\s+(-?[\d.]+) LUFS/.exec(r.stderr || ''); return m ? m[1] : null; };
const timesFor = (spec, meta) => { const frac = { shots: 0.6, early: 0.15, late: 0.88, mid: 0.5 }[spec]; return frac != null ? meta.shots.map((s) => +(s.t0 + (s.t1 - s.t0) * frac).toFixed(2)) : String(spec).split(',').map(Number); };

if (cmd === 'still') {
  const spec = String(pos[2] || '1'); const outPng = path.resolve(pos[3] || path.join(PIECE_DIR, 'look.png')), scale = Number(opt('thumb', '0.3')), cols0 = Number(opt('cols', '0'));
  const E = await start(); const page = await open(E.srv, E.browser);
  const meta = await page.evaluate(() => window.TIMELINE);
  console.log(`gpu: ${await gpuName(page)} | ${meta.width}x${meta.height} ss ${meta.ss} ${meta.duration.toFixed(2)}s, ${meta.shots.length} shots`);
  const times = timesFor(spec, meta);
  const labels = times.map((t) => { const s = meta.shots.filter((q) => q.t0 <= t).pop(); return `${t.toFixed(2)}s ${s ? s.key : ''}`; });
  const cols = cols0 || Math.min(times.length, 8);
  const t0 = Date.now();
  const b64 = await page.evaluate(async ([ts, sc, cols, labels]) => {
    const src = document.getElementById('c'), w = Math.round(src.width * sc), h = Math.round(src.height * sc), pad = 8, rows = Math.ceil(ts.length / cols);
    const strip = document.createElement('canvas'); strip.width = cols * (w + pad) + pad; strip.height = rows * (h + pad + 30) + pad; const x = strip.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, strip.width, strip.height); x.font = '600 18px Arial'; x.fillStyle = '#222'; x.imageSmoothingQuality = 'high';
    ts.forEach((t, i) => { const cx = pad + (i % cols) * (w + pad), cy = pad + Math.floor(i / cols) * (h + pad + 30); window.renderFrame(t); x.drawImage(src, cx, cy, w, h); x.fillText(labels[i], cx + 4, cy + h + 21); });
    return strip.toDataURL('image/png').split(',')[1];
  }, [times, scale, cols, labels]);
  fs.writeFileSync(outPng, Buffer.from(b64, 'base64'));
  console.log(`wrote ${outPng} (${times.length} frames, ${((Date.now() - t0) / times.length).toFixed(0)} ms each)`);
  await E.done();
} else if (cmd === 'frame') {
  const t = Number(pos[2] || 1), outPng = path.resolve(pos[3] || path.join(PIECE_DIR, 'frame.png'));
  const E = await start(); const page = await open(E.srv, E.browser);
  const meta = await page.evaluate(() => window.TIMELINE);
  const t0 = Date.now(); const b64 = await frameB64(page, t, 'image/png', 1);
  fs.writeFileSync(outPng, Buffer.from(b64, 'base64')); console.log(`gpu: ${await gpuName(page)} | ${meta.width}x${meta.height} ss ${meta.ss} | wrote ${outPng} in ${Date.now() - t0} ms`);
  await E.done();
} else if (cmd === 'compare') {
  // ours vs a reference video at matching moments, as pairs in a grid (look at what reads soft or cheap)
  const ref = path.resolve(pos[2]), ours = String(pos[3]).split(',').map(Number), refs = String(pos[4]).split(',').map(Number), outPng = path.resolve(pos[5] || 'compare.png'), cols = Number(opt('cols', '4'));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'td-cmp-'));
  const E = await start(); const page = await open(E.srv, E.browser);
  const meta = await page.evaluate(() => window.TIMELINE);
  const ext = (t) => (t < 0 ? 0 : t);
  for (let i = 0; i < ours.length; i++) {
    fs.writeFileSync(path.join(tmp, `o${i}.png`), Buffer.from(await frameB64(page, ext(ours[i]), 'image/png', 1), 'base64'));
    spawnSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(refs[i] ?? refs[refs.length - 1]), '-i', ref, '-frames:v', '1', path.join(tmp, `r${i}.png`)]);
  }
  await E.done();
  const ph = 640, inputs = [], filt = [];
  ours.forEach((_, i) => { inputs.push('-i', path.join(tmp, `o${i}.png`), '-i', path.join(tmp, `r${i}.png`)); filt.push(`[${2 * i}]scale=-2:${ph}[a${i}];[${2 * i + 1}]scale=-2:${ph}[b${i}];[a${i}][b${i}]hstack,pad=iw+16:ih+16:8:8:white[p${i}]`); });
  const n = ours.length, rows = Math.ceil(n / cols), lay = [];
  const pw = `w0`; for (let i = 0; i < n; i++) { const c = i % cols, r = Math.floor(i / cols); lay.push(`${c === 0 ? '0' : Array.from({ length: c }, () => 'w0').join('+')}_${r === 0 ? '0' : Array.from({ length: r }, () => 'h0').join('+')}`); }
  const fc = filt.join(';') + ';' + ours.map((_, i) => `[p${i}]`).join('') + (n > 1 ? `xstack=inputs=${n}:layout=${lay.join('|')}:fill=white` : 'null');
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', fc, '-frames:v', '1', outPng], { stdio: 'inherit' });
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(r.status === 0 ? `wrote ${outPng} (ours left, reference right; ${meta.width}x${meta.height})` : 'compare failed');
} else if (cmd === 'check') {
  const E = await start(); const page = await open(E.srv, E.browser);
  const meta = await page.evaluate(() => window.TIMELINE);
  const W = meta.width, H = meta.height, wide = W > H, issues = [], notes = [];
  console.log(`gpu: ${await gpuName(page)} | ${W}x${H} ${meta.duration.toFixed(2)}s, ${meta.shots.length} shots, ${meta.chunks} caption fragments${meta.estimated ? ' (voice ESTIMATED: run voice first)' : ''}`);
  for (const s of meta.shots) if (!s.hasScene) issues.push(`shot "${s.key}" has no scene (default used)`);
  // Shorts UI: buttons on the right of the lower half, title and channel over the bottom fifth
  const safe = wide ? { x0: W * 0.04, x1: W * 0.96, y0: H * 0.04, y1: H * 0.96 } : { x0: W * 0.05, x1: W * 0.95, xLow: W * 0.86, yLow: H * 0.45, y0: H * 0.06, y1: H * 0.8 };
  const hard = new Set(['caption', 'pill', 'chart', 'counter']);
  let n = 0;
  for (let t = 0.05; t < meta.duration; t += 0.25) {
    const boxes = await page.evaluate((tt) => window.textBoxes(tt), t); n++;
    for (const b of boxes) {
      const x1 = safe.xLow && b.y + b.h > safe.yLow ? safe.xLow : safe.x1;
      if (b.x < safe.x0 || b.x + b.w > x1 || b.y < safe.y0 || b.y + b.h > safe.y1) (hard.has(b.kind) ? issues : notes).push(`${t.toFixed(2)}s ${b.kind} "${b.text}" outside the safe zone`);
    }
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j]; if (!(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h)) continue;
      if (a.soft || b.soft) { notes.push(`${t.toFixed(2)}s ${a.kind} "${a.text}" overlaps ${b.kind} "${b.text}"`); continue; }
      issues.push(`${t.toFixed(2)}s ${a.kind} "${a.text}" overlaps ${b.kind} "${b.text}"`);
    }
  }
  const probe = [0.5, meta.duration * 0.37, meta.duration * 0.71].map((t) => Math.min(meta.duration - 0.05, t));
  const sig = (p, t) => p.evaluate((tt) => { window.renderFrame(tt); const c = document.getElementById('c'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, B = 24, out = []; for (let by = 0; by < c.height; by += B) for (let bx = 0; bx < c.width; bx += B) { let s = 0, n = 0; for (let y = by; y < Math.min(by + B, c.height); y += 2) for (let x = bx; x < Math.min(bx + B, c.width); x += 2) { const i = (y * c.width + x) * 4; s += d[i] + d[i + 1] + d[i + 2]; n += 3; } out.push(s / n); } return out; }, t);
  const h1 = []; for (const t of probe) h1.push(await sig(page, t));
  const page2 = await open(E.srv, E.browser); const h2 = []; for (const t of [...probe].reverse()) h2.unshift(await sig(page2, t));
  let worst = 0; h1.forEach((a, i) => a.forEach((v, j) => { worst = Math.max(worst, Math.abs(v - h2[i][j])); }));
  const det = worst < 1.0, uniq = [...new Set(issues)], soft = [...new Set(notes)];
  console.log(`text: ${uniq.length ? 'FAIL' : 'PASS'} (${n} samples)`);
  for (const u of uniq.slice(0, 25)) console.log('  -', u);
  if (uniq.length > 25) console.log(`  ... ${uniq.length - 25} more`);
  if (soft.length) { console.log(`notes (${soft.length}, not failures):`); for (const u of soft.slice(0, 8)) console.log('  ~', u); }
  console.log(`deterministic: ${det} (largest block difference ${worst.toFixed(3)}/255)`);
  await E.done();
  process.exit(uniq.length || !det ? 1 : 0);
} else if (cmd === 'render') {
  const outMp4 = pos[2] ? path.resolve(pos[2]) : null, workers = Number(opt('workers', K4 ? '2' : '3')), png = flag('png');
  const tag = `${FORMAT.replace(':', 'x')}${K4 ? '-4k' : ''}`;
  const RENDERS = path.join(PIECE_DIR, 'renders'), FR = path.join(PIECE_DIR, `frames-${tag}`);
  fs.mkdirSync(RENDERS, { recursive: true }); fs.rmSync(FR, { recursive: true, force: true }); fs.mkdirSync(FR, { recursive: true });
  const E = await start();
  const first = await open(E.srv, E.browser);
  const meta = await first.evaluate(() => window.TIMELINE);
  console.log(`gpu: ${await gpuName(first)} | ${meta.width}x${meta.height} ss ${meta.ss}, ${meta.frames} frames @ ${meta.fps}fps (${meta.duration.toFixed(2)}s)${meta.estimated ? ' WARNING: voice estimated' : ''}`);
  const pages = [first]; for (let i = 1; i < workers; i++) pages.push(await open(E.srv, E.browser));
  const t0 = Date.now(), N = meta.frames, per = Math.ceil(N / workers); let done = 0;
  const ext = png ? 'png' : 'jpg', type = png ? 'image/png' : 'image/jpeg', quality = Number(opt('quality', '0.97'));
  await Promise.all(pages.map(async (page, w) => {
    for (let i = w * per; i < Math.min(N, (w + 1) * per); i++) {
      const b64 = await frameB64(page, i / meta.fps, type, quality);
      fs.writeFileSync(path.join(FR, `f${String(i).padStart(5, '0')}.${ext}`), Buffer.from(b64, 'base64'));
      if (++done % 150 === 0) console.log(`  ${done}/${N} frames, ${((Date.now() - t0) / done).toFixed(0)} ms/frame`);
    }
  }));
  console.log(`frames written in ${((Date.now() - t0) / 1000).toFixed(1)}s (${((Date.now() - t0) / N).toFixed(0)} ms/frame)`);
  const wav = path.join(RENDERS, 'audio.wav'), score = path.join(RENDERS, 'score.wav'), voice = path.join(PIECE_DIR, 'voice', 'voice.wav');
  const sb64 = flag('no-audio') ? null : await first.evaluate(async () => await window.renderAudioWav());
  if (sb64) fs.writeFileSync(score, Buffer.from(sb64, 'base64'));
  const srt = await first.evaluate(() => window.captionsSrt());
  await E.done();
  const dur = (N / meta.fps).toFixed(3);
  const args = mixAudio(sb64 ? score : null, voice, wav, dur);
  const final = path.join(RENDERS, `final-${tag}.mp4`);
  const crf = opt('crf', PIECE.crf ?? (K4 ? 16 : 15));
  // high-bitrate H.264: slow preset, animation tuning, light deblocking so outlines stay crisp, aq-mode 3 against banding
  // (4K: medium preset, short lookahead and 4 threads, which keeps x264 near 1.5 GB of RAM instead of 4 GB)
  const vargs = ['-y', '-hide_banner', '-loglevel', 'error', '-framerate', String(meta.fps), '-i', path.join(FR, `f%05d.${ext}`), ...(args ? ['-i', wav, '-map', '0:v:0', '-map', '1:a:0', '-c:a', 'aac', '-b:a', '256k'] : []),
    '-c:v', 'libx264', '-preset', opt('preset', K4 ? 'medium' : 'slow'), '-tune', 'animation', '-crf', String(crf), '-x264-params', `aq-mode=3:aq-strength=0.9:deblock=-1,-1${K4 ? ':rc-lookahead=20:threads=4' : ''}`, '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-r', String(meta.fps), '-frames:v', String(N), '-movflags', '+faststart', final];
  const r = spawnSync('ffmpeg', vargs, { stdio: 'inherit' });
  if (r.status !== 0) { console.error('ffmpeg encode failed'); process.exit(1); }
  fs.writeFileSync(path.join(RENDERS, `captions-${tag}.srt`), srt);
  if (!flag('keep-frames')) fs.rmSync(FR, { recursive: true, force: true });
  const lufs = spawnSync('ffmpeg', ['-nostats', '-i', final, '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'], { encoding: 'utf8' });
  const I = /I:\s+(-?[\d.]+) LUFS/.exec(lufs.stderr || '');
  console.log(`wrote ${final} (${(fs.statSync(final).size / 1e6).toFixed(1)} MB${I ? `, ${I[1]} LUFS` : ''}) + captions in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  if (outMp4) { fs.copyFileSync(final, outMp4); fs.copyFileSync(path.join(RENDERS, `captions-${tag}.srt`), outMp4.replace(/\.mp4$/i, '.srt')); console.log('->', outMp4); }
} else if (cmd === 'remix') {
  // rebuild the score and the mix without rendering frames (e.g. after changing musicDb, duck or an sfx gain);
  // with in.mp4 + out.mp4 the video stream is copied as is and only the audio is replaced
  const inMp4 = pos[2] ? path.resolve(pos[2]) : null, outMp4 = pos[3] ? path.resolve(pos[3]) : null;
  if (inMp4 && !outMp4) { console.error('usage: remix <piece> [in.mp4 out.mp4] [--stems]'); process.exit(2); }
  const RENDERS = path.join(PIECE_DIR, 'renders'); fs.mkdirSync(RENDERS, { recursive: true });
  const E = await start();
  const first = await open(E.srv, E.browser);
  const meta = await first.evaluate(() => window.TIMELINE);
  const sb64 = await first.evaluate(async () => await window.renderAudioWav());
  await E.done();
  const score = path.join(RENDERS, 'score.wav'), wav = path.join(RENDERS, 'audio.wav'), voice = path.join(PIECE_DIR, 'voice', 'voice.wav');
  if (sb64) fs.writeFileSync(score, Buffer.from(sb64, 'base64'));
  const dur = (meta.frames / meta.fps).toFixed(3);
  if (!mixAudio(sb64 ? score : null, voice, wav, dur)) { console.error('nothing to mix (no voice and no score)'); process.exit(1); }
  console.log(`wrote ${wav} (${lufsOf(wav)} LUFS)${flag('stems') ? ` + ${score}` : ''}`);
  if (outMp4) {
    const r = spawnSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', inMp4, '-i', wav, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', outMp4], { stdio: 'inherit' });
    if (r.status !== 0) { console.error('mux failed'); process.exit(1); }
    console.log(`-> ${outMp4} (${(fs.statSync(outMp4).size / 1e6).toFixed(1)} MB, ${lufsOf(outMp4)} LUFS)`);
  }
  if (!flag('stems')) fs.rmSync(score, { force: true });
} else {
  console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1, 9).join('\n'));
}
