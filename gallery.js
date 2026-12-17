/* 我的 AI 作品小站 · 画廊
   假 3D：墙、地板、天花板、画框、门全是平面 + 代码现画的铅笔线贴图，
   空间感全靠镜头移动和透视。一楼数据在 works.js，二楼在 media.js。 */
import * as THREE from 'three';
import { inkStudio } from './interior.js';
import { buildEntrance } from './entrance.js';
import { buildStairs } from './stairs.js';

/* ================= 小工具 ================= */
const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
function rng(seed) { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }

/* ================= 尺寸（单位≈米） ================= */
const PAPER = 0xf9f9f9;
const W = 5.2, H = 3.6, HALF = W / 2, EYE = 1.62;   // 走廊宽、高、视线高
const SPACING = 6.2, FIRST = 8.4, END_GAP = 6.6;      // 相邻两件的间距、第一件离门多远、最后一件到尽头正墙多远
const Z_IN = -0.9;                                    // 进门后镜头站的位置
const PX_PER_UNIT = 0.26;                             // 走 1 米要滚多少屏
const TURN = Math.PI / 2;
const RUN = 6.6, OPENING = 3.2, UP_X = HALF + RUN + HALF;
const VIEW_BACK = 4.2;                                // 离正墙的观展距离

/* ================= 手绘贴图（全部现画，不存文件） ================= */
let R = rng(1);
let TS = 1;                                           // 贴图倍率：桌面 2，手机 1

let grainTile = null;
function grain() {
  if (grainTile) return grainTile;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), id = g.createImageData(256, 256), d = id.data, r = rng(7);
  for (let i = 0; i < d.length; i += 4) {
    const v = r(), dark = v < 0.5;
    d[i] = d[i + 1] = d[i + 2] = dark ? 70 : 255;
    d[i + 3] = (dark ? 0.5 - v : v - 0.5) * 2 * (dark ? 10 : 15);
  }
  g.putImageData(id, 0, 0);
  grainTile = c;
  return c;
}

function paper(w, h, base, seed) {
  const c = document.createElement('canvas'); c.width = w * TS; c.height = h * TS;
  const g = c.getContext('2d'); g.scale(TS, TS);
  const r = rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) {                      // 纸浆深浅不匀
    const x = r() * w, y = r() * h, rad = 60 + r() * 200;
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, r() < 0.55 ? 'rgba(90,90,90,0.017)' : 'rgba(255,255,255,0.07)');
    grd.addColorStop(1, 'rgba(90,90,90,0)');
    g.fillStyle = grd; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  g.strokeStyle = 'rgba(65,65,65,0.06)'; g.lineWidth = 1;   // 纤维
  for (let i = 0; i < (w * h) / 900; i++) {
    const x = r() * w, y = r() * h, a = r() * 6.283, len = 5 + r() * 16;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); g.stroke();
  }
  g.fillStyle = g.createPattern(grain(), 'repeat'); g.fillRect(0, 0, w, h);
  return c;
}

function stroke(g, pts, o = {}) {                       // 一笔铅笔线：抖两遍
  const { width = 1.5, alpha = 0.5, wobble = 1.1, passes = 2, closed = false } = o;
  for (let p = 0; p < passes; p++) {
    g.beginPath();
    pts.forEach(([x, y], i) => {
      const jx = (R() - 0.5) * 2 * wobble, jy = (R() - 0.5) * 2 * wobble;
      if (i) g.lineTo(x + jx, y + jy); else g.moveTo(x + jx, y + jy);
    });
    if (closed) g.closePath();
    g.strokeStyle = `rgba(23,23,23,${(alpha * (0.76 + 0.49 * R())).toFixed(3)})`;
    g.lineWidth = width * (1 + 0.74 * R());
    g.lineJoin = g.lineCap = 'round';
    g.stroke();
  }
}
function hLine(g, y, x0, x1, o = {}) {                 // 横线，两端不抖（贴图平铺时能接上）
  const n = Math.max(2, Math.round((x1 - x0) / 70)), pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push([lerp(x0, x1, t), y + Math.sin(Math.PI * t) * (R() - 0.5) * 2.6]); }
  stroke(g, pts, o);
}
function vLine(g, x, y0, y1, o = {}) {
  const n = Math.max(2, Math.round((y1 - y0) / 70)), pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push([x + Math.sin(Math.PI * t) * (R() - 0.5) * 2.6, lerp(y0, y1, t)]); }
  stroke(g, pts, o);
}
function hatch(g, x, y, w, h, o = {}) {                // 一块斜排线
  const { gap = 7, alpha = 0.16, dir = 1, fade = null } = o;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  for (let k = -h; k < w + h; k += gap) {
    const j = (R() - 0.5) * 2, a = alpha * (0.6 + 0.4 * R());
    g.beginPath(); g.moveTo(x + k + j, y + h); g.lineTo(x + k + h * dir + j + (R() - 0.5) * 3, y);
    if (fade) {
      const grd = g.createLinearGradient(0, y, 0, y + h);
      grd.addColorStop(0, `rgba(23,23,23,${(a * fade[0]).toFixed(3)})`);
      grd.addColorStop(1, `rgba(23,23,23,${(a * fade[1]).toFixed(3)})`);
      g.strokeStyle = grd;
    } else g.strokeStyle = `rgba(23,23,23,${a.toFixed(3)})`;
    g.lineWidth = 0.8 + R() * 0.7; g.stroke();
  }
  g.restore();
}
const drawing = inkStudio({rng,paper,hatch,stroke});

