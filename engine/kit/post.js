// toy-diorama crisp renderer. Per frame:
//   1. colour pass at `ss` x the output size (supersampling; linear HDR, half float)
//   2. G-buffer pass at the same size: view normal (octahedral), object id + outline weight, linear depth (float)
//   3. outline composite: silhouettes from the bend of inverse depth (planes never trigger it), creases from normals,
//      object boundaries from ids, drawn on the near side only, line colour tinted by the surface; depth of field
//      circle of confusion written to alpha
//   4. downsample to the output size with a box filter (the supersampling anti-aliasing)
//   5. bokeh depth of field (golden-angle gather, foreground bleeds over, background never bleeds onto sharp foreground)
//   6. bloom (three.js UnrealBloomPass, tasteful threshold)
//   7. grade: whip-blur transitions, exposure, neutral tone mapping, saturation, contrast, vignette, fades,
//      sRGB encode and triangular dither (no banding in pastel skies)
import * as THREE from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { hashStr } from './core.js';

const QUAD_VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const G_VS = `
#include <common>
#include <batching_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
uniform float uId;
varying vec3 vN; varying float vZ; varying float vId;
void main() {
  #include <batching_vertex>
  #include <beginnormal_vertex>
  #include <morphinstance_vertex>
  #include <morphnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  #include <morphtarget_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
  #include <clipping_planes_vertex>
  vN = normalize(transformedNormal); vZ = -mvPosition.z;
  #ifdef USE_INSTANCING
    vId = mod(uId + float(gl_InstanceID) * 37.0, 2000.0);
  #else
    vId = uId;
  #endif
}`;
const G_FS = `
#include <clipping_planes_pars_fragment>
uniform float uW;
varying vec3 vN; varying float vZ; varying float vId;
vec2 octEncode(vec3 n) { n /= (abs(n.x) + abs(n.y) + abs(n.z)); return n.z >= 0.0 ? n.xy : (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0); }
void main() {
  #include <clipping_planes_fragment>
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  gl_FragColor = vec4(octEncode(n), floor(vId + 0.5) + (1.0 - clamp(uW, 0.0, 1.0)) * 0.49, vZ);
}`;

