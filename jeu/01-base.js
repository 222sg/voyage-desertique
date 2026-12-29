/* ============ 1. Bases : maths, bruit, réglages ============ */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const { PI, sin, cos, abs, min, max, sqrt, floor, round, hypot, exp, atan2, sign, random } = Math;
const TAU = PI * 2;
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const $ = id => document.getElementById(id);
const damp = (a, b, k, dt) => lerp(a, b, 1 - exp(-k * dt));
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
function rng(s) { s |= 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const ihash = (x, y, s = 0) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 2147483647) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return (h ^ h >>> 16) >>> 0; };

/* bruit de Perlin 2D et 3D */
const PERM = new Uint8Array(512);
function seedNoise(seed) { const r = rng(seed), p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = floor(r() * (i + 1));[p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) PERM[i] = p[i & 255]; }
seedNoise(7);
const G2 = [1, 0, -1, 0, 0, 1, 0, -1, .7071, .7071, -.7071, .7071, .7071, -.7071, -.7071, -.7071];
function gdot(h, x, y) { h = (h & 7) << 1; return G2[h] * x + G2[h + 1] * y; }
function perlin(x, y) {
  const X = floor(x), Y = floor(y), fx = x - X, fy = y - Y, xi = X & 255, yi = Y & 255;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10), A = PERM[xi] + yi, B = PERM[xi + 1] + yi;
  const a = gdot(PERM[A], fx, fy), b = gdot(PERM[B], fx - 1, fy), c = gdot(PERM[A + 1], fx, fy - 1), d = gdot(PERM[B + 1], fx - 1, fy - 1);
  return (a + (b - a) * u + ((c + (d - c) * u) - (a + (b - a) * u)) * v) * 1.4;
}
function noise3(x, y, z) { // bruit de valeur 3D
  const X = floor(x), Y = floor(y), Z = floor(z); let u = x - X, v = y - Y, w = z - Z; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const h = (i, j, k) => PERM[(PERM[(PERM[X + i & 255] + Y + j) & 255] + Z + k) & 255] / 127.5 - 1;
  return lerp(lerp(lerp(h(0, 0, 0), h(1, 0, 0), u), lerp(h(0, 1, 0), h(1, 1, 0), u), v), lerp(lerp(h(0, 0, 1), h(1, 0, 1), u), lerp(h(0, 1, 1), h(1, 1, 1), u), v), w);
}

/* réglages */
const TOUCH = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window && innerWidth < 1100;
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }, del(k) { try { localStorage.removeItem(k); } catch { } } };
const OPT = Object.assign({ q: TOUCH ? 1 : 2, sens: 1, vol: .7, fps: false }, store.get('vd-opt') || {});
const QUAL = [
  { n: 'Basse', pr: .8, seg: 24, sh: 1024, ext: 36, post: false, view: .7, grass: .35, tex: 256 },
  { n: 'Moyenne', pr: 1.25, seg: 32, sh: 2048, ext: 45, post: true, view: .85, grass: .7, tex: 512 },
  { n: 'Haute', pr: 1.75, seg: 48, sh: 4096, ext: 65, post: true, view: 1, grass: 1, tex: 512 }];
const Q = () => QUAL[OPT.q];

/* rendu */
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: OPT.q < 2 ? !Q().post : false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .92;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, 1, .07, 3600); camera.rotation.order = 'YXZ'; scene.add(camera);

/* uniformes partagés : brume colorée par le soleil, utilisée par tous les matériaux */
const U = { fogSun: { value: V(0, 1, 0) }, fogSunCol: { value: new THREE.Color() }, time: { value: 0 }, storm: { value: 0 } };
scene.fog = new THREE.FogExp2(0xd9b48a, .0009);
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogDir;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvFogDir=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\nuniform vec3 fogColor;uniform vec3 fogSun;uniform vec3 fogSunCol;varying vec3 vFogDir;\n#ifdef FOG_EXP2\nuniform float fogDensity;\n#endif\n#endif';
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
float fd=length(vFogDir);vec3 fdir=vFogDir/max(fd,.001);
float hf=clamp(1.-fdir.y*1.6,.25,1.);
float ff=1.-exp(-pow(fd*fogDensity*hf,1.35));
gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(fogColor,fogSunCol,pow(max(dot(fdir,fogSun),0.),5.)),clamp(ff,0.,1.));
#endif`;
const fogHook = sh => { sh.uniforms.fogSun = U.fogSun; sh.uniforms.fogSunCol = U.fogSunCol; };
THREE.Material.prototype.onBeforeCompile = fogHook;

const GLN = `
float h21(vec2 p){p=mod(p,289.);return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float wn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float h31(vec3 p){p=mod(p,289.);return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float wn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
/* ajoute du code GLSL à un matériau standard ; vW = position monde, vO = position objet */
function patch(mat, key, { uni = {}, pars = '', frag = '', vpars = '', vert = '', ao = false } = {}) {
  mat.onBeforeCompile = sh => {
    fogHook(sh); Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;varying vec3 vO;${ao ? 'attribute float ao;varying float vAo;' : ''}${vpars}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n{vec4 q_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq_=instanceMatrix*q_;\n#endif\nvW=(modelMatrix*q_).xyz;vO=position;${ao ? 'vAo=ao;' : ''}${vert}}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;varying vec3 vO;${ao ? 'varying float vAo;' : ''}${GLN}${pars}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{vec3 nW=inverseTransformDirection(normal,viewMatrix);${frag}}`);
    if (ao) sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=vAo;reflectedLight.indirectSpecular*=vAo;');
  };
  mat.customProgramCacheKey = () => key; return mat;
}