function cardTexture() {                               // 画旁边的小说明牌（只有几道线，不写字）
  R = rng(707);
  const c = paper(160, 104, '#ffffff', 81), g = c.getContext('2d');
  stroke(g, [[4, 4], [156, 4], [156, 100], [4, 100]], { alpha: 0.55, width: 1.6, closed: true, wobble: 0.8 });
  hLine(g, 30, 18, 118, { alpha: 0.6, width: 2.2, passes: 1 });
  hLine(g, 52, 18, 140, { alpha: 0.3, width: 1.1, passes: 1 });
  hLine(g, 68, 18, 128, { alpha: 0.3, width: 1.1, passes: 1 });
  hLine(g, 84, 18, 96, { alpha: 0.3, width: 1.1, passes: 1 });
  return c;
}
function lineTexture() {                               // 尽头地上的观展线
  R = rng(808);
  const c = document.createElement('canvas'); c.width = 1024; c.height = 96;
  const g = c.getContext('2d');
  for (let x = 30; x < 1000; x += 62) hLine(g, 48 + (R() - 0.5) * 3, x, x + 38, { alpha: 0.5, width: 2.4, passes: 1 });
  return c;
}
function lightTexture(video) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 384;
  const g = c.getContext('2d');
  g.save(); g.translate(256, 184); g.scale(1.23, .93);
  const glow = g.createRadialGradient(0, 0, 45, 0, 0, 204);
  glow.addColorStop(0, video ? '#ffffffd9' : '#ffffff83');
  glow.addColorStop(.66, video ? '#ffffff88' : '#ffffff60');
  glow.addColorStop(1, '#ffffff00');
  g.fillStyle = glow; g.fillRect(-210,-210,420,420); g.restore();
  const cone = g.createLinearGradient(0,5,0,236);
  cone.addColorStop(0, '#ffffffab'); cone.addColorStop(1, '#ffffff00');
  g.fillStyle=cone; g.beginPath();g.moveTo(242,13);g.lineTo(55,236);
  g.lineTo(457,236);g.lineTo(270,13);g.fill();
  g.fillStyle='#fff'; g.fillRect(225,7,62,14);
  stroke(g, [[225,7],[287,7],[282,21],[230,21]], {width:1.8,closed:true,alpha:.92});
  hatch(g,232,9,46,10,{gap:3.5,alpha:.88});
  stroke(g, [[229,22],[283,22]], {width:2,alpha:.93});
  for (let i=0;i<9;i++) {
    const x=228+i*7;
    stroke(g, [[x,25],[x+(x-256)*.48,33+i%3*3]],{width:.84,alpha:.6,passes:1});
  }
  return c;
}
function playTexture() {
  const c=document.createElement('canvas'); c.width=c.height=128;
  const g=c.getContext('2d');
  g.beginPath(); g.arc(64,64,58,0,2*Math.PI); g.fillStyle='#232323b3'; g.fill();
  g.lineWidth=4; g.strokeStyle='#ffffff'; g.stroke();
  g.beginPath(); g.moveTo(52,37);g.lineTo(92,64);g.lineTo(52,91);g.fillStyle='#ffffff';g.fill();
  return c;
}
function noiseCanvas() {                               // 着色器用的噪声：R=大块晕染 G=细颗粒 B=另一层晕染
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), id = g.createImageData(S, S), d = id.data, r = rng(99);
  const lat = (n) => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = r(); return a; };
  const o1 = lat(4), o2 = lat(8), o3 = lat(16), o4 = lat(32);
  const sm = (t) => t * t * (3 - 2 * t);
  const samp = (a, n, x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = sm(x - xi), fy = sm(y - yi);
    const x0 = ((xi % n) + n) % n, x1 = (x0 + 1) % n, y0 = ((yi % n) + n) % n, y1 = (y0 + 1) % n;
    return (a[y0 * n + x0] * (1 - fx) + a[y0 * n + x1] * fx) * (1 - fy) + (a[y1 * n + x0] * (1 - fx) + a[y1 * n + x1] * fx) * fy;
  };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, i = (y * S + x) * 4;
    d[i] = (0.5 * samp(o1, 4, u * 4, v * 4) + 0.25 * samp(o2, 8, u * 8, v * 8) + 0.15 * samp(o3, 16, u * 16, v * 16) + 0.10 * samp(o4, 32, u * 32, v * 32)) * 255;
    d[i + 1] = r() * 255;
    d[i + 2] = samp(o2, 8, u * 8 + 3.3, v * 8 + 1.7) * 255;
    d[i + 3] = 255;
  }
  g.putImageData(id, 0, 0);
  return c;
}

/* ================= 画框着色器：远看铅笔素描，近看颜色晕开 ================= */
const VERT = /* glsl */`
varying vec2 vUv;
varying float vDepth;
void main(){
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */`
precision highp float;
uniform sampler2D uMap;
uniform sampler2D uNoise;
uniform vec2 uSize;      // 外框尺寸（米）
uniform vec2 uInner;     // 画面区域半尺寸（米）
uniform vec2 uTexel;     // 贴图一个像素
uniform float uMat;      // 卡纸宽
uniform float uFrame;    // 画框宽
uniform float uReveal;   // 0 = 素描，1 = 全彩
uniform float uLoaded;
uniform float uLow;
uniform vec3 uPaper;
uniform vec2 uFog;
varying vec2 vUv;
varying float vDepth;