const EDGE_FS = `
uniform sampler2D tColor, tG; uniform vec2 texel;
uniform float uR, uLineK, uNormT, uDepthT, uFocus, uAperture, uMaxCoc, uFadeNear, uFadeFar, uRefDist, uInkMix, uSS, uBand;
uniform vec3 uInk;
varying vec2 vUv;
vec3 octDecode(vec2 e) { vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y)); if (n.z < 0.0) n.xy = (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0); return normalize(n); }
void main() {
  vec4 c = texture2D(tColor, vUv);
  vec4 g0 = texture2D(tG, vUv);
  float d0 = g0.a;
  bool sky = d0 > 50000.0 || d0 <= 0.0;
  float fw = fract(g0.b), w0 = 1.0 - fw * 2.0 / 0.98; w0 = clamp(w0, 0.0, 1.0);
  float edge = 0.0;
  if (!sky && w0 > 0.001) {
    vec3 n0 = octDecode(g0.rg); float id0 = floor(g0.b);
    float iz0 = 1.0 / d0;
    float r = uR * clamp(pow(uRefDist / d0, 0.3), 0.62, 1.0);
    float sil = 0.0, crease = 0.0;
    for (int k = 0; k < 6; k++) { // outer ring: 6 opposite pairs = 12 directions
      float a = float(k) * 0.5235988;
      vec2 o = vec2(cos(a), sin(a)) * r * texel;
      vec4 ga = texture2D(tG, vUv + o), gb = texture2D(tG, vUv - o);
      float da = ga.a <= 0.0 ? 1e6 : ga.a, db = gb.a <= 0.0 ? 1e6 : gb.a;
      float iza = 1.0 / da, izb = 1.0 / db;
      float lap = (2.0 * iz0 - iza - izb) / iz0; // > 0: this pixel sits in front of the line through its neighbours
      float jumpA = (iz0 - iza) / iz0, jumpB = (iz0 - izb) / iz0;
      float s = smoothstep(uDepthT, uDepthT * 2.0, lap) * step(uDepthT * 0.5, max(jumpA, jumpB));
      float idA = (floor(ga.b) != id0 && iza <= iz0 * 1.003 && ga.a > 0.0) ? 1.0 : 0.0;
      float idB = (floor(gb.b) != id0 && izb <= iz0 * 1.003 && gb.a > 0.0) ? 1.0 : 0.0;
      sil = max(sil, max(s, max(idA, idB)));
    }
    for (int k = 0; k < 4; k++) { // inner ring: creases (both sides, so half the radius)
      float a = float(k) * 0.7853982 + 0.3927;
      vec2 o = vec2(cos(a), sin(a)) * r * 0.5 * texel;
      vec4 ga = texture2D(tG, vUv + o), gb = texture2D(tG, vUv - o);
      float ca = ga.a > 0.0 && ga.a < 50000.0 ? 1.0 - dot(n0, octDecode(ga.rg)) : 0.0;
      float cb = gb.a > 0.0 && gb.a < 50000.0 ? 1.0 - dot(n0, octDecode(gb.rg)) : 0.0;
      float sameA = floor(ga.b) == id0 ? 1.0 : 0.0, sameB = floor(gb.b) == id0 ? 1.0 : 0.0;
      crease = max(crease, smoothstep(uNormT, uNormT * 1.7, max(ca * sameA, cb * sameB)));
      float idA = (floor(ga.b) != id0 && 1.0 / max(ga.a, 1e-4) <= iz0 * 1.003 && ga.a > 0.0) ? 1.0 : 0.0;
      float idB = (floor(gb.b) != id0 && 1.0 / max(gb.a, 1e-4) <= iz0 * 1.003 && gb.a > 0.0) ? 1.0 : 0.0;
      sil = max(sil, max(idA, idB));
    }
    edge = max(sil, crease) * w0 * uLineK * (1.0 - 0.65 * smoothstep(uFadeNear, uFadeFar, d0));
  }
  vec3 lineCol = mix(uInk, c.rgb * 0.16, uInkMix);
  c.rgb = mix(c.rgb, lineCol, edge);
  float rel = sky ? 1.0 : 1.0 - uFocus / d0; // < 0 in front of the focus, > 0 behind it\n  float coc = sign(rel) * max(abs(rel) - uBand, 0.0) / (1.0 - uBand) * uAperture;
  gl_FragColor = vec4(c.rgb, clamp(coc, -uMaxCoc, uMaxCoc));
}`;

const DOWN_FS = `
uniform sampler2D tIn; uniform vec2 srcTexel; uniform float uSS;
varying vec2 vUv;
void main() {
  float n = ceil(uSS - 0.01); vec4 acc = vec4(0.0); float tot = 0.0;
  for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) {
    if (float(i) >= n || float(j) >= n) continue;
    vec2 o = (vec2(float(i), float(j)) - (n - 1.0) * 0.5) * (uSS / n);
    acc += texture2D(tIn, vUv + o * srcTexel); tot += 1.0;
  }
  gl_FragColor = acc / tot;
}`;

const DOF_FS = `
uniform sampler2D tIn; uniform vec2 texel; uniform float uMax; uniform int uN;
varying vec2 vUv;
const float GA = 2.39996323;
void main() {
  vec4 c0 = texture2D(tIn, vUv);
  float r0 = abs(c0.a);
  if (uMax < 0.5) { gl_FragColor = vec4(c0.rgb, c0.a); return; }
  vec3 acc = c0.rgb; float tot = 1.0;
  for (int i = 1; i < 160; i++) {
    if (i >= uN) break;
    float fi = float(i);
    float rad = uMax * sqrt(fi / float(uN));
    float ang = fi * GA;
    vec4 s = texture2D(tIn, vUv + vec2(cos(ang), sin(ang)) * rad * texel);
    float rs = abs(s.a);
    if (s.a > c0.a) rs = min(rs, r0 * 2.0); // behind us: cannot spread over a sharper pixel in front
    float m = smoothstep(rad - 0.75, rad + 0.75, rs);
    acc += mix(acc / tot, s.rgb, m); tot += 1.0;
  }
  gl_FragColor = vec4(acc / tot, c0.a);
}`;

