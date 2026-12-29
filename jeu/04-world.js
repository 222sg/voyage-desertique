/* ============ 4. Monde : relief infini, route, ciel, végétation ============ */
let SEED = 1234, RS = [0, 0, 0, 0, 0, 0];
const SP = 340, GOAL = 24, CITY = 28, CZ = -CITY * SP, PADR = 25;           // un lieu tous les 340 m, l'oasis est le 24e
function setSeed(s) { SEED = s; const r = rng(s); RS = RS.map(() => r() * TAU); seedNoise(s); padCache.clear(); poiCache.clear(); cellCache.clear(); }
const rx0 = z => 74 * sin(z * .0021 + RS[0]) + 26 * sin(z * .0056 + RS[1]);
const roadX = z => { const x = rx0(z) - rx0(0), d = abs(z - CZ); return d < 335 ? lerp(x, rx0(CZ) - rx0(0), smooth(330, 105, d)) : x; }; // tout droit et à plat dans la ville
const roadDX = z => abs(z - CZ) < 336 ? roadX(z + .5) - roadX(z - .5) : 74 * .0021 * cos(z * .0021 + RS[0]) + 26 * .0056 * cos(z * .0056 + RS[1]);
const roadH = z => { const d = abs(z - CZ); return d < 335 ? lerp(rh0(z), rh0(CZ), smooth(330, 115, d)) : rh0(z); };
const rh0 = z => 8 * sin(z * .0017 + RS[2]) + 3.4 * sin(z * .0049 + RS[3]) + 1.2 * sin(z * .0131 + RS[4]);

const poiCache = new Map(), padCache = new Map(), cellCache = new Map();
const TYPES = ['maison', 'station', 'casse', 'maison', 'motel', 'poste', 'station', 'entrepot', 'maison', 'poste'];
function poi(i) {
  let p = poiCache.get(i); if (p) return p; const r = rng(ihash(i, 11, SEED)), z = i === 0 ? 0 : -i * SP + (r() - .5) * 90, side = i === 0 ? 1 : r() < .5 ? -1 : 1, off = 33 * sqrt(1 + roadDX(z) ** 2);
  p = { id: i, key: 'p' + i, x: roadX(z) + side * off, z, y: roadH(z), rot: -side * PI / 2, r: PADR, off: false, seed: ihash(i, 5, SEED) };
  p.type = i === 0 ? 'garage' : i === GOAL ? 'oasis' : i === 1 ? 'maison' : i === 2 ? 'station' : i === 3 ? 'casse' : i === 4 ? 'poste' : i === 8 ? 'entrepot' : i === 14 ? 'casse' : TYPES[floor(r() * TYPES.length)];
  if (i !== GOAL && i > 4 && i % 5 === 2) p.type = 'station'; if (p.type === 'oasis') p.r = 40, p.x = roadX(z) + side * 52; if (i === CITY) Object.assign(p, { type: 'ville', x: roadX(CZ), z: CZ, y: roadH(CZ), rot: 0, r: 108 });
  poiCache.set(i, p); return p;
}
function offPoi(j) {
  const k = 'o' + j; let p = poiCache.get(k); if (p) return p; const r = rng(ihash(j, 77, SEED)), z = -(j * 850 + 510 + r() * 60), side = r() < .5 ? -1 : 1, x = roadX(z) + side * (150 + r() * 90);
  p = { id: k, key: k, x, z, y: rawH(x, z), rot: r() * TAU, r: 20, off: true, type: j % 2 ? 'ruines' : 'avion', seed: ihash(j, 6, SEED) }; poiCache.set(k, p); return p;
}
function padsNear(z) {
  const b = floor(z / 170); let a = padCache.get(b); if (a) return a; a = []; padCache.set(b, a); const c = b * 170 + 85, i = round(-c / SP);
  for (let k = i - 1; k <= i + 1; k++) { const p = poi(k); if (abs(p.z - c) < 170 + (k === CITY ? 100 : 0)) a.push(p); }
  const j = round((-c - 510) / 850); for (let k = j - 1; k <= j + 1; k++) { const p = offPoi(k); if (abs(p.z - c) < 170) a.push(p); } return a;
}
function rawH(x, z) {
  const dx = abs(x - roadX(z)), rh = roadH(z); if (dx < 5) return rh; let h = rh; const w = smooth(9, 120, dx);
  const rg = 1 - abs(perlin(x * .0062 + z * .0021, z * .0036)), big = rg * rg * 15 - 7;
  h += w * (big + perlin(x * .0017 + 40, z * .0017) * 16 + perlin(x * .021, z * .021) * 1.6) + smooth(6, 16, dx) * (perlin(x * .055, z * .055) * .45 + perlin(x * .17, z * .17) * .1);
  const far = smooth(290, 430, dx);
  if (far > 0) { const e = perlin(x * .013, z * .013) * .05 + perlin(x * .04, z * .04) * .022, m = perlin(x * .0019 + 9.3, z * .0019 + 3.1) + e; h += far * (smooth(.2, .245, m) * 48 + smooth(.33, .365, m) * 44 + smooth(.08, .2, m) * 15); }
  return h;
}
function H(x, z) { let h = rawH(x, z); for (const p of padsNear(z)) { const d = hypot(x - p.x, z - p.z); if (d < p.r + 30) { const k = smooth(p.r + 28, p.r, d); let y = p.y; if (p.type === 'oasis') y -= smooth(15, 8, hypot(x - p.x, z - p.z)) * 1.3; h = lerp(h, y, abs(x - roadX(z)) < 5 ? 0 : k); } } return h; }
function normalAt(x, z, o) { const e = .35, a = H(x + e, z) - H(x - e, z), b = H(x, z + e) - H(x, z - e); return o.set(-a, 2 * e, -b).normalize(); }