float lum(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
float lineAt(float d, float halfW, float aa){ return 1.0 - smoothstep(halfW, halfW + aa, abs(d)); }
float hatchLine(float hc, float w){          // 斜排线：远处细到看不见时自动淡掉
  return (1.0 - smoothstep(0.34 - w, 0.34 + w, abs(fract(hc) - 0.5) * 2.0)) * clamp(1.6 - w * 2.2, 0.0, 1.0);
}

void main(){
  vec2 p = (vUv - 0.5) * uSize;
  vec2 q = abs(p) - uInner;
  float o = max(q.x, q.y);                   // >0：在卡纸或画框里
  float aa = max(fwidth(o), 1e-4);
  float n1 = smoothstep(0.25, 0.75, texture2D(uNoise, vUv * uSize * 0.33).r);
  float n2 = texture2D(uNoise, vUv * uSize * 1.9 + 0.37).g;
  float wA = fwidth((p.x + p.y) * 85.0), wB = fwidth((p.x - p.y) * 85.0), wF = fwidth((p.x + p.y) * 60.0);
  vec3 paper = uPaper * (0.98 + 0.04 * n2);
  vec3 graphite = vec3(0.09);
  vec3 col;

  if (o > 0.0) {
    vec3 mat = paper * 1.035 * (1.0 - 0.10 * (1.0 - smoothstep(0.0, 0.04, o)));
    // 木框内外各压一道墨线，角上留斜拼缝，木纹按四条框边改变方向。
    float rimPos = (o-uMat)/uFrame;
    float along = q.x>q.y ? p.y : p.x;
    float bevel=sin(39.0*rimPos+.68*sin(along*14.0)+n1*1.4);
    float scratch = hatchLine((p.x+p.y)*60.0, wF);
    float shade = .07+.37*scratch+.19*n2
      + .53*lineAt(rimPos-.24,.04,aa/uFrame)
      + .65*lineAt(rimPos-.82,.035,aa/uFrame)
      + .55*lineAt(q.x-q.y,.003,aa)
      + .18*smoothstep(.52,1.0,bevel)*(1.0-smoothstep(.004,.013,aa));
    vec3 frame=mix(paper,graphite,clamp(shade,0.0,1.0));
    col = mix(mat, frame, smoothstep(uMat - aa, uMat + aa, o));
    float ink = 0.75 * lineAt(o, aa * 0.6, aa)
              + 0.60 * lineAt(o - uMat, 0.002, aa)
              + 0.70 * lineAt(o - uMat - uFrame + 0.004, 0.003, aa);
    col = mix(col, graphite, clamp(ink, 0.0, 1.0));
  } else {
    vec2 uv = p / uInner * 0.5 + 0.5;
    vec3 c = texture2D(uMap, uv).rgb;
    float l = lum(c);
    vec2 e = uTexel * 1.3;
    float edge = clamp((abs(lum(texture2D(uMap, uv + e).rgb) - lum(texture2D(uMap, uv - e).rgb))
                      + abs(lum(texture2D(uMap, uv + vec2(e.x, -e.y)).rgb) - lum(texture2D(uMap, uv - vec2(e.x, -e.y)).rgb))) * 2.4, 0.0, 1.0);
    float tone = 1.0 - l;
    float h1 = hatchLine((p.x + p.y) * 85.0, wA) * smoothstep(0.22, 0.62, tone) * (1.0 - uLow);
    float h2 = hatchLine((p.x - p.y) * 85.0, wB) * smoothstep(0.55, 0.90, tone) * (1.0 - uLow);
    float dens = edge * 1.18 + pow(tone, 1.8) * 0.26 + h1 * 0.48 + h2 * 0.4;
    vec3 sketch = mix(paper, graphite, clamp(dens, 0.0, 1.0) * 0.92);

    // 上色：像水彩从中间往外晕开，边缘留一圈深一点的湿痕
    float rr = length(p / uInner) * 0.7071;
    float x = uReveal * 1.3 - (n1 * 0.62 + (1.0 - rr) * 0.22 + n2 * 0.16);
    float m = smoothstep(0.0, 0.24, x);
    float rim = smoothstep(0.0, 0.10, x) * (1.0 - smoothstep(0.10, 0.34, x));
    vec3 color = c * (0.97 + 0.045 * n2) * (1.0 - 0.10 * rim) * (1.0 - 0.10 * edge);
    col = mix(sketch, color, m);

    // 图还没加载完：先画个打叉的空画框
    float dl = length(uInner);
    float cross = min(abs(p.x * uInner.y - p.y * uInner.x), abs(p.x * uInner.y + p.y * uInner.x)) / dl;
    vec3 blank = mix(paper, graphite, 0.5 * (1.0 - smoothstep(0.004, 0.012, cross)));
    col = mix(blank, col, uLoaded);
  }

  float fog = smoothstep(uFog.x, uFog.y, vDepth) * 0.92;
  gl_FragColor = vec4(mix(col, uPaper, fog), 1.0);
}`;

/* ================= 主体 ================= */
function main() {
  window.__galleryBooted = true;
  const listApi = window.__galleryList;
  const canvas = $('gl'), track = $('track'), hint = $('hint'), rail = $('rail'), loaderEl = $('loader'), labelEl = $('label');
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COARSE = matchMedia('(pointer: coarse)').matches;
  const QP = new URLSearchParams(location.search).get('q');   // ?q=lock 锁定画质（测试用）  ?q=low 直接低画质

  let renderer;
  try {
    const options = {antialias:!COARSE, alpha:false, powerPreference:'high-performance'};
    const context = canvas.getContext('webgl2',options);
    if (!context) throw new Error('WebGL 2 unavailable');
    renderer = new THREE.WebGLRenderer({ canvas, context, ...options });
  } catch (e) {
    if (listApi) listApi.fail('这个浏览器开不了 WebGL，画廊走不进去，已切到列表视图。');
    return;
  }
  renderer.setClearColor(PAPER);
  if (listApi) listApi.ready();

  /* ---------- 作品：按日期排，最后一件 featured 挂尽头正墙 ---------- */
  const ALL = (Array.isArray(window.WORKS) ? window.WORKS : []).slice().sort(
    (a, b) => (a.featured ? 1 : 0) - (b.featured ? 1 : 0) || (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const endWork = ALL.length && ALL[ALL.length - 1].featured ? ALL[ALL.length - 1] : null;
  const sideWorks = ALL.filter((w) => w !== endWork);
  const END_Z = -(FIRST + Math.max(0, sideWorks.length - 1) * SPACING) - END_GAP;   // 尽头正墙的 z
  const LEN = -END_Z;

  const items = sideWorks.map((w, i) => ({
    work: w, index: i, wall: i % 2 === 0 ? 'L' : 'R', side: i % 2 === 0 ? -1 : 1,
    z: -(FIRST + i * SPACING), aspect: 1.6, near: 4.3, far: 8.0,
  }));
  if (endWork) items.push({ work: endWork, index: sideWorks.length, wall: 'E', side: 0, z: END_Z, aspect: 1.2, near: 4.5, far: 9.5 });
  const downstairs = items.slice();
  const media = Array.isArray(window.MEDIA) ? window.MEDIA : [];
  const stairZ = END_Z + 3.22, upperFirst = stairZ - 9.4;
  const upperEnd = upperFirst - Math.max(0, media.length - 2) * SPACING - (media.length > 1 ? 8 : 0);
  const upstairs = media.map((work, i) => {
    const last = i === media.length - 1, side = last ? 0 : (i % 2 ? 1 : -1);
    return { work, index: items.length + i, upper: true, side, wall: last ? 'E' : side < 0 ? 'L' : 'R',
      z: last ? upperEnd : upperFirst - i * SPACING, near: 4.3, far: 8, aspect: 1.6 };
  });
  items.push(...upstairs);

  // 走完全程只改变一个数：沿路线前进的距离。反向滚动直接沿同一条曲线返回。
  const zEnd = END_Z + VIEW_BACK, firstEnd = Z_IN - zEnd;
  const foot = firstEnd + 4.4, top = foot + Math.hypot(RUN, H), landing = top + HALF * TURN;
  const upperStart = stairZ - HALF;
  const distance = upstairs.length ? landing + upperStart - upperEnd - VIEW_BACK : firstEnd;
  for (const it of items) {
    const end = it.wall === 'E';
    it.station = (it.upper ? landing + upperStart : Z_IN) - it.z - (end ? VIEW_BACK : 3.85);
    if (end) { it.near = VIEW_BACK + .25; it.far = it.near + 5; }
  }

  /* ---------- 场景 ---------- */
  TS = COARSE ? 1.5 : 2;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PAPER);
  scene.fog = new THREE.Fog(PAPER, 10, 60);
  const camera = new THREE.PerspectiveCamera(58, 1, 0.2, 140);
  camera.rotation.order = 'YXZ';
  const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());

  const tex = (cv, rx, ry) => {
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx || 1, ry || 1);
    t.anisotropy = maxAniso;
    return t;
  };
  const flat = (map) => new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide });

  const lower = new THREE.Group(), upper = new THREE.Group(), stairs = new THREE.Group();
  scene.add(lower, upper, stairs);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W,LEN),flat(tex(drawing.floor(),1,LEN/SPACING)));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, END_Z / 2); lower.add(floor);

  const wallMat = flat(tex(drawing.wall(), LEN / SPACING, 1));
  const wallGeo = new THREE.PlaneGeometry(LEN, H);
  const wl = new THREE.Mesh(wallGeo, wallMat); wl.rotation.y = TURN; wl.position.set(-HALF, H / 2, END_Z / 2); lower.add(wl);
  // 右墙分成两段，贴图坐标沿用原来整面墙的坐标。
  function wallPart(group, mat, x, y, z0, z1, start, len, yaw) {
    const geo = new THREE.PlaneGeometry(z1-z0,H), uv = geo.attributes.uv;
    for (let i=0;i<uv.count;i++) uv.setX(i, (z0-start + uv.getX(i)*(z1-z0))/len);
    const m = new THREE.Mesh(geo, mat);
    m.rotation.y=yaw; m.position.set(x,y,(z0+z1)/2); group.add(m);
  }
  const opening = upstairs.length ? OPENING/2 : 0;
  wallPart(lower,wallMat,HALF,H/2,END_Z,stairZ-opening,END_Z,LEN,-TURN);
  wallPart(lower,wallMat,HALF,H/2,stairZ+opening,0,END_Z,LEN,-TURN);

  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, LEN), flat(tex(drawing.ceiling(), 1, LEN / SPACING)));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, END_Z / 2); lower.add(ceil);

  const endWall = new THREE.Mesh(new THREE.PlaneGeometry(W, H), flat(tex(drawing.wall(true))));
  endWall.position.set(0, H / 2, END_Z); lower.add(endWall);

  // 二楼复用一楼的纸纹和铅笔线。只换重复次数和墨色，不再生成大贴图。
  if (upstairs.length) {
    buildStairs(stairs, { foot:HALF, run:RUN, height:H, width:OPENING, z:stairZ, half:HALF },
      { paper, stroke, hatch, hLine, vLine, tex, flat, drawing });
    const back = stairZ + opening, len = back - upperEnd, middle = (back+upperEnd)/2;
    const shade = (src, tone, rx, ry) => {
      const map = src.map.clone(); map.repeat.set(rx,ry);
      const mat = flat(map); mat.color.set(tone); return mat;
    };
    const walls=shade(wallMat,0xd2d2d2,len/SPACING,1);
    wallPart(upper,walls,UP_X+HALF,H*1.5,upperEnd,back,upperEnd,len,-TURN);
    wallPart(upper,walls,UP_X-HALF,H*1.5,upperEnd,stairZ-opening,upperEnd,len,TURN);
    for (const [y,mat] of [
      [H,shade(floor.material,0xc4c4c4,1,len/SPACING)],
      [2*H,shade(ceil.material,0xdedede,1,len/SPACING)]
    ]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(W,len),mat);
      m.rotation.x=-TURN; m.position.set(UP_X,y,middle); upper.add(m);
    }
    for (const z of [upperEnd,back]) {
      const m = new THREE.Mesh(endWall.geometry,shade(endWall.material,0xd8d8d8,1,1));
      m.position.set(UP_X,1.5*H,z); upper.add(m);
    }
  }

  // 吊灯的剪影独立于顶梁。留出转弯、停靠和看正墙的空间。
  const lampMat = flat(tex(drawing.pendant())); lampMat.alphaTest=.4;
  const lampGeo = new THREE.PlaneGeometry(.85,1);
  for (const it of items) {
    if (!it.side) continue;
    const lamp = new THREE.Mesh(lampGeo,lampMat);
    lamp.position.set(it.upper?UP_X:0, (it.upper?H:0)+H-.496, it.z+1.77);
    (it.upper ? upper : lower).add(lamp);
  }
  const facade = new THREE.Group();
  lower.add(facade);
  const entrance = buildEntrance(facade,{tex,flat,rng,hatch,density:TS});
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(32,12), new THREE.MeshBasicMaterial({ color:0xfdfdfc }));
  apron.position.set(0,.002,6); apron.rotation.x=-TURN; facade.add(apron);
  const plantMat = flat(tex(entrance.plant)); plantMat.alphaTest=.42;
  const plantGeo = new THREE.PlaneGeometry(1.08,1.46);
  function addPlant(group,side,z) {
    const m=new THREE.Mesh(plantGeo,plantMat);
    m.position.set((group===upper ? UP_X : 0)+side*(HALF-.42), (group===upper ? H : 0)+.73, z);
    m.rotation.y=-side*.6;
    group.add(m);
  }
  addPlant(lower,1,-5.2);
  for (const it of downstairs) {
    if (it.side && it.index%3===2 && it.z-4.6>stairZ+opening+1) addPlant(lower,it.side,it.z-4.6);
  }
  if (upstairs.length) addPlant(upper,1,upperFirst+2.65);

  /* ---------- 画 ---------- */
  const frameGeo = new THREE.PlaneGeometry(1, 1);
  const cardGeo = new THREE.PlaneGeometry(0.32, 0.21);
  const cardMat = flat(tex(cardTexture()));
  const blankTex = new THREE.DataTexture(new Uint8Array([249, 249, 249, 255]), 1, 1); blankTex.needsUpdate = true;
  const noiseTex = new THREE.CanvasTexture(noiseCanvas());
  noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping; noiseTex.colorSpace = THREE.NoColorSpace;
  const lowU = { value: 0 }, fogU = { value: new THREE.Vector2(scene.fog.near, scene.fog.far) };
  const paperU = { value: new THREE.Vector3(249 / 255, 249 / 255, 249 / 255) };
  const decal = cv => new THREE.MeshBasicMaterial({map:tex(cv),transparent:true,depthWrite:false});
  const lightMat = decal(lightTexture(false)), screenMat = decal(lightTexture(true)), playMat = decal(playTexture());

  for (const it of items) {
    const E = it.wall === 'E';
    it.center = new THREE.Vector3((it.upper ? UP_X : 0) + it.side*(HALF-.03),
      (it.upper ? H : 0) + (E ? 1.84 : 1.68), it.z + (E ? .03 : 0));
    it.mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: blankTex }, uNoise: { value: noiseTex },
        uSize: { value: new THREE.Vector2(1, 1) }, uInner: { value: new THREE.Vector2(0.4, 0.4) },
        uTexel: { value: new THREE.Vector2(1 / 960, 1 / 540) },
        uMat: { value: 0.11 }, uFrame: { value: 0.07 },
        uReveal: { value: 0 }, uLoaded: { value: 0 }, uLow: lowU, uPaper: paperU, uFog: fogU,
      },
      vertexShader: VERT, fragmentShader: FRAG,
    });
    it.mesh = new THREE.Mesh(frameGeo, it.mat);
    it.mesh.userData.item = it;
    it.card = new THREE.Mesh(cardGeo, cardMat);
    const grp = new THREE.Group();
    grp.position.copy(it.center);
    grp.rotation.y = it.wall === 'L' ? Math.PI / 2 : it.wall === 'R' ? -Math.PI / 2 : 0;
    it.card.userData.item = it;
    const movie = it.work.type === 'video';
    const light = new THREE.Mesh(frameGeo, movie ? screenMat : lightMat);
    light.position.set(0,.04,-.02); light.scale.set(E ? 5.16 : 4.95,3.56,1);
    grp.add(light,it.mesh,it.card);
    if (movie) {
      it.play = new THREE.Mesh(frameGeo,playMat);
      it.play.position.z=.016; it.play.scale.set(.4,.4,1); grp.add(it.play);
    }
    (it.upper ? upper : lower).add(grp);
  }

  const lineDecal = new THREE.Mesh(                                                   // 尽头地上的观展线
    new THREE.PlaneGeometry(W - 0.5, 0.42),
    new THREE.MeshBasicMaterial({ map: tex(lineTexture()), transparent: true, depthWrite: false }));
  lineDecal.rotation.x = -TURN; lineDecal.position.set(0, .006, END_Z+1); lower.add(lineDecal);

  /* ---------- 状态 ---------- */
  let state = 'door';                 // door → entering → walk ⇄ focus → returning；walk 可退回 door
  let dirty = true;
  const invalidate = () => { dirty = true; };
  const EXIT = 2.6;                   // 门外可退的路程：cam.v 从 -EXIT（门外）到 distance（尽头）
  const cam = { v:-EXIT, target:-EXIT, speed:0 };  // 路程、滚动目标和跟随速度
  const par = { x: 0, y: 0, yaw: 0, pitch: 0 };
  const doorK = { v: 0 }, focusK = { v:0, target:0, speed:0 };
  const doorPose = { x: 0, y: 1.55, z: 3.4, yaw: 0, pitch: 0 };
  let focused = null, focusPose = null;
  let scrollRange = 1, stacked = false;
  let scrollTween = null, destination = null;
  const lensX = .195, lensY = .232;
  const mobilePlayback = COARSE || navigator.maxTouchPoints > 0 || matchMedia('(max-width: 760px)').matches;
  let yawMax = 0.2;                    // 路过作品时最多转头多少：竖屏视野窄，要多转一点才看得清侧墙的画
  let parallaxOn = !RM && !COARSE;
  let hintTimer = 0;

  const Q = { tier: 0, dpr: 1 };
  if (QP === 'low' || (navigator.deviceMemory || 8) <= 2 || (navigator.hardwareConcurrency || 8) <= 2) Q.tier = QP === 'low' ? 2 : 1;

  // 临界阻尼的解析解，按实际帧间隔推进。滚动和说明牌共用，收尾时精确归位。
  function follow(m, dt, rate, limit) {
    const d = m.v - m.target;
    if (RM || Math.abs(d) < .0005) { m.v=m.target; m.speed=0; return; }
    const e = Math.exp(-rate*dt), b = m.speed + rate*d;
    const delta = (d + b*dt)*e - d;
    const step = clamp(delta,-limit*dt,limit*dt);
    m.speed = step === delta ? (m.speed-rate*b*dt)*e : step/dt;
    m.v += clamp(step,Math.min(0,-d),Math.max(0,-d));
    invalidate();
  }
  const parTo = RM ? null : {
    x: gsap.quickTo(par, 'x', { duration: 0.7, ease: 'power3', onUpdate: invalidate }),
    y: gsap.quickTo(par, 'y', { duration: 0.7, ease: 'power3', onUpdate: invalidate }),
    yaw: gsap.quickTo(par, 'yaw', { duration: 0.7, ease: 'power3', onUpdate: invalidate }),
    pitch: gsap.quickTo(par, 'pitch', { duration: 0.7, ease: 'power3', onUpdate: invalidate }),
  };

  function fovFor(aspect) {
    // 留出最小水平视角。竖屏时的推近不需要把相机移到对面墙外。
    return THREE.MathUtils.radToDeg(2 * Math.atan(Math.max(.5543, .485 / aspect)));
  }
  function layoutItem(it) {
    const end = it.wall === 'E', fb = end ? .11 : .07, mw = end ? .17 : .11;
    const iw = Math.min((end ? 2.35 : 1.5) * it.aspect, end ? 3.05 : 2.9), ih = iw / it.aspect;
    const fw = iw+2*(fb+mw), fh = ih+2*(fb+mw);
    it.fw=fw; it.fh=fh;
    it.mesh.scale.set(fw,fh,1);
    it.mat.uniforms.uSize.value.set(fw,fh);
    it.mat.uniforms.uInner.value.set(iw/2,ih/2);
    it.mat.uniforms.uMat.value = mw; it.mat.uniforms.uFrame.value = fb;
    it.card.position.set(fw / 2 + .34, -fh / 2 + .2, .012);
    if (focused === it) focusPose = poseFor(it);
    invalidate();
  }
  function poseFor(it) {
    const ty = Math.tan(THREE.MathUtils.degToRad(camera.fov/2)), tx = ty*camera.aspect;
    const required = Math.max(it.fw / (2*tx*(stacked ? .86 : .51)), it.fh / (2*ty*(stacked ? .43 : .72)));
    // 接近方屏时用少量广角，确保相机在走廊内。说明牌让位通过离轴投影完成。
    const d = Math.min(required, it.side ? W-.38 : 6.6);
    return {
      x: it.center.x - it.side*d, y: it.center.y, z: it.center.z + (it.side ? 0 : d),
      yaw: -it.side*TURN, pitch:0, zoom:d/required,
      width:it.mat.uniforms.uInner.value.x / (tx*required),
      height:it.mat.uniforms.uInner.value.y / (ty*required),
    };
  }

  const pxPerUnit = () => scrollRange / distance;
  const scrollFor = (v) => (v + EXIT) * pxPerUnit();
  const progress = () => clamp((window.scrollY / pxPerUnit() - EXIT) / distance, 0, 1);
  const stationP = (it) => it.station / distance;

  function resize() {
    if (listApi?.isOpen()) return;
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(Q.dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.fov = fovFor(camera.aspect);
    stacked = (w<=760 || w<=h) && !(h<=540 && w>h);
    yawMax = clamp(lerp(.61, .24, (camera.aspect-.65)/.9), .24, .61);
    scrollRange = Math.round(distance * PX_PER_UNIT * h);
    track.style.height = (h + scrollRange + EXIT * pxPerUnit()) + 'px';
    window.scrollTo(0, scrollFor(cam.target));
    if (focused) focusPose = poseFor(focused);
    const tangent=Math.tan(THREE.MathUtils.degToRad(camera.fov/2));
    // 横屏看完整小院，窄屏主要照顾门和招牌。
    doorPose.z = Math.max(3.18/tangent,2.54/(tangent*camera.aspect));
    entrance.layout(camera.aspect);
    invalidate();
  }
  function applyTier() {               // 画质档：0 全开 / 1 降清晰度 / 2 再关视差、关纸纹、关排线
    const base = Math.min(window.devicePixelRatio || 1, 2);
    Q.dpr = Q.tier === 0 ? base : Q.tier === 1 ? Math.max(1, base * 0.75) : Math.min(base, 1);
    lowU.value = Q.tier >= 2 ? 1 : 0;
    root.classList.toggle('low', Q.tier >= 2);
    if (Q.tier >= 2 && parallaxOn && parTo) { parallaxOn = false; parTo.x(0); parTo.y(0); parTo.yaw(0); parTo.pitch(0); }
    resize();
  }
  function degrade() { if (QP === 'lock' || Q.tier >= 2) return; Q.tier++; applyTier(); }

  /* ---------- 每帧：算镜头姿态 + 每张画的显色 ---------- */
  const pose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  const mix = (a, b, t) => { a.x = lerp(a.x, b.x, t); a.y = lerp(a.y, b.y, t); a.z = lerp(a.z, b.z, t); a.yaw = lerp(a.yaw, b.yaw, t); a.pitch = lerp(a.pitch, b.pitch, t); };
  function lookYaw(z, isUp) {
    let yaw = 0;
    for (const it of isUp ? upstairs : downstairs) {
      if (!it.side) continue;
      const a = z - it.z;
      const w = a > 3.85 ? smooth((7.55-a)/2.85) : smooth((a-.46)/3.39);
      yaw -= w * it.side * yawMax;
    }
    const remaining = z - (isUp ? upperEnd+VIEW_BACK : zEnd);
    return clamp(yaw,-yawMax,yawMax)*smooth(remaining/3.4);
  }
  function walkPose(s) {
    let x=0, y=EYE, z=stairZ, yaw=0, pitch=0;
    if (s <= firstEnd) {
      z=Z_IN-s; yaw=lookYaw(z,false);
    } else if (s < foot) {
      // 离开正墙，按三次曲线右拐。进出切线分别沿走廊、楼梯。
      const a=(s-firstEnd)/(foot-firstEnd), b=1-a;
      x=HALF*a*a*(2-a); z+= (zEnd-stairZ)*b*b*b;
      yaw=-TURN*smooth(a); pitch=.315*smooth((a-.22)/.78);
    } else if (s < top) {
      const a=(s-foot)/(top-foot);
      // 只沿斜坡升高，不随一阶一阶的棱边颠簸。坡头坡尾各留一小段圆滑过渡。
      const r=.095, k=Math.min(a,1-a);
      const rise=(k<r ? k*k/(2*r) : k-r/2)/(1-r);
      x=HALF+RUN*a; y+=H*(a<.5 ? rise : 1-rise);
      yaw=-TURN; pitch=.315*(1-smooth((a-.43)/.57));
    } else if (s < landing) {
      const a=(s-top)/(landing-top);
      x=HALF+RUN+HALF*Math.sin(a*TURN);
      z=upperStart+HALF*Math.cos(a*TURN);
      y+=H; yaw=-TURN*(1-smooth(a));
    } else {
      x=UP_X; y+=H; z=upperStart-(s-landing);
      yaw=lookYaw(z,true)*smooth((s-landing)/1.85);
    }
    pose.x=x+par.x*Math.cos(yaw); pose.z=z-par.x*Math.sin(yaw);
    pose.y=y+par.y; pose.yaw=yaw+par.yaw; pose.pitch=pitch+par.pitch;
  }

  const whitePaper=new THREE.Color(PAPER), greyPaper=new THREE.Color(0xd6d6d6);
  function update(dt) {
    if (state === 'walk') {
      const turn = smooth((cam.v-firstEnd+3)/3) * smooth((landing+3-cam.v)/3);
      follow(cam,dt,15,lerp(30,6.5,turn));
    }
    if (!scrollTween && destination!==null && Math.abs(cam.v-destination)<.01) destination=null;
    if (pendingFocus && !scrollTween && Math.abs(cam.v-pendingFocus.station)<.025) focusItem(pendingFocus);
    follow(focusK,dt,12,3);
    if (state === 'returning' && !focusK.v) finishReturn();
    if (state === 'walk') {
      doorK.v = clamp(1 + cam.v / EXIT, 0, 1);
      const open = smooth(clamp((cam.v + EXIT) / 1.3, 0, 1));
      entrance.hinges.forEach((hinge, i) => { hinge.y = (i === 0 ? 1.82 : -1.82) * open; });
      if (cam.v <= -EXIT + .01 && cam.target <= -EXIT + .01) {
        state = 'door';
        root.classList.add('locked');
        rail.inert = true; rail.classList.remove('on');
        hint.textContent = COARSE ? '轻点推门' : '点击或滚轮往前推 · 推门进来';
        hint.classList.add('on');
      }
    }
    walkPose(cam.v);
    facade.visible = doorK.v < 1;
    if (doorK.v < 1) mix(pose, doorPose, 1 - doorK.v);
    const k=focusK.v;
    if (k && focusPose) mix(pose,focusPose,k);
    camera.position.set(pose.x,pose.y,pose.z);
    camera.rotation.set(pose.pitch,pose.yaw,0);
    camera.zoom=k ? lerp(1,focusPose.zoom,k) : 1;
    const aspect=camera.aspect;
    camera.setViewOffset(aspect,1,stacked ? 0 : lensX*k*aspect,stacked ? lensY*k : 0,aspect,1);
    // 转弯前就准备好下一段，不在镜头还看得到的位置切掉任何平面。
    lower.visible = cam.v < top;
    stairs.visible = upstairs.length>0 && cam.v < landing+4;
    upper.visible = upstairs.length>0 && cam.v > firstEnd-12;
    const tint=smooth((cam.v-foot)/(landing-foot));
    scene.fog.color.copy(whitePaper).lerp(greyPaper,tint);
    paperU.value.setScalar(lerp(249,214,tint)/255);
    for (const it of items) {
      const d = camera.position.distanceTo(it.center);
      let rv = smooth((it.far - d) / (it.far - it.near));
      if (it === focused) rv = Math.max(rv,k);
      if (rv>.985 || (state==='walk' && Math.abs(it.station-cam.v)<.08)) it.seen=true;
      it.mat.uniforms.uReveal.value = it.seen ? 1 : rv;
      if (it.play) it.play.visible = it !== focused || k<.75;
    }
    updateRail();
    if (state==='focus' && k===1 && focused.work.type==='video') showScreen();
  }

  let lastT = 0, fAcc = 0, fN = 0;
  function tick(now) {                 // 只在有变化时才画，省电
    requestAnimationFrame(tick);
    if (root.classList.contains('listing') || document.hidden) { lastT = 0; dirty = false; return; }
    if (!dirty) { lastT = 0; return; }
    dirty = false;
    update(lastT ? Math.min((now-lastT)/1000,.05) : 1/60);
    renderer.render(scene, camera);
    if (lastT) {
      const dt = now - lastT;
      if (dt < 200) { fAcc += dt; fN++; if (fN >= 40) { if ((1000 * fN) / fAcc < 40) degrade(); fN = 0; fAcc = 0; } }
      else { fN = 0; fAcc = 0; }
    }
    lastT = now;
  }

  /* ---------- 按需加载封面：离镜头近的先加载 ---------- */
  const queue = items.slice();
  let loading = 0, done = 0;
  function setLoader() {
    const total = items.length;
    loaderEl.querySelector('span').textContent = '正在挂画 ' + done + '/' + total;
    loaderEl.style.setProperty('--p', (total ? (done / total) * 100 : 100) + '%');
    loaderEl.classList.toggle('on', done < total);
  }
  function pump() {
    if (loading >= 2 || !queue.length) return;
    queue.sort((a,b) => Math.abs(a.station-cam.v) - Math.abs(b.station-cam.v));
    const it = queue.shift();
    loading++;
    const img = new Image();
    img.onload = () => {
      const t = new THREE.Texture(img);
      t.colorSpace = THREE.NoColorSpace; t.anisotropy = maxAniso;
      t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
      it.aspect = img.naturalWidth / img.naturalHeight;
      it.mat.uniforms.uMap.value = t;
      it.mat.uniforms.uTexel.value.set(1 / img.naturalWidth, 1 / img.naturalHeight);
      it.mat.uniforms.uLoaded.value = 1;
      layoutItem(it);
      loading--; done++; setLoader(); invalidate(); pump();
    };
    img.onerror = () => { loading--; done++; setLoader(); pump(); };
    img.src = it.work.cover || it.work.src;
  }

  /* ---------- 入口门 ---------- */
  function enter() {
    if (state !== 'door') return;
    state = 'entering';
    hint.classList.remove('on');
    const D = RM ? 0.01 : 1;
    gsap.timeline({ onUpdate: invalidate, onComplete: () => {
      state = 'walk';
      root.classList.remove('locked');
      rail.inert = false;
      rail.classList.add('on');
      cam.target = 0;
      window.scrollTo(0, scrollFor(0));   // 镜头从门外自动走进走廊起点
      hint.textContent = COARSE ? '向上滑往前走 · 点画框看说明' : '滚轮往前推前进 · 往后拉后退 · 点画看说明';
      hint.classList.add('on');
      clearTimeout(hintTimer);
      hintTimer = setTimeout(() => hint.classList.remove('on'), 6000);
    } })
      .to(entrance.hinges, { y: i => i===0 ? 1.82 : -1.82, duration: .96 * D, ease: 'power2.inOut' }, 0)
      .to(doorK, { v: 1, duration: 1.5 * D, ease: 'power2.inOut' }, 0.35 * D);
  }

  /* ---------- 点画：推近 + 说明牌 ---------- */
  const lab = {
    card: labelEl.querySelector('.card'), tag: labelEl.querySelector('.tag'), h2: labelEl.querySelector('h2'),
    model: labelEl.querySelector('.model'), date: labelEl.querySelector('.date'), blurb: labelEl.querySelector('.blurb'),
    go: labelEl.querySelector('.go'), off: labelEl.querySelector('.off'), back: labelEl.querySelector('.back'),
  };
  const screen = $('screen'), video = screen.querySelector('video'), play = screen.querySelector('.play');
  const sound = labelEl.querySelector('.sound');
  function syncSound() {
    sound.textContent = video.muted ? '开启声音' : '静音';
  }
  function playVideo(fromTap) {
    if (state !== 'focus' || !focused?.play) return;
    video.muted = !fromTap;
    video.src = focused.work.src;
    video.hidden = false; play.hidden = true;
    syncSound(); sound.hidden = false;
    video.play().catch(() => {
      if (screen.hidden || video.error || !video.paused) return;
      video.hidden = true; play.hidden = false; sound.hidden = true;
    });
  }
  function showScreen() {
    // 与离轴投影使用同一中心和画芯尺寸，横竖屏切换后仍贴合内框。
    screen.style.left = (stacked ? 50 : 50-lensX*100)+'%';
    screen.style.top = (stacked ? 50-lensY*100 : 50)+'%';
    screen.style.width = focusPose.width*100+'%';
    screen.style.height = focusPose.height*100+'%';
    if (!screen.hidden) return;
    screen.hidden = false;
    video.poster = focused.work.cover;
    video.setAttribute('aria-label',focused.work.title);
    if (mobilePlayback || RM || navigator.connection?.saveData) play.hidden=false;
    else playVideo(false);
  }
  function stopVideo() {
    screen.hidden = video.hidden = play.hidden = sound.hidden = true;
    if (!video.hasAttribute('src')) return;
    video.pause(); video.removeAttribute('src'); video.load();
  }
  play.addEventListener('click', () => playVideo(true));
  sound.addEventListener('click', () => {
    video.muted = !video.muted;
    if (!video.muted && video.paused) video.play().catch(() => {});
  });
  video.addEventListener('volumechange',syncSound);
  video.addEventListener('error', () => {
    if (!video.hasAttribute('src') || !focused) return;
    lab.off.textContent = '浏览器无法播放，请打开原片。';
    lab.off.hidden=false; lab.go.hidden=false; lab.go.textContent='打开原片';
    video.hidden = sound.hidden = true;
  });
  function showLabel(it) {
    const w=it.work;
    labelEl.classList.toggle('media',!!it.upper);
    lab.tag.textContent = it.upper ? '二楼 · ' + (it.play ? '视频' : '图片') :
      w.featured ? '离线特展' : 'No. ' + String(it.index+1).padStart(2,'0');
    lab.h2.textContent=w.title; lab.model.textContent=w.model; lab.date.textContent=w.date; lab.blurb.textContent=w.blurb || '';
    lab.go.textContent = it.upper ? '查看原图' : '进入作品';
    lab.go.hidden = it.upper ? !!it.play : !w.page;
    lab.go.href = w.src || w.page || '#';
    lab.off.textContent='只有离线版 · 线上不加载模型';
    lab.off.hidden=!!(it.upper || w.page);
    labelEl.inert=false; labelEl.classList.add('on'); labelEl.setAttribute('aria-hidden','false');
    lab.card.scrollTop=0;
    lab.card.focus({preventScroll:true});
  }
  function hideLabel() {
    if (labelEl.contains(document.activeElement)) document.activeElement.blur();
    labelEl.inert=true; labelEl.classList.remove('on'); labelEl.setAttribute('aria-hidden','true');
    stopVideo();
  }

  function focusItem(it) {
    if (state !== 'walk' || !it) return;
    cancelTrip();
    if (Math.abs(cam.v-it.station)>7.5 || (it.upper ? cam.v<top : cam.v>foot)) {
      goTo(stationP(it)); pendingFocus=it; return;
    }
    // 记录点击时真实的镜头位置，停止尚未走完的惯性。
    cam.speed=0; cam.target=cam.v;
    root.classList.add('locked','focusing');
    window.scrollTo(0,scrollFor(cam.v));
    state='focus'; focused=it; focusPose=poseFor(it);
    showLabel(it); hint.classList.remove('on');
    focusK.target=1; invalidate();
  }
  function unfocus() {
    if (state !== 'focus') return;
    state='returning'; hideLabel();
    focusK.target=0; invalidate();
  }
  function finishReturn() {
    state='walk'; focused=null; focusPose=null;
    root.classList.remove('locked','focusing');
    window.scrollTo(0,scrollFor(cam.v));
  }
  lab.back.addEventListener('click',unfocus);

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const meshes = group => group.flatMap(it => [it.mesh,it.card]);
  const lowerFrames = meshes(downstairs), upperFrames = meshes(upstairs);
  function pick(x, y) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const frames = cam.v <= foot ? lowerFrames : cam.v >= top ? upperFrames : [];
    const hit = ray.intersectObjects(frames, false)[0];
    return hit ? hit.object.userData.item : null;
  }
  function tap(x, y) {
    if (state === 'door') { enter(); return; }
    if (state === 'walk') { const it = pick(x, y); if (it) focusItem(it); return; }
    if (state === 'focus' && pick(x, y)!==focused) unfocus();
  }
  let down = null, hoverT = 0;
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t;
    down = null;
    if (moved > 9 || dt > 500) return;
    tap(e.clientX, e.clientY);
  });
  canvas.addEventListener('pointercancel', () => { down = null; });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (parallaxOn && parTo) {         // 鼠标视差：镜头轻微偏移 + 轻微转头
      const nx = (e.clientX / window.innerWidth) * 2 - 1, ny = (e.clientY / window.innerHeight) * 2 - 1;
      parTo.x(-nx * 0.25); parTo.y(ny * 0.12); parTo.yaw(-nx * 0.035); parTo.pitch(-ny * 0.02);
    }
    const now = performance.now();
    if (state === 'walk' && now - hoverT > 90) { hoverT = now; canvas.style.cursor = pick(e.clientX, e.clientY) ? 'pointer' : ''; }
  });
  document.addEventListener('pointerleave', () => { if (parallaxOn && parTo) { parTo.x(0); parTo.y(0); parTo.yaw(0); parTo.pitch(0); } });

  /* ---------- 滚动 = 走路 ---------- */
  const stops = items.map(it => it.station);
  const stairsStop = foot - .22;
  if (upstairs.length) stops.push(stairsStop);
  stops.sort((a,b) => a-b);
  let activeItem = null, activeLevel = '', pendingFocus = null, nearStairs = false;
  function updateRail() {
    const s=cam.v, level = !upstairs.length || s<firstEnd+.5 ? '1' : s<landing-.3 ? 'stairs' : '2';
    const show = state==='walk' && upstairs.length && s>firstEnd-1.65 && s<firstEnd+1.2;
    if (show!==nearStairs) {
      nearStairs=show;
      clearTimeout(hintTimer);
      if (show) hint.textContent = COARSE ? '继续上滑 · 右转上二楼' : '继续滚动 · 右转上二楼';
      hint.classList.toggle('on',!!show);
    }
    let best=null, bd=Infinity;
    if (level!=='stairs') for (const it of level==='1' ? downstairs : upstairs) {
      const d=Math.abs(it.station-s);
      if (d<bd) { bd=d; best=it; }
    }
    if (level!==activeLevel) {
      activeLevel=rail.dataset.level=level;
      for (const b of rail.querySelectorAll('[data-floor]')) b.classList.toggle('on',b.dataset.floor===level);
    }
    if (best!==activeItem) {
      activeItem?.dot.classList.remove('on'); activeItem?.dot.removeAttribute('aria-current');
      activeItem=best;
      best?.dot.classList.add('on'); best?.dot.setAttribute('aria-current','step');
    }
  }
  function cancelTrip() {
    if (destination !== null) {
      // 跨楼长距离导航可能比镜头领先。中断时从当前画面的位置接管滚动。
      cam.target=cam.v; cam.speed=0;
      window.scrollTo(0,scrollFor(cam.v));
    }
    scrollTween?.kill(); scrollTween=null; destination=null; pendingFocus=null;
  }
  addEventListener('wheel', (e) => {
    if (listApi?.isOpen() || e.ctrlKey || e.metaKey) return;
    if (state === 'door') { if (e.deltaY < 0) { e.preventDefault(); enter(); } return; }
    if (state !== 'walk') { if (!e.target.closest?.('#label')) e.preventDefault(); return; }
    e.preventDefault();
    cancelTrip();
    const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? innerHeight : 1;
    window.scrollBy(0, -e.deltaY * unit);   // 滚轮往前推 = 前进，往后拉 = 后退
  }, {passive:false});
  canvas.addEventListener('touchstart',cancelTrip,{passive:true});
  addEventListener('scroll', () => {
    if (state !== 'walk' || listApi?.isOpen()) return;
    cam.target=clamp(window.scrollY / pxPerUnit() - EXIT, -EXIT, distance);
    if (cam.target>0.2 && !nearStairs) hint.classList.remove('on');
    invalidate();
  }, {passive:true});

  function goTo(p) {
    if (state!=='walk' || listApi?.isOpen()) return;
    cancelTrip();
    const start=cam.v/distance, end=clamp(p,-EXIT/distance,1), length=Math.abs(start-end)*distance;
    const obj={p:start};
    destination=end*distance;
    // 导航和按键只移动滚动位置。滑轮和手势随时能接手。
    scrollTween=gsap.to(obj,{
      p:end, duration:RM ? .01 : clamp(.4+length*.041,.55,2.65), ease:'power1.inOut',
      onUpdate() {
        window.scrollTo(0,scrollFor(obj.p*distance));
        cam.target=clamp(window.scrollY / pxPerUnit() - EXIT, -EXIT, distance);
        invalidate();
      },
      onComplete() { scrollTween=null; }
    });
  }
  function step(dir) {
    const pos = destination ?? cam.target;
    let next = dir>0 ? stops.find(s=>s>pos+.08) : stops.findLast(s=>s<pos-.08);
    goTo(next===undefined ? (dir>0 ? 1 : -EXIT/distance) : next/distance);
  }
  addEventListener('keydown', e => {
    if (listApi?.isOpen() || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key==='Escape') { unfocus(); return; }
    if (e.target.closest?.('button,a,input,select,textarea,video')) return;
    if (state==='door' && (e.key==='Enter' || e.key===' ')) { e.preventDefault(); enter(); return; }
    if (state!=='walk') return;
    if (['ArrowRight','ArrowDown','ArrowUp','ArrowLeft',' '].includes(e.key)) {
      e.preventDefault();
      if (!e.repeat) step(e.key==='ArrowLeft' || e.key==='ArrowUp' || e.shiftKey ? -1 : 1);
    } else if (e.key==='Enter') {
      if (activeItem) focusItem(activeItem); else step(1);
    } else if (e.key==='Home' || e.key==='End') {
      e.preventDefault(); goTo(e.key==='Home' ? 0 : 1);
    }
  });

  function railButton(cls,title,pos,content='',level='') {
    const b=document.createElement('button');
    b.type='button'; b.className=cls; b.title=title; b.setAttribute('aria-label',title);
    b.innerHTML=content;
    if (level) b.dataset.floor=level;
    b.addEventListener('click',()=>{ b.blur(); goTo(pos/distance); });
    rail.appendChild(b); return b;
  }
  const icon = path => '<svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" fill="none" aria-hidden="true"><path d="'+path+'"/></svg>';
  railButton('home','回到门外',-EXIT,icon('M3 21h18 M6 21V3h12v18 M9 21V6l6 2v13 M13 14h.1'));
  function floorButtons(level,title,group) {
    if (!group.length) return;
    railButton('floor',title,group[0].station,level+'F',level);
    group.forEach((it,i) => {
      const name = title+' · '+(i+1)+' '+it.work.title;
      it.dot=railButton('dot '+(it.upper?'up':'down'),name,it.station);
    });
  }
  floorButtons('1','一楼 · 作品厅',downstairs);
  if (upstairs.length) {
    railButton('stairs','楼梯',stairsStop,icon('M2 19h5v-5h5V9h5V4h5 M2 11l7-7 M4 4h5v5'),'stairs');
    floorButtons('2','二楼 · AI 影像厅',upstairs);
  }

  /* ---------- 其它 ---------- */
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    if (listApi) listApi.fail('显卡上下文丢了，已切到列表视图。');
  });
  if (listApi) {
    listApi.onShow = () => {
      cancelTrip();
      if (focused) { hideLabel(); focusK.v=focusK.target=0; finishReturn(); }
      root.classList.remove('focusing');
    };
    listApi.onHide = () => {
      root.classList.toggle('locked',state==='door' || state==='entering');
      $('listBtn').blur();
      resize();
    };
  }
  document.addEventListener('visibilitychange',invalidate);
  $('grain').style.backgroundImage = 'url(' + grain().toDataURL() + ')';
  new ResizeObserver(resize).observe(canvas);
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => location.reload());

  items.forEach(layoutItem);
  applyTier();
  setLoader(); pump(); pump(); updateRail();
  hint.textContent = COARSE ? '轻点推门' : '点击推门';
  hint.classList.add('on');
  requestAnimationFrame(tick);

  window.__gallery = {                    // 调试 / 自查用
    get state() { return state; }, get tier() { return Q.tier; }, get dpr() { return Q.dpr; }, get zEnd() { return zEnd; },
    get focusK() { return focusK.v; }, get doorK() { return doorK.v; }, get yaw() { return pose.yaw; },
    items, enter, focus: (i) => focusItem(items[i]), unfocus, goTo, stationP, progress,
    camera, scene, renderer, route: { distance, firstEnd, foot, top, landing },
    get position() { return cam.v; }, get target() { return cam.target; },
  };
}

main();
