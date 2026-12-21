// GLSL cho Galaxy:
// - STAR: Sao từ vựng tương tác (Glow tròn liên tục mượt mà, kích thước theo trạng thái học 0..3)
// - LINE: Đường nối chòm sao 12 cung Hoàng đạo
// - NEBULA: Tinh vân nền không gian sâu
// - AMBIENT: Bụi sao nền dải Ngân hà (Kroupa IMF + Lin-Shu density wave)
// NOTE: Design guidelines & baseline: docs/GALAXY_DESIGN_GUIDELINES.md

import { BACKGROUND_LIFT } from "./galaxyConfig"

export const STAR_VS = `#version 300 es
in vec3 aPos;
in vec3 aColor;
in float aSeed;
in float aState;

uniform mat4 uVP;
uniform float uTime;
uniform float uIntro;
uniform float uScale;
uniform float uHover;
uniform float uHoverT;
uniform float uPrevHover;
uniform float uPrevHoverT;
uniform float uSelected;
uniform float uSelectedT;
uniform float uPrevSelected;
uniform float uPrevSelectedT;
uniform float uMotion;
uniform float uExposure;
uniform float uDpr;

out vec3 vColor;
out float vAlpha;
out float vHot;
out float vState;

void main() {
  vState = aState;

  float t = clamp((uIntro - aSeed * 0.35) / 0.65, 0.0, 1.0);
  float e = 1.0 - pow(1.0 - t, 3.0);

  // Intro xoay mở ngân hà
  float ang = atan(aPos.z, aPos.x) + (1.0 - e) * 3.2;
  float rad = length(aPos.xz) * mix(2.2, 1.0, e);
  vec3 p = vec3(cos(ang) * rad, aPos.y * e, sin(ang) * rad);

  vec4 clip = uVP * vec4(p, 1.0);
  gl_Position = clip;

  float distToCam = max(0.35, clip.w);

  // 1. Phân loại sao theo Hydrogen 75% / 20% / 5%
  float tierScale = 1.0;
  float tierLum = 1.0;
  if (aSeed >= 0.95) {
    tierScale = 1.65; // Luminous Giant
    tierLum = 1.25;
  } else if (aSeed >= 0.75) {
    tierScale = 1.25; // Medium Subgiant
    tierLum = 1.10;
  }

  // 2. Kích thước theo Trạng thái học (0.85x -> 1.10x -> 1.35x -> 1.65x)
  float stateSizeMult = 0.85;
  if (aState > 2.5) stateSizeMult = 1.65;
  else if (aState > 1.5) stateSizeMult = 1.35;
  else if (aState > 0.5) stateSizeMult = 1.10;

  float basePx = 3.2 * tierScale * stateSizeMult;
  basePx *= (0.94 + fract(aSeed * 137.5) * 0.12);

  // 3. Khử bão hòa & Độ sáng theo Trạng thái học (Option C Refinement)
  vec3 col = aColor;
  float lum = 0.80;
  float alphaMult = 0.72; // State 0 baseline: lush and visible for new users

  if (aState <= 0.5) {
    // State 0: Soft cosmic mist (40% anatomical color + 60% cool slate/ivory mist)
    vec3 slateMist = vec3(0.78, 0.84, 0.90);
    col = mix(slateMist, col, 0.40);
    lum = 0.80 * tierLum;
    alphaMult = 0.72;
  } else if (aState <= 1.5) {
    // State 1 (Active Learning): 85% spectral saturation, gentle breathing pulse
    col = mix(vec3(1.0, 0.96, 0.90), col, 0.85);
    float pulse = 1.0 + 0.09 * sin(uTime * 3.2 + aSeed * 25.0) * uMotion;
    lum = 1.10 * tierLum * pulse;
    alphaMult = 0.88;
  } else if (aState <= 2.5) {
    // State 2 (Mastered): 100% rich, vivid spectral saturation, crisp glow
    lum = 1.38 * tierLum;
    alphaMult = 1.00;
  } else {
    // State 3 (Long-Term / Supergiant): Blazing diamond brilliance, maximum HDR
    lum = 1.70 * tierLum;
    alphaMult = 1.15;
  }

  // Chuyển động mượt mà cho hover & select theo M3 motion tokens
  float hotHover = 0.0;
  float id = float(gl_VertexID);
  if (abs(id - uHover) < 0.5) {
    hotHover = max(hotHover, uHoverT);
  }
  if (abs(id - uPrevHover) < 0.5) {
    hotHover = max(hotHover, uPrevHoverT);
  }

  float hotSelect = 0.0;
  if (abs(id - uSelected) < 0.5) {
    hotSelect = max(hotSelect, uSelectedT);
  }
  if (abs(id - uPrevSelected) < 0.5) {
    hotSelect = max(hotSelect, uPrevSelectedT);
  }

  float selectWeight = hotSelect;
  float hoverWeight = hotHover * (1.0 - selectWeight);

  float targetHoverPx = max(basePx * 1.45, 14.0);
  float targetSelectPx = max(basePx * 1.80, 18.0);
  basePx = mix(basePx, targetHoverPx, hoverWeight);
  basePx = mix(basePx, targetSelectPx, selectWeight);

  lum = mix(lum, 1.35, hoverWeight);
  lum = mix(lum, 1.55, selectWeight);

  col = mix(col, vec3(1.0), hoverWeight * 0.2 + selectWeight * 0.3);
  vHot = clamp(selectWeight * 1.0 + hoverWeight * 0.6, 0.0, 1.0);

  // Phép chiếu phối cảnh 3D tự nhiên hoàn toàn (không dùng thủ thuật quang học giả lập)
  float rawSize = (basePx * uScale * uDpr) / distToCam;
  float minPx = max(2.6, (2.8 + aState * 0.4) * uDpr);
  float coverage = clamp(rawSize / minPx, 0.40, 1.0);
  float energyScale = pow(coverage, 1.1);

  gl_PointSize = clamp(rawSize, minPx, 32.0 * uDpr);
  vColor = col * lum;
  vAlpha = e * alphaMult * mix(1.0, 1.25, vHot) * clamp(uExposure, 0.60, 2.00) * energyScale;
}`