const GRADE_FS = `
uniform sampler2D tIn; uniform vec2 texel; uniform float uExposure, uSat, uContrast, uVig, uWhip, uZoom, uFade, uFrame, uDither, uLift, uWarm;
uniform vec2 uWhipDir; uniform vec3 uFadeCol;
varying vec2 vUv;
vec3 neutral(vec3 color) {
  const float startCompression = 0.8 - 0.04; const float desaturation = 0.15;
  float x = min(color.r, min(color.g, color.b)); float offset = x < 0.08 ? x - 6.25 * x * x : 0.04; color -= offset;
  float peak = max(color.r, max(color.g, color.b)); if (peak < startCompression) return color;
  const float d = 1.0 - startCompression; float newPeak = 1.0 - d * d / (peak + d - startCompression); color *= newPeak / peak;
  float g = 1.0 - 1.0 / (desaturation * (peak - newPeak) + 1.0); return mix(color, newPeak * vec3(1.0), g);
}
float h12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 toSRGB(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
void main() {
  vec2 uv = (vUv - 0.5) / (1.0 + uZoom) + 0.5;
  vec3 col;
  if (uWhip > 0.0005) { vec3 acc = vec3(0.0); for (int i = 0; i < 24; i++) { float f = float(i) / 23.0 - 0.5; acc += texture2D(tIn, uv + uWhipDir * f * uWhip).rgb; } col = acc / 24.0; }
  else col = texture2D(tIn, uv).rgb;
  col *= uExposure;
  col = neutral(col);
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = max(mix(vec3(l), col, uSat), 0.0);
  col *= mix(vec3(1.0), vec3(1.03, 1.0, 0.96), uWarm);
  vec3 s = toSRGB(clamp(col, 0.0, 1.0));
  s = (s - 0.5) * uContrast + 0.5 + uLift * (1.0 - s);
  vec2 q = vUv - 0.5; float vg = smoothstep(0.42, 0.95, length(q * vec2(1.0, 1.0))); s *= 1.0 - uVig * vg;
  s = mix(s, uFadeCol, uFade);
  float dn = (h12(gl_FragCoord.xy + uFrame * 17.0) - h12(gl_FragCoord.xy * 1.37 + uFrame * 29.0 + 11.0)) * uDither / 255.0;
  gl_FragColor = vec4(clamp(s + dn, 0.0, 1.0), 1.0);
}`;

const DEBUG_FS = `
uniform sampler2D tG; uniform int uMode; varying vec2 vUv;
vec3 octDecode(vec2 e) { vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y)); if (n.z < 0.0) n.xy = (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0); return normalize(n); }
void main() { vec4 g = texture2D(tG, vUv); vec3 c;
  if (uMode == 0) c = octDecode(g.rg) * 0.5 + 0.5; else if (uMode == 1) c = vec3(fract(g.a / 10.0)); else { float id = floor(g.b); c = fract(vec3(id * 0.137, id * 0.731, id * 0.419)); if (g.a <= 0.0) c = vec3(0.0); }
  gl_FragColor = vec4(c, 1.0); }`;