/* --- relief en quadtree --- */
let terrMat, roadMat; const terr = { nodes: new Map(), want: [], q: [], idx: null, seg: 0, last: null, group: new THREE.Group() }; scene.add(terr.group);
function makeWorldMaterials() {
  terrMat = new THREE.MeshStandardMaterial({ map: TX.sand.map, roughness: .95, metalness: 0 });
  patch(terrMat, 'terrain', {
    uni: { sN: { value: TX.sand.normalMap }, rC: { value: TX.rock.map }, rN: { value: TX.rock.normalMap } }, vpars: 'attribute float gv;varying float vGv;', vert: 'vGv=gv;',
    pars: 'uniform sampler2D sN,rC,rN;varying float vGv;',
    frag: `float dist=length(vViewPosition);vec2 p=vW.xz;
    float mac=wn(p*.018)*.6+wn(p*.07)*.4;
    vec3 a1=texture2D(map,p*.22).rgb,a2=texture2D(map,p*.031+.3).rgb,a3=texture2D(map,p*.0043).rgb;
    vec3 sand=mix(a1,a2,smoothstep(8.,60.,dist)*.8);sand=sand*mix(vec3(1.),a3/vec3(.62,.35,.14),.5);
    sand*=mix(vec3(1.05,.98,.9),vec3(.94,.86,.78),smoothstep(.35,.75,mac));
    vec3 n1=texture2D(sN,p*.22).xyz*2.-1.,n2=texture2D(sN,p*.031+.3).xyz*2.-1.;
    vec2 nn=n1.xy*(1.-smoothstep(10.,70.,dist))*.85+n2.xy*.4*(1.-smoothstep(100.,500.,dist));
    float slope=1.-nW.y;float rk=smoothstep(.16,.3,slope+(wn(p*.12)-.5)*.1);
    vec3 bl=pow(abs(nW),vec3(4.));bl/=bl.x+bl.y+bl.z;float rs=.07;
    vec3 rock=texture2D(rC,vW.zy*rs).rgb*bl.x+texture2D(rC,p*rs).rgb*bl.y+texture2D(rC,vW.xy*rs).rgb*bl.z;
    vec3 rock2=texture2D(rC,vW.zy*rs*.17).rgb*bl.x+texture2D(rC,p*rs*.17).rgb*bl.y+texture2D(rC,vW.xy*rs*.17).rgb*bl.z;
    float st=vW.y*.22+wn(p*.02)*2.2;float band=wn(vec2(st*1.7,3.))*.6+wn(vec2(st*6.,9.))*.4;
    rock=mix(rock,rock2*1.25,.5)*mix(vec3(.72,.52,.44),vec3(1.32,1.12,.92),smoothstep(.25,.75,band));
    vec3 rn=(texture2D(rN,vW.zy*rs).xyz*2.-1.)*bl.x+(texture2D(rN,vW.xy*rs).xyz*2.-1.)*bl.z;
    float gr=vGv*smoothstep(.25,.7,wn(p*1.3)*.5+wn(p*6.)*.3+wn(p*.3)*.3);
    vec3 grav=texture2D(rC,p*.9).rgb*vec3(.82,.86,.86)*mix(.75,1.15,wn(p*9.));
    sand=mix(sand,grav,gr*.65);
    diffuseColor.rgb=mix(sand,rock,rk);
    vec3 w=normalize(nW+vec3(nn.x,0.,nn.y)*(1.-rk)*(1.-gr*.5)+(vec3(rn.y,rn.y,rn.x))*rk*.55);
    normal=normalize((viewMatrix*vec4(w,0.)).xyz);roughnessFactor=mix(.96,.88,rk);`
  });
  roadMat = new THREE.MeshStandardMaterial({ ...TX.asphalt, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, metalness: 0 });
  patch(roadMat, 'road', {
    vpars: 'attribute vec2 rd;varying vec2 vRd;', vert: 'vRd=rd;', pars: 'varying vec2 vRd;',
    frag: `float x=vRd.x,z=vRd.y;float e=abs(x);float n=wn(vec2(x*1.1,z*.35))*.55+wn(vec2(x*4.,z*3.))*.3+wn(vec2(x*.3,z*.05)+4.)*.35;
    float wear=smoothstep(.35,.75,wn(vec2(x*7.,z*2.5))*.6+wn(vec2(x*25.,z*25.))*.4);
    float c=smoothstep(.09,.06,e)*step(fract(z/9.),.42);float s=smoothstep(.07,.05,abs(e-3.35));
    diffuseColor.rgb*=mix(.82,1.08,wn(vec2(x*.6,z*.08)));
    diffuseColor.rgb*=1.-.22*smoothstep(.55,.15,abs(e-1.55));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.7,.52),max(c,s*.9)*(.35+.6*wear));
    float sd=smoothstep(.62,.95,n+smoothstep(2.4,4.1,e)*.55);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.335,.17),sd*.9);roughnessFactor=mix(roughnessFactor,.97,sd);
    diffuseColor.a=1.-smoothstep(3.7,4.5,e+(n-.6)*1.2);`
  });
}
function terrGeo(size, ox, oz) {
  const n = terr.seg, m = n + 3, c = size / n, hs = new Float32Array(m * m), P = new Float32Array(m * m * 3), N = new Float32Array(m * m * 3), G = new Float32Array(m * m);
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) hs[j * m + i] = H(ox + (i - 1) * c, oz + (j - 1) * c);
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
    const ci = clamp(i, 1, n + 1), cj = clamp(j, 1, n + 1), sk = ci !== i || cj !== j, k = j * m + i, x = (ci - 1) * c, z = (cj - 1) * c, wx = ox + x, wz = oz + z, d = abs(wx - roadX(wz)); let h = hs[cj * m + ci];
    h -= smooth(8, 5.4, d) * (.05 + c * .035); if (sk) h -= c * 1.6 + .5; P[k * 3] = x; P[k * 3 + 1] = h; P[k * 3 + 2] = z;
    const a = hs[cj * m + ci + 1] - hs[cj * m + ci - 1], b = hs[(cj + 1) * m + ci] - hs[(cj - 1) * m + ci], l = 1 / hypot(a, 2 * c, b); N[k * 3] = -a * l; N[k * 3 + 1] = 2 * c * l; N[k * 3 + 2] = -b * l;
    let g = smooth(13, 5, d); for (const p of padsNear(wz)) g = max(g, smooth(p.r + 6, p.r - 8, hypot(wx - p.x, wz - p.z)) * .8); G[k] = g;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(m * m * 2), 2)); g.setAttribute('gv', new THREE.BufferAttribute(G, 1)); g.setIndex(terr.idx); return g;
}
function terrReset() { terr.nodes.forEach(m => { m.geometry.dispose(); terr.group.remove(m); }); terr.nodes.clear(); terr.last = null; terr.want = []; terr.seg = Q().seg; const n = terr.seg, m = n + 3, I = []; for (let j = 0; j < m - 1; j++) for (let i = 0; i < m - 1; i++) { const a = j * m + i; I.push(a, a + m, a + 1, a + 1, a + m, a + m + 1); } terr.idx = new THREE.BufferAttribute(new Uint16Array(I), 1); roads.forEach(freeGroup); roads.clear(); }
function terrUpdate(p, budget = 2) {
  if (!terr.last || hypot(p.x - terr.last.x, p.z - terr.last.z) > 14) {
    terr.last = { x: p.x, z: p.z }; const want = [], R = 1024, vis = 2500 * Q().view;
    const rec = (x, z, s) => { const d = hypot(max(x - p.x, 0, p.x - x - s), max(z - p.z, 0, p.z - z - s)); if (d > vis) return; if (s > 64 && d < s * 1.15) { const h = s / 2; rec(x, z, h); rec(x + h, z, h); rec(x, z + h, h); rec(x + h, z + h, h); } else want.push({ x, z, s, d, k: x + ',' + z + ',' + s }); };
    const cx = floor(p.x / R), cz = floor(p.z / R); for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) rec((cx + i) * R, (cz + j) * R, R); want.sort((a, b) => a.d - b.d); terr.want = want; terr.done = false;
  }
  if (terr.done) return true; let miss = 0;
  for (const w of terr.want) if (!terr.nodes.has(w.k)) { if (budget-- <= 0) { miss++; break; } const m = new THREE.Mesh(terrGeo(w.s, w.x, w.z), terrMat); m.position.set(w.x, 0, w.z); m.receiveShadow = true; m.castShadow = false; m.visible = false; terr.nodes.set(w.k, m); terr.group.add(m); }
  if (!miss) { const s = new Set(terr.want.map(w => w.k)); terr.nodes.forEach((m, k) => { if (s.has(k)) m.visible = true; else { m.geometry.dispose(); terr.group.remove(m); terr.nodes.delete(k); } }); terr.done = true; } return !miss;
}
/* --- route --- */
const roads = new Map();
function roadPiece(k) {
  const L = 80, st = 4, P = [], N = [], T = [], D = [], I = [], xs = [-4.7, -3.4, -1.6, 0, 1.6, 3.4, 4.7], z0 = -k * L, n = L / st;
  for (let i = 0; i <= n; i++) { const z = z0 - i * st, x = roadX(z), dx = roadDX(z), l = hypot(1, dx), h = roadH(z), sl = (roadH(z - 1) - roadH(z + 1)) / 2; for (const o of xs) { P.push(x + o / l, h + .025 - (abs(o) > 4 ? .03 : 0), z - o * dx / l - z0); N.push(0, 1, sl); T.push(o / 3.2, z / 3.2); D.push(o, -z); } }
  const w = xs.length; for (let i = 0; i < n; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j; I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('rd', new THREE.Float32BufferAttribute(D, 2)); g.setIndex(I);
  const m = new THREE.Mesh(g, roadMat); m.position.z = z0; m.receiveShadow = true; m.renderOrder = 1; return m;
}
/* poteaux électriques et câbles */
const POLE = 44, poleX = z => roadX(z) - 8.2 * sqrt(1 + roadDX(z) ** 2);
function poleGroup(k) {
  const b = new Builder(), L = 80, z0 = -k * L; const a = Math.ceil((z0 - L) / POLE), e = floor(z0 / POLE); let any = false;
  for (let i = a; i <= e; i++) {
    const z = i * POLE; if (z <= z0 - L || abs(z - CZ) < 100) continue; any = true; const x = poleX(z), y = H(x, z), r = rng(ihash(i, 9, SEED)), t = (r() - .5) * .05;
    b.cyl('wood', .11, .16, 7.6, x, y + 3.7, z - z0, { rz: t, seg: 8, t: 0x9a8a7a }); b.box('wood', 2, .12, .12, x, y + 6.9, z - z0, { t: 0x9a8a7a, rz: t }); for (const s of [-.85, 0, .85]) b.cyl('plain', .04, .05, .14, x + s, y + 7.03, z - z0, { seg: 6, t: 0x7f9a96 });
    const z2 = z - POLE, x2 = poleX(z2), y2 = H(x2, z2); if (r() > .06) for (const s of [-.85, 0, .85]) { const p = []; for (let q = 0; q <= 8; q++) { const f = q / 8; p.push([lerp(x, x2, f) + s, lerp(y, y2, f) + 7.1 - sin(f * PI) * .95, lerp(z, z2, f) - z0]); } b.tube('dark', p, .012, { n: 8, seg: 3 }); }
  }
  if (!any) return null; const g = b.build(); g.position.z = z0; return g;
}
function roadUpdate(p) { const L = 80, c = floor(-p.z / L), R = round(20 * Q().view); for (let i = c - R; i <= c + R; i++) if (!roads.has(i)) { const g = new THREE.Group(); g.add(roadPiece(i)); if (abs(i - c) < 9) { const q = poleGroup(i); if (q) g.add(q); g.p = 1; } scene.add(g); roads.set(i, g); return; } else if (!roads.get(i).p && abs(i - c) < 9) { const g = roads.get(i), q = poleGroup(i); g.p = 1; if (q) g.add(q); return; } for (const [i, g] of roads) if (abs(i - c) > R + 2) { freeGroup(g); roads.delete(i); return; } }

/* --- ciel, soleil, étoiles --- */
const skyU = { sun: { value: V(0, 1, 0) }, zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, gnd: { value: new THREE.Color() }, night: { value: 0 }, storm: U.storm, time: U.time, env: { value: 0 } };
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 d;uniform vec3 sun,zen,hor,sunC,gnd;uniform float night,storm,time,env;${GLN}
  float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*wn(p);p=p*2.03+17.;a*=.5;}return s;}
  void main(){vec3 v=normalize(d);float h=max(v.y,0.);float mu=max(dot(v,sun),0.);
  vec3 c=mix(hor,zen,pow(smoothstep(0.,.75,h),.52));c+=sunC*(pow(mu,6.)*.16*(1.-h)+pow(mu,48.)*.3+pow(mu,420.)*.9);
  if(v.y>.015){vec2 q=v.xz/(v.y+.12);float n=fbm(q*vec2(.7,1.5)+time*.004);float n2=fbm(q*vec2(2.6,5.)+n*2.);float cl=smoothstep(.5,.82,n*.72+n2*.34)*smoothstep(.015,.2,v.y);
    vec3 cc=mix(hor*1.12+sunC*.13,vec3(dot(zen,vec3(.33))),.12)+sunC*pow(mu,8.)*.5;c=mix(c,cc,cl*.72*(1.-night*.8));
    if(night>.02){vec3 sp=v*190.;vec3 id=floor(sp);float s=h31(id);float r=length(fract(sp)-.5);c+=vec3(.9,.95,1.1)*step(.9965,s)*smoothstep(.42,.0,r)*night*(1.-cl)*(.4+1.6*fract(s*7919.));float mw=fbm(v.xz*3.+v.y*2.);c+=vec3(.05,.055,.09)*smoothstep(.45,.85,mw)*exp(-pow(dot(v,normalize(vec3(.7,.25,-.6)))*3.,2.))*night*2.;}}
  if(env<.5){c+=sunC*smoothstep(.99985,.99994,mu)*22.*(1.-storm);vec3 mo=-sun;float m2=max(dot(v,mo),0.);c+=vec3(.75,.82,.95)*(smoothstep(.99982,.9999,m2)*2.2*(.75+.35*wn(v.xy*160.))+pow(m2,300.)*.08)*night;}
  if(v.y<0.)c=mix(c,gnd,smoothstep(0.,-.06,v.y));c=mix(c,hor*1.02,storm*.92*(1.-.35*h));
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }` });
const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 24), skyMat); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);
const envScene = new THREE.Scene(), envSky = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMat); envScene.add(envSky);
let pmrem, envRT, envT = -99;
const sunL = new THREE.DirectionalLight(0xffffff, 3); sunL.castShadow = true; scene.add(sunL, sunL.target);
function shadowSetup() { const s = sunL.shadow, e = Q().ext; s.mapSize.set(Q().sh, Q().sh); if (s.map) { s.map.dispose(); s.map = null; } s.camera.left = -e; s.camera.right = e; s.camera.top = e; s.camera.bottom = -e; s.camera.near = 1; s.camera.far = 420; s.camera.updateProjectionMatrix(); s.bias = -.00025; s.normalBias = .035; s.radius = 2.2; }
// élévation, zénith, horizon, soleil (couleur+intensité), environnement
const PAL = [[-.3, [.009, .015, .036], [.03, .04, .072], [.0, .0, .0], 0, 1], [-.1, [.03, .045, .11], [.16, .1, .12], [.5, .16, .06], 0, .9], [0, [.09, .14, .3], [.72, .32, .15], [1, .38, .13], .7, .95], [.12, [.13, .24, .5], [.95, .56, .29], [1, .58, .28], 2.8, 1], [.35, [.11, .27, .62], [.84, .68, .5], [1, .82, .6], 4, 1], [.8, [.09, .25, .63], [.7, .67, .6], [1, .93, .82], 4.4, 1]];
const day = { h: 8, dir: V(0, 1, 0), light: 1, night: 0 };
const _cA = new THREE.Color(), _r = V(), _up = V();
function skyUpdate(t, p, force) {
  const a = (day.h - 6) / 12 * PI; day.dir.set(cos(a) * .92, sin(a), .42).normalize(); const s = day.dir.y; let i = 0; while (i < PAL.length - 2 && s > PAL[i + 1][0]) i++; const A = PAL[i], B = PAL[i + 1], k = clamp((s - A[0]) / (B[0] - A[0])), mx = (c, j) => c.setRGB(lerp(A[j][0], B[j][0], k), lerp(A[j][1], B[j][1], k), lerp(A[j][2], B[j][2], k));
  mx(skyU.zen.value, 1); mx(skyU.hor.value, 2); mx(skyU.sunC.value, 3); const inten = lerp(A[4], B[4], k), st = U.storm.value; day.night = smooth(.04, -.16, s); day.light = clamp(inten / 4); if (U.night) U.night.value = day.night; skyU.night.value = day.night; skyU.sun.value.copy(day.dir);
  if (st > 0) { _cA.setRGB(.62, .38, .2).multiplyScalar(.12 + .7 * day.light); skyU.hor.value.lerp(_cA, st); }
  skyU.gnd.value.setRGB(.58, .36, .2).multiplyScalar(.09 + .55 * day.light * max(s, .25)).lerp(skyU.hor.value, .12);
  scene.fog.color.copy(skyU.hor.value).lerp(skyU.zen.value, .1); scene.fog.density = lerp(.00062 / Q().view, .021, st * st); U.fogSun.value.copy(day.dir); U.fogSunCol.value.copy(scene.fog.color).lerp(_cA.copy(skyU.sunC.value).multiplyScalar(1.15), .45 * (1 - st) * clamp(s * 6 + .4));
  const moon = inten < .02; _r.copy(day.dir); if (moon) _r.negate(); if (_r.y < .06) _r.y = .06; _r.normalize(); sunL.color.copy(moon ? _cA.setRGB(.55, .68, 1) : skyU.sunC.value); sunL.intensity = (moon ? .62 * clamp(-s * 6) : inten * 1.15) * (1 - st * .85);
  // ombre calée sur les texels
  const e = Q().ext, tx = 2 * e / Q().sh; const f = _up.set(-sin(camera.rotation.y), 0, -cos(camera.rotation.y)).multiplyScalar(e * .45); const T = sunL.target.position; T.set(p.x + f.x, p.y, p.z + f.z); const lx = V(0, 1, 0).cross(_r).normalize(), ly = _r.clone().cross(lx); const u = round(T.dot(lx) / tx) * tx, v = round(T.dot(ly) / tx) * tx, w = T.dot(_r); T.copy(lx.multiplyScalar(u)).add(ly.multiplyScalar(v)).addScaledVector(_r, w); sunL.position.copy(T).addScaledVector(_r, 200); T && sunL.target.updateMatrixWorld();
  sky.position.copy(p); U.time.value = t;
  if (force || t - envT > 14 || abs(st - (day.es || 0)) > .3) { envT = t; day.es = st; pmrem ||= new THREE.PMREMGenerator(renderer); skyU.env.value = 1; const old = envRT; envRT = pmrem.fromScene(envScene, .03, 1, 100); skyU.env.value = 0; scene.environment = envRT.texture; if (old) old.dispose(); }
  scene.environmentIntensity = 1.4 * lerp(A[5], B[5], k) * lerp(1, 1.6, day.night);
}

/* --- rochers, cactus, broussailles : instances générées par cellule --- */
const CELL = 40, SC = {};
function cardTex(kind) {
  return canvasTex(256, 256, (g, w) => {
    g.lineCap = 'round'; const r = rng(kind === 'bush' ? 5 : 9), st = (x, y, a, l, wd, d) => { if (d < 0 || l < 3) return; const x2 = x + cos(a) * l, y2 = y - sin(a) * l; g.strokeStyle = kind === 'bush' ? `rgb(${118 + r() * 62},${92 + r() * 48},${52 + r() * 30})` : `rgb(${176 + r() * 56},${142 + r() * 44},${82 + r() * 34})`; g.lineWidth = wd; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + x2) / 2 + (r() - .5) * 12, (y + y2) / 2, x2, y2); g.stroke(); if (kind === 'bush') for (let i = 0; i < 3; i++) st(x2, y2, a + (r() - .5) * 1.5, l * (.55 + r() * .3), wd * .68, d - 1); };
    if (kind === 'bush') for (let i = 0; i < 17; i++) st(w / 2 + (r() - .5) * 40, w, .25 + r() * 2.65, 36 + r() * 32, 3.6, 4); else for (let i = 0; i < 95; i++) st(w / 2 + (r() - .5) * 110, w, .6 + r() * 1.95, 80 + r() * 160, 2.6, 0);
  });
}
function cards(w, h, n = 3) { const P = [], N = [], T = [], I = []; for (let i = 0; i < n; i++) { const a = i / n * PI, c = cos(a) * w / 2, s = sin(a) * w / 2, k = P.length / 3; P.push(-c, -.05, -s, c, -.05, s, c, h, s, -c, h, -s); T.push(0, 0, 1, 0, 1, 1, 0, 1); for (let q = 0; q < 4; q++) N.push(0, 1, 0); I.push(k, k + 1, k + 2, k, k + 2, k + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); return g; }
function rockGeo(s, dt = 5) {
  const g = new THREE.IcosahedronGeometry(1, dt), P = g.attributes.position, m = new Map(), I = [], Q2 = []; const cut = []; const r = rng(s); for (let i = 0; i < 9; i++) { const v = V(r() - .5, r() - .35, r() - .5).normalize(); cut.push([v, .62 + r() * .22]); }
  for (let i = 0; i < P.count; i++) { _v.fromBufferAttribute(P, i); const k = _v.toArray().map(q => q.toFixed(3)).join(); if (!m.has(k)) { m.set(k, Q2.length / 3); for (const [n, d] of cut) { const q = _v.dot(n) - d; if (q > 0) _v.addScaledVector(n, -q * .93); } const a = 1 + noise3(_v.x * 2 + s, _v.y * 2, _v.z * 2) * .13 + noise3(_v.x * 6, _v.y * 6 + s, _v.z * 6) * .04; Q2.push(_v.x * a, _v.y * a * .78, _v.z * a); } I.push(m.get(k)); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(Q2, 3)); o.setIndex(I); o.computeVertexNormals(); return o;
}
function cactusGeo(n = 18, k = 39) {
  const b = new Builder(), limb = (pts, r) => { const c = new THREE.CatmullRomCurve3(pts.map(p => V(...p))), P = [], I = [], F = c.computeFrenetFrames(n), T = []; for (let i = 0; i <= n; i++) { const t = i / n, p = c.getPoint(t), tp = min(1, sqrt(max(0, 1 - ((t - .9) / .1) ** 2 * (t > .9 ? 1 : 0))) + .02); for (let j = 0; j <= k; j++) { const a = j / k * TAU, rr = r * tp * (1 + .11 * cos(a * 13)) * (.9 + .1 * sin(t * 9)); P.push(p.x + (F.normals[i].x * cos(a) + F.binormals[i].x * sin(a)) * rr, p.y + (F.normals[i].y * cos(a) + F.binormals[i].y * sin(a)) * rr, p.z + (F.normals[i].z * cos(a) + F.binormals[i].z * sin(a)) * rr); T.push(j / k, t); } } for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const q = i * (k + 1) + j; I.push(q, q + 1, q + k + 1, q + 1, q + k + 2, q + k + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals(); b.geo('x', g); };
  limb([[0, -.4, 0], [.02, 1.2, 0], [0, 2.7, .03], [.02, 4.3, 0]], .21); limb([[.1, 1.6, 0], [.55, 1.66, .03], [.74, 1.98, .02], [.76, 3.1, 0]], .135); limb([[-.1, 2.05, 0], [-.5, 2.08, 0], [-.66, 2.4, .04], [-.65, 3.3, .02]], .125); limb([[0, 1.25, .08], [.05, 1.3, .48], [.03, 1.6, .62], [0, 2.2, .62]], .115);
  return b.build({ x: skinTmp }).children[0].geometry;
}
const skinTmp = new THREE.MeshBasicMaterial();
function deadTreeGeo() { const b = new Builder(), r = rng(21), br = (p, d, l, w, k) => { const q = p.clone().addScaledVector(d, l); b.rod('x', p.toArray(), q.toArray(), w, { r1: w * .68, seg: 6 }); if (!k) return; const n = k > 2 ? 3 : 2; for (let i = 0; i < n; i++) br(q, d.clone().add(V((r() - .5) * 1.5, r() * .5 - .05, (r() - .5) * 1.5)).normalize(), l * (.62 + r() * .22), w * .66, k - 1); }; br(V(0, -.2, 0), V(.12, 1, .05).normalize(), 1.35, .15, 4); return b.build({ x: skinTmp }).children[0].geometry; }
function makeScatter() {
  const inst = (k, g, m, n, sh = true) => { const o = new THREE.InstancedMesh(g, m, n); o.castShadow = sh; o.receiveShadow = true; o.frustumCulled = false; o.count = 0; scene.add(o); SC[k] = o; }; // « F » = version lointaine, allégée et sans ombre
  const rm = patch(new THREE.MeshStandardMaterial({ map: TX.rock.map, roughness: .92 }), 'rocks', { uni: { rN: { value: TX.rock.normalMap } }, pars: 'uniform sampler2D rN;', frag: `vec3 bl=pow(abs(nW),vec3(4.));bl/=bl.x+bl.y+bl.z;vec3 q=vW*.45;diffuseColor.rgb=(texture2D(map,q.zy).rgb*bl.x+texture2D(map,q.xz).rgb*bl.y+texture2D(map,q.xy).rgb*bl.z)*mix(.8,1.25,wn(vW.xz*.7+vW.y));vec3 t=(texture2D(rN,q.zy).xyz*bl.x+texture2D(rN,q.xz).xyz*bl.y+texture2D(rN,q.xy).xyz*bl.z)*2.-1.;normal=normalize((viewMatrix*vec4(normalize(nW+vec3(t.x,t.y,-t.x)*.6),0.)).xyz);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.6,.36,.185),smoothstep(.7,1.,nW.y)*.5*wn(vW.xz*3.));` });
  for (let i = 0; i < 3; i++) { const g = rockGeo(i * 13 + 3); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); inst('rock' + i, g, rm, 90); const f = rockGeo(i * 13 + 3, 2); f.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(f.attributes.position.count * 2), 2)); inst('rock' + i + 'F', f, rm, 260, false); }
  const cm = patch(new THREE.MeshStandardMaterial({ color: 0x5f7a45, roughness: .85 }), 'cactus', { frag: 'float a=wn3(vO*6.);diffuseColor.rgb*=mix(.7,1.25,a);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.3,.16),smoothstep(1.1,.0,vO.y)*.7*wn3(vO*4.));diffuseColor.rgb+=step(.86,wn3(vO*46.))*.13;' }); inst('cactus', cactusGeo(), cm, 24); inst('cactusF', cactusGeo(8, 10), cm, 90, false);
  inst('tree', deadTreeGeo(), new THREE.MeshStandardMaterial({ map: TX.wood.map, color: 0xb0a08c, roughness: .95 }), 60);
  const card = (k, w, h, n, c) => { const t = cardTex(k); const m = new THREE.MeshStandardMaterial({ map: t, alphaTest: .35, side: THREE.DoubleSide, roughness: 1, color: c }); m.shadowSide = THREE.DoubleSide; patch(m, 'card', { vert: '', frag: 'normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);diffuseColor.rgb*=mix(.55,1.1,smoothstep(0.,.5,vO.y));' }); inst(k, cards(w, h), m, n); };
  card('bush', 1.5, .95, 700, 0xffffff); card('grass', .85, .6, 1500, 0xffffff);
}
function scatterCell(cx, cz) {
  const k = cx + ',' + cz; let L = cellCache.get(k); if (L) return L; L = []; cellCache.set(k, L); if (cellCache.size > 900) { let n = 0; for (const q of cellCache.keys()) { if (n++ > 200) break; if (q !== k) cellCache.delete(q); } }
  const r = rng(ihash(cx, cz, SEED + 3)), den = perlin(cx * .23, cz * .23) * .5 + .5, put = (t, n, s0, s1, mind, pad, col) => { for (let i = 0; i < n; i++) { const x = (cx + r()) * CELL, z = (cz + r()) * CELL, s = lerp(s0, s1, r() ** 2), a = r() * TAU, u = r(); if (abs(x - roadX(z)) < mind) continue; let bad = false; for (const p of padsNear(z)) if (hypot(x - p.x, z - p.z) < p.r + pad) bad = true; if (bad) continue; const o = { t: t === 'rock' ? 'rock' + floor(u * 3) : t, x, z, y: H(x, z), s, a, u }; if (col) o.c = { t: 0, x, z, r: col * s, y0: o.y - 1, y1: o.y + (t === 'rock' ? s * .7 : 4) }; L.push(o); } };
  put('rock', r() < .5 ? 1 : 0, 1.1, 3.4, 13, 2, .85); put('rock', 1 + floor(r() * 5 * den), .16, .6, 6, -8, 0); put('cactus', r() < .45 * den + .1 ? 1 + floor(r() * 2) : 0, .6, 1.15, 10, 2, .3); put('tree', r() < .12 ? 1 : 0, .8, 1.3, 11, 3, .25);
  put('bush', floor(1 + r() * 9 * den), .55, 1.5, 5.6, -9, 0); put('grass', floor((6 + r() * 26 * den) * Q().grass), .5, 1.35, 5, -10, 0); return L;
}
let scLast = '';
function scatterUpdate(p, force) {
  const cx = floor(p.x / CELL), cz = floor(p.z / CELL), k = cx + ',' + cz; if (k === scLast && !force) return; scLast = k; const R = round(6 * Q().view), cnt = {}; for (const t in SC) cnt[t] = 0; const q = _q, up = V(0, 1, 0), n = V();
  for (let d = 0; d <= R; d++) for (let i = -d; i <= d; i++) for (let j = -d; j <= d; j++) { if (max(abs(i), abs(j)) !== d) continue; for (const o of scatterCell(cx + i, cz + j)) { if (o.t === 'grass' && d > 2 || o.t === 'bush' && d > 4) continue; const ky = d > 1 && SC[o.t + 'F'] ? o.t + 'F' : o.t, m = SC[ky]; if (cnt[ky] >= m.instanceMatrix.count) continue; const rk = o.t[0] === 'r'; if (rk) { q.setFromEuler(_e.set(o.u * .5, o.a, o.u * .4)); } else q.setFromAxisAngle(up, o.a); const y = o.y + (rk ? o.s * .12 : 0); _m.compose(_v.set(o.x, y, o.z), q, _s.set(o.s, o.s, o.s)); m.setMatrixAt(cnt[ky]++, _m); } }
  _s.set(1, 1, 1); for (const t in SC) { SC[t].count = cnt[t]; SC[t].instanceMatrix.needsUpdate = true; }
}