export const STAR_FS = `#version 300 es
precision mediump float;

in vec3 vColor;
in float vAlpha;
in float vHot;
in float vState;

out vec4 o;

void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float d = dot(c, c);
  if (d > 1.0) discard;

  // Smooth dual-exponential Airy PSF: lõi sao sáng rõ, quầng hào quang mềm mại
  // Dưới phép hòa trộn cộng sáng (Additive Blending), các sao quần tụ ở lõi và nhánh
  // tự nhiên tổng hợp thành vệt sáng ấm áp (core bloom) mà không bị lộ viền sắc nhọn
  float core = exp(-d * mix(6.5, 9.0, vHot));
  float halo = exp(-d * 2.2) * mix(0.55, 0.85, vHot);
  float edgeFade = clamp(1.0 - d * d, 0.0, 1.0);

  // Subtle 4-point diffraction spike flare for State 3 (Long-Term Supergiants)
  float spike = 0.0;
  if (vState > 2.5) {
    float spikeX = exp(-abs(c.y) * 26.0) * exp(-abs(c.x) * 3.5);
    float spikeY = exp(-abs(c.x) * 26.0) * exp(-abs(c.y) * 3.5);
    spike = (spikeX + spikeY) * 0.40 * edgeFade;
  }

  float a = (core + halo + spike) * edgeFade * vAlpha;

  // Lõi sao trắng sáng rực rỡ, hào quang giữ trọn màu sắc quang phổ
  float coreBrilliance = vState > 2.5 ? 0.80 : 0.60;
  vec3 col = mix(vColor, vec3(1.0), core * (coreBrilliance + vHot * 0.20));
  o = vec4(col * a, a);
}`

export const LINE_VS = `#version 300 es
in vec3 aPos; in vec3 aColor;
uniform mat4 uVP; uniform float uIntro;
out vec3 vColor;
void main(){
  float e = 1.0 - pow(1.0 - clamp(uIntro, 0.0, 1.0), 3.0);
  float ang = atan(aPos.z, aPos.x) + (1.0 - e) * 3.2;
  float rad = length(aPos.xz) * mix(2.2, 1.0, e);
  gl_Position = uVP * vec4(cos(ang) * rad, aPos.y * e, sin(ang) * rad, 1.0);
  vColor = aColor * e;
}`

export const LINE_FS = `#version 300 es
precision mediump float;
in vec3 vColor; uniform float uAlpha; out vec4 o;
void main(){ o = vec4(vColor * uAlpha, uAlpha); }`

export const NEBULA_VS = `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1.0,-1.0), vec2(3.0,-1.0), vec2(-1.0,3.0));
out vec2 vUv;
void main(){ vUv = P[gl_VertexID] * 0.5 + 0.5; gl_Position = vec4(P[gl_VertexID], 0.0, 1.0); }`

export const NEBULA_FS = `#version 300 es
precision mediump float;
in vec2 vUv; out vec4 o;
uniform float uTime, uYaw, uAspect, uIntro;
uniform int uOct;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ if (i >= uOct) break; s += a * n(p); p = p * 2.03 + 11.7; a *= 0.5; } return s; }
void main(){
  vec2 uv = vUv; uv.x *= uAspect;
  vec2 q = uv * 2.2 + vec2(uYaw * 0.35, 0.0) + uTime * 0.008;
  float f = fbm(q + fbm(q * 1.7 + uTime * 0.01));
  vec3 col = vec3(0.025, 0.035, 0.075)
    + vec3(0.18, 0.12, 0.34) * smoothstep(0.45, 0.95, f) * 0.45
    + vec3(0.06, 0.22, 0.30) * smoothstep(0.55, 1.0, fbm(q * 0.8 - 3.0)) * 0.35;
  float vig = smoothstep(1.25, 0.25, length((vUv - 0.5) * vec2(uAspect, 1.0)));
  o = vec4(col * mix(0.55, 1.0, vig) * (0.35 + 0.65 * uIntro) + vec3(${BACKGROUND_LIFT.toFixed(3)}), 1.0);
}`
