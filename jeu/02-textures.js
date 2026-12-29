/* ============ 2. Textures procédurales (couleur, relief, rugosité) ============ */
function tn(x, y, per) { // Perlin répétable
  const X = floor(x), Y = floor(y), fx = x - X, fy = y - Y, m = v => ((v % per) + per) % per;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), x0 = m(X) & 255, x1 = m(X + 1) & 255, y0 = m(Y) & 255, y1 = m(Y + 1) & 255;
  const a = gdot(PERM[PERM[x0] + y0], fx, fy), b = gdot(PERM[PERM[x1] + y0], fx - 1, fy), c = gdot(PERM[PERM[x0] + y1], fx, fy - 1), d = gdot(PERM[PERM[x1] + y1], fx - 1, fy - 1);
  return lerp(lerp(a, b, u), lerp(c, d, u), v) * 1.4;
}
const tf = (u, v, per, oct = 4) => { let s = 0, a = .5; for (let o = 0; o < oct; o++) { s += a * tn(u * per, v * per, per); per *= 2; a *= .5; } return s; };
const TX = {};
function makeTex(name, N, nstr, fn, metalMap) {
  const col = new Uint8Array(N * N * 4), nor = new Uint8Array(N * N * 4), rgh = new Uint8Array(N * N * 4), H = new Float32Array(N * N), o = [0, 0, 0, 0, 0, 0];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { o[5] = 0; fn(x / N, y / N, o); const i = y * N + x, k = i * 4; col[k] = clamp(o[0], 0, 255); col[k + 1] = clamp(o[1], 0, 255); col[k + 2] = clamp(o[2], 0, 255); col[k + 3] = 255; H[i] = o[3]; rgh[k + 1] = clamp(o[4] * 255, 0, 255); rgh[k + 2] = clamp(o[5] * 255, 0, 255); rgh[k + 3] = 255; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N]) * nstr * N / 256, dy = (H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x]) * nstr * N / 256, l = 1 / hypot(dx, dy, 1), k = (y * N + x) * 4;
    nor[k] = (-dx * l * .5 + .5) * 255; nor[k + 1] = (-dy * l * .5 + .5) * 255; nor[k + 2] = (l * .5 + .5) * 255; nor[k + 3] = 255;
  }
  const mk = (d, srgb) => { const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = min(8, renderer.capabilities.getMaxAnisotropy()); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return TX[name] = { map: mk(col, true), normalMap: mk(nor), roughnessMap: mk(rgh) };
}
const rgb = (o, r, g, b, m = 1) => { o[0] = r * m; o[1] = g * m; o[2] = b * m; };
const texSteps = [
  () => makeTex('sand', Q().tex, 5, (u, v, o) => {
    const w = tf(u, v, 3, 3) * .55 + tf(u, v, 9, 2) * .1, s = sin(TAU * (v * 13 + w * 3 + u * 2)), rp = (s * .5 + .5) ** 1.5, g = random(), n = tf(u, v, 6, 5);
    rgb(o, 214, 163, 108, .84 + rp * .09 + n * .18 + (g - .5) * .16); o[3] = rp * .34 * (.6 + n) + g * .035 + n * .2; o[4] = .93;
  }),
  () => makeTex('rock', Q().tex, 7, (u, v, o) => {
    const n = tf(u, v, 5, 6), c = 1 - abs(tf(u + .3, v, 4, 5)) * 2, c2 = 1 - abs(tn(u * 16, v * 16, 16)); const h = n * .6 + c * .5 - (c2 > .96 ? .1 : 0);
    rgb(o, 168, 106, 74, .72 + h * .42 + (random() - .5) * .08); o[3] = h; o[4] = .9;
  }),
  () => makeTex('asphalt', Q().tex, 4, (u, v, o) => {
    const n = tf(u, v, 4, 5), g = random(), cr = min(abs(tf(u, v, 5, 4)), abs(tf(u + .5, v + .2, 7, 4)) * 1.4), ck = cr < .012 ? 1 : 0, st = tn(u * 90, v * 90, 90);
    rgb(o, 96, 91, 86, (.86 + n * .3 + (g - .5) * .28 + st * .14) * (ck ? .45 : 1)); o[3] = g * .1 + st * .12 - ck * .5 + n * .1; o[4] = .88 - n * .1;
  }),
  () => makeTex('adobe', 256, 5, (u, v, o) => {
    const n = tf(u, v, 4, 5), f = tf(u, v, 24, 3), cr = abs(tf(u, v, 3, 5)) < .008 && n > -.1 ? 1 : 0;
    rgb(o, 201, 156, 114, .88 + n * .28 + f * .14 - cr * .3); o[3] = n * .4 + f * .3 - cr * .35 + random() * .03; o[4] = .95;
  }),
  () => makeTex('plaster', 256, 4, (u, v, o) => {
    const n = tf(u, v, 3, 5), f = tf(u, v, 20, 3), pe = smooth(.14, .2, n + f * .4), dr = max(0, tf(u * 1, v * .2 + .2, 12, 3));
    const m = .92 + f * .1 - dr * .3; o[0] = lerp(214, 168, pe) * m; o[1] = lerp(205, 128, pe) * m; o[2] = lerp(184, 98, pe) * m; o[3] = -pe * .28 + f * .14; o[4] = .92;
  }),
  () => makeTex('concrete', 256, 3, (u, v, o) => {
    const n = tf(u, v, 4, 6), cr = abs(tf(u + .1, v, 3, 5)) < .006 ? 1 : 0; rgb(o, 158, 148, 134, .86 + n * .35 + (random() - .5) * .08 - cr * .35); o[3] = n * .2 + random() * .04 - cr * .4; o[4] = .9;
  }),
  () => makeTex('corr', 256, 9, (u, v, o) => {
    const w = sin(TAU * u * 8), n = tf(u, v, 4, 5), st = tf(u * 1, v * .25, 16, 3), r = smooth(-.1, .5, n * .9 + st * 1.1 + tf(u, v, 32, 2) * .5) * .85, m = .84 + w * .1 + (random() - .5) * .06;
    o[0] = lerp(178, 138, r) * m; o[1] = lerp(172, 88, r) * m; o[2] = lerp(162, 56, r) * m; o[3] = w * .42 + r * random() * .05; o[4] = lerp(.5, .95, r); o[5] = lerp(.6, .05, r);
  }),
  () => makeTex('wood', 256, 5, (u, v, o) => {
    const p = floor(v * 6), e = abs(v * 6 - p - .5), g = tf(u * 1 + p * .37, v * 6, 4, 4) + tn(u * 8 + p * 9, v * 96, 256) * .35, gap = e > .47 ? 1 : 0, t = (ihash(p, 3) % 100) / 100;
    rgb(o, 154, 116, 80, (.74 + t * .28 + g * .32) * (gap ? .35 : 1)); o[3] = g * .22 - gap * .6; o[4] = .86;
  }),
  () => makeTex('tile', 256, 3, (u, v, o) => {
    const x = u * 4, y = v * 4, i = floor(x), j = floor(y), e = max(abs(x - i - .5), abs(y - j - .5)), gr = e > .47 ? 1 : 0, n = tf(u, v, 5, 5), t = (i + j) & 1;
    const m = .85 + n * .3 + (ihash(i, j) % 50) / 400; if (gr) rgb(o, 92, 80, 68, m); else t ? rgb(o, 178, 98, 70, m) : rgb(o, 206, 192, 164, m); o[3] = -gr * .3 + n * .05; o[4] = gr ? .95 : .55 + n * .4;
  }),
  () => makeTex('fabric', 256, 3, (u, v, o) => {
    const w = sin(TAU * u * 64) * sin(TAU * v * 64), n = tf(u, v, 5, 5); rgb(o, 225, 220, 208, .8 + w * .06 + n * .3); o[3] = w * .1 + n * .5; o[4] = .97;
  }),
  () => makeTex('lime', 256, 2, (u, v, o) => { const n = tf(u, v, 4, 5), f = tf(u, v, 28, 3); rgb(o, 232, 225, 212, .9 + n * .16 + f * .07 + (random() - .5) * .03); o[3] = n * .25 + f * .3; o[4] = .93; }),
  () => makeTex('metal', 256, 2, (u, v, o) => {
    const n = tf(u, v, 5, 5), sc = tn(u * 3 + v * 40, v * 60, 60) > .55 ? 1 : 0, r = smooth(.16, .3, n + tf(u, v, 22, 3) * .5), m = .9 + n * .14 + sc * .06;
    o[0] = lerp(224, 122, r) * m; o[1] = lerp(222, 70, r) * m; o[2] = lerp(216, 42, r) * m; o[3] = -r * .15 + n * .06 + r * random() * .08; o[4] = lerp(.42 + n * .3, .95, r); o[5] = lerp(.75, .05, r);
  }),
];