export function makeCrisp(renderer, W, H, opts = {}) {
  const SS = opts.ss ?? 2, RW = Math.round(W * SS), RH = Math.round(H * SS);
  const msaa = opts.msaa ?? 0;
  const rtColor = new THREE.WebGLRenderTarget(RW, RH, { type: THREE.HalfFloatType, samples: msaa, depthBuffer: true });
  const rtG = new THREE.WebGLRenderTarget(RW, RH, { type: THREE.FloatType, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const rtEdge = new THREE.WebGLRenderTarget(RW, RH, { type: THREE.HalfFloatType, depthBuffer: false });
  const rtA = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false });
  const rtB = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false });
  const gMat = new THREE.ShaderMaterial({ vertexShader: G_VS, fragmentShader: G_FS, uniforms: { uId: { value: 0 }, uW: { value: 1 } }, side: THREE.DoubleSide, clipping: true });
  const edgeMat = new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: EDGE_FS, uniforms: {
    tColor: { value: rtColor.texture }, tG: { value: rtG.texture }, texel: { value: new THREE.Vector2(1 / RW, 1 / RH) },
    uR: { value: 3 }, uLineK: { value: 1 }, uNormT: { value: 0.3 }, uDepthT: { value: 0.06 }, uFocus: { value: 10 }, uAperture: { value: 10 }, uMaxCoc: { value: 24 },
    uFadeNear: { value: 60 }, uFadeFar: { value: 300 }, uRefDist: { value: 8 }, uInkMix: { value: 0.3 }, uBand: { value: 0.2 }, uInk: { value: new THREE.Color('#1c1522') }, uSS: { value: SS } } });
  const downMat = new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: DOWN_FS, uniforms: { tIn: { value: rtEdge.texture }, srcTexel: { value: new THREE.Vector2(1 / RW, 1 / RH) }, uSS: { value: SS } } });
  const dofMat = new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: DOF_FS, uniforms: { tIn: { value: null }, texel: { value: new THREE.Vector2(1 / W, 1 / H) }, uMax: { value: 16 }, uN: { value: 96 } } });
  const gradeMat = new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: GRADE_FS, uniforms: {
    tIn: { value: null }, texel: { value: new THREE.Vector2(1 / W, 1 / H) }, uExposure: { value: 1 }, uSat: { value: 1.08 }, uContrast: { value: 1.03 }, uVig: { value: 0.12 },
    uWhip: { value: 0 }, uWhipDir: { value: new THREE.Vector2(1, 0) }, uZoom: { value: 0 }, uFade: { value: 0 }, uFadeCol: { value: new THREE.Color('#000000') }, uFrame: { value: 0 }, uDither: { value: 1.6 }, uLift: { value: 0 }, uWarm: { value: 0 } } });
  for (const m of [edgeMat, downMat, dofMat, gradeMat]) { m.depthTest = false; m.depthWrite = false; }
  const quad = new FullScreenQuad(null);
  const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.3, 0.5, 0.92);
  const black = new THREE.Color(0, 0, 0);
  let nextId = 1;
  const groupIds = new Map();

  function onG(renderer, scene, camera, geometry, material) {
    if (material !== gMat) return;
    gMat.uniforms.uId.value = this.userData._gid; gMat.uniforms.uW.value = this.userData._gw; gMat.uniformsNeedUpdate = true;
  }
  // which objects go into the G-buffer, with which id and outline weight
  function prepare(scene) {
    const hidden = [];
    const walk = (o, grp, w) => {
      if (!o.visible) return;
      if (o.userData.noLines) { hidden.push(o); o.visible = false; return; }
      const g2 = o.userData.lineGroup != null ? o.userData.lineGroup : grp;
      const w2 = o.userData.line != null ? o.userData.line : w;
      if (o.isMesh || o.isInstancedMesh || o.isSkinnedMesh) {
        const m = Array.isArray(o.material) ? o.material[0] : o.material;
        const transparent = m && m.transparent && (m.opacity ?? 1) < 0.9;
        if (transparent || (m && m.blending === THREE.AdditiveBlending) || o.isPoints || o.isSprite) { hidden.push(o); o.visible = false; return; }
        if (o.userData._gid == null) {
          if (g2 != null) { if (!groupIds.has(g2)) groupIds.set(g2, 1 + (hashStr(String(g2)) % 1900)); o.userData._gid = groupIds.get(g2); }
          else { o.userData._gid = nextId; nextId = (nextId % 1900) + 1; }
        }
        const mw = m && m.userData && m.userData.line != null ? m.userData.line : 1;
        o.userData._gw = (o.userData.line != null ? o.userData.line : w2 != null ? w2 : 1) * mw;
        if (o.onBeforeRender !== onG) o.onBeforeRender = onG;
      } else if (o.isLine || o.isPoints || o.isSprite) { hidden.push(o); o.visible = false; return; }
      for (const ch of o.children) walk(ch, g2, w2);
    };
    walk(scene, null, null);
    return hidden;
  }
  return {
    SS, RW, RH, bloom,
    resetIds() { nextId = 1; groupIds.clear(); },
    // P: { lineWidth (output px), lineK, ink, inkMix, normT, depthT, fadeNear, fadeFar, refDist, focus, aperture (output px), maxCoc, dofN,
    //      bloom: [strength, radius, threshold], exposure, sat, contrast, vig, whip, whipDir, zoom, fade, fadeCol, frame, lift, warm }
    render(scene, camera, P) {
      const prevBg = scene.background;
      // 1. colour
      renderer.setRenderTarget(rtColor); renderer.setClearColor(black, 1); renderer.clear(); renderer.render(scene, camera);
      // 2. G-buffer
      const hidden = prepare(scene);
      const bgSave = scene.background, fogSave = scene.fog; scene.background = null; scene.fog = null;
      scene.overrideMaterial = gMat;
      const shadowAuto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = false;
      renderer.setRenderTarget(rtG); renderer.setClearColor(new THREE.Color(0, 0, 0), 0); renderer.clear(); renderer.render(scene, camera);
      renderer.shadowMap.autoUpdate = shadowAuto;
      scene.overrideMaterial = null; scene.background = bgSave; scene.fog = fogSave;
      for (const o of hidden) o.visible = true;
      if (P.debug) { const dm = new THREE.ShaderMaterial({ vertexShader: QUAD_VS, fragmentShader: DEBUG_FS, uniforms: { tG: { value: rtG.texture }, uMode: { value: { normal: 0, depth: 1, id: 2 }[P.debug] ?? 0 } } }); quad.material = dm; renderer.setRenderTarget(null); quad.render(renderer); dm.dispose(); return; }
      // 3. outlines + circle of confusion
      const U = edgeMat.uniforms;
      U.uR.value = (P.lineWidth ?? 2.2) * SS; U.uLineK.value = P.lineK ?? 1; U.uNormT.value = P.normT ?? 0.28; U.uDepthT.value = P.depthT ?? 0.05;
      U.uFocus.value = P.focus ?? 10; U.uAperture.value = (P.aperture ?? 0) * (W / 1080) * (P.formatScale ?? 1); U.uMaxCoc.value = (P.maxCoc ?? 22) * (W / 1080);
      U.uFadeNear.value = P.fadeNear ?? 80; U.uFadeFar.value = P.fadeFar ?? 400; U.uRefDist.value = P.refDist ?? 10; U.uInkMix.value = P.inkMix ?? 0.3; U.uBand.value = P.band ?? 0.2; U.uInk.value.set(P.ink || '#1c1522');
      quad.material = edgeMat; renderer.setRenderTarget(rtEdge); quad.render(renderer);
      // 4. downsample
      downMat.uniforms.uSS.value = SS; quad.material = downMat; renderer.setRenderTarget(rtA); quad.render(renderer);
      // 5. depth of field
      const maxR = Math.min(Math.abs(U.uAperture.value) * 1.0 + 0.5, U.uMaxCoc.value);
      let src = rtA;
      if ((P.aperture ?? 0) > 0.05) {
        dofMat.uniforms.tIn.value = rtA.texture; dofMat.uniforms.uMax.value = maxR; dofMat.uniforms.uN.value = Math.min(159, P.dofN ?? Math.round(40 + maxR * 4));
        quad.material = dofMat; renderer.setRenderTarget(rtB); quad.render(renderer); src = rtB;
      }
      // 6. bloom (adds into src)
      const [bs, br, bt] = P.bloom || [0.3, 0.5, 0.92];
      if (bs > 0.001) { bloom.strength = bs; bloom.radius = br; bloom.threshold = bt; bloom.render(renderer, null, src, 0, false); }
      // 7. grade to the canvas
      const G = gradeMat.uniforms;
      G.tIn.value = src.texture; G.uExposure.value = P.exposure ?? 1; G.uSat.value = P.sat ?? 1.08; G.uContrast.value = P.contrast ?? 1.03; G.uVig.value = P.vig ?? 0.12;
      G.uWhip.value = P.whip ?? 0; G.uWhipDir.value.set(...(P.whipDir || [1, 0])); G.uZoom.value = P.zoom ?? 0; G.uFade.value = P.fade ?? 0; G.uFadeCol.value.set(P.fadeCol || '#000000');
      G.uFrame.value = (P.frame ?? 0) % 997; G.uDither.value = P.dither ?? 1.6; G.uLift.value = P.lift ?? 0; G.uWarm.value = P.warm ?? 0;
      quad.material = gradeMat; renderer.setRenderTarget(null); quad.render(renderer);
      scene.background = prevBg;
    },
    dispose() { for (const r of [rtColor, rtG, rtEdge, rtA, rtB]) r.dispose(); gMat.dispose(); edgeMat.dispose(); downMat.dispose(); dofMat.dispose(); gradeMat.dispose(); bloom.dispose(); quad.dispose(); },
  };
}