/* matériaux de décor : saleté à grande échelle, sable déposé sur le dessus, ombre intérieure */
const M = {}, DUST = 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.31,.165),smoothstep(.5,.95,nW.y)*smoothstep(.25,.75,wn(vW.xz*1.1)*.6+wn(vW.xz*5.)*.3+.12)*.75*vAo);';
function decor(name, tex, scale, extra = {}, dust = true) {
  const t = tex ? { ...TX[tex], metalnessMap: TX[tex].roughnessMap } : {}, m = new THREE.MeshStandardMaterial({ ...t, vertexColors: true, roughness: 1, metalness: tex ? 1 : 0, ...extra }); if (tex && !extra.normalScale) m.normalScale.set(1, 1);
  m.userData.s = scale; return M[name] = patch(m, 'decor' + (dust ? 1 : 0), { ao: true, frag: `float g_=wn(vW.xz*.4+vW.y*.5)*.55+wn(vec2(vW.x+vW.z,vW.y)*1.9)*.45;diffuseColor.rgb*=mix(.74,1.14,g_);${dust ? DUST : ''}` });
}
function makeMaterials() {
  decor('adobe', 'adobe', 1 / 3); decor('plaster', 'plaster', 1 / 3); decor('concrete', 'concrete', 1 / 4); decor('corr', 'corr', 1 / 1.4, { side: THREE.DoubleSide }); decor('wood', 'wood', 1 / 1.2); decor('tile', 'tile', 1 / 1.6);
  decor('fabric', 'fabric', 1 / 1.5, { side: THREE.DoubleSide }); decor('metal', 'metal', 1 / 1.2); decor('rock', 'rock', 1 / 3);
  decor('lime', 'lime', 1 / 3.5, { metalness: 0 }, false);
  decor('dark', null, 1, { roughness: .8, color: 0x2a2724 }); decor('rubber', null, 1, { roughness: .92, color: 0x1b1a19 }); decor('chrome', null, 1, { roughness: .22, metalness: 1, color: 0xd8d4cc }, false);
  decor('plain', null, 1, { roughness: .7 }, false); decor('leather', 'fabric', 1.5, { roughness: .62, metalness: 0, normalScale: new THREE.Vector2(.4, .4) }, false);
  decor('steel', 'metal', 1, { roughness: .8, metalness: .45, color: 0xb5b2ac }, false); decor('lamp', null, 1, { emissive: 0xffd9a0, emissiveIntensity: 2.5 }, false); decor('red', null, 1, { color: 0x8c1510, emissive: 0xff1808, emissiveIntensity: .25, roughness: .25 }, false);
  const g = new THREE.MeshStandardMaterial({ color: 0x9fb0ac, roughness: .06, metalness: 0, transparent: true, opacity: .22, side: THREE.DoubleSide, depthWrite: false, vertexColors: true });
  g.userData.s = 1; M.glass = patch(g, 'glass', { ao: true, frag: 'float g_=smoothstep(.35,.9,wn(vW.xy*2.+vW.z*2.)*.6+wn(vW.xy*9.+vW.z*7.)*.4);diffuseColor=mix(diffuseColor,vec4(.62,.46,.3,.62),g_*.7);roughnessFactor=mix(.06,.8,g_);' });
}

/* textes et images dessinées */
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const grime = (g, w, h, n = 110) => { for (let i = 0; i < n; i++) { const a = random() * .13; g.fillStyle = random() < .6 ? `rgba(120,74,38,${a})` : `rgba(240,215,175,${a})`; const r = random() ** 3 * w * .1 + 1; g.beginPath(); g.ellipse(random() * w, random() * h, r, r * (.3 + random()), random() * 3, 0, 7); g.fill(); } };
const signCache = {};
function signMat(txt, o = {}) {
  const k = txt + JSON.stringify(o); if (signCache[k]) return signCache[k]; const W = o.w || 512, Hh = o.h || 256;
  const t = canvasTex(W, Hh, g => { g.fillStyle = o.bg || '#e9dfca'; g.fillRect(0, 0, W, Hh); if (o.bd) { g.strokeStyle = o.bd; g.lineWidth = W * .018; g.strokeRect(W * .03, W * .03, W * .94, Hh - W * .06); } g.fillStyle = o.fg || '#a83420'; g.textAlign = 'center'; g.textBaseline = 'middle'; const L = txt.split('|'); let fs = min(Hh * .78 / L.length, 200); g.font = `900 ${fs}px Overpass,Arial Black,sans-serif`; const mw = max(...L.map(l => g.measureText(l).width)); if (mw > W * .86) fs *= W * .86 / mw; g.font = `900 ${fs}px Overpass,Arial Black,sans-serif`; L.forEach((l, i) => g.fillText(l, W / 2, Hh / 2 + (i - (L.length - 1) / 2) * fs * 1.08 + fs * .05)); grime(g, W, Hh); });
  return signCache[k] = new THREE.MeshStandardMaterial({ map: t, roughness: .75, metalness: .05, side: o.ds ? THREE.DoubleSide : THREE.FrontSide });
}
