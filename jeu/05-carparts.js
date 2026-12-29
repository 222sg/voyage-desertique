/* ============ 5. Pick-up : squelette et 15 pièces détachées ============ */
const ZF = -1.45, ZR = 1.5, WR = .39, AR = .475;
const paintCache = {};
function paintMat(col, rust = .3) {
  const k = col + '_' + rust; if (paintCache[k]) return paintCache[k];
  const m = new THREE.MeshStandardMaterial({ color: col, roughness: .4, metalness: .1, side: THREE.DoubleSide, vertexColors: true });
  return paintCache[k] = patch(m, 'paint', { uni: { rs: { value: rust } }, pars: 'uniform float rs;', frag: `
    float a=wn3(vO*3.1)*.5+wn3(vO*8.)*.3+wn3(vO*24.)*.2,b=wn3(vO*40.);
    float low=smoothstep(.95,.45,vO.y)*.09;float r=smoothstep(.71-rs*.42-low,.75-rs*.42-low,a);float pr=smoothstep(.66-rs*.42-low,.69-rs*.42-low,a);
    float fade=smoothstep(.3,.95,nW.y)*.5+wn3(vO*1.6)*.18;fade*=smoothstep(.02,.28,rs);
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(dot(diffuseColor.rgb,vec3(.33))),vec3(.75,.68,.56),.45),fade*.5);
    diffuseColor.rgb*=.9+.18*b;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.25,.19),pr*.8);
    vec3 rc=mix(vec3(.2,.075,.03),vec3(.42,.17,.06),wn3(vO*14.));diffuseColor.rgb=mix(diffuseColor.rgb,rc*(.7+.6*b),r);
    roughnessFactor=mix(mix(.26,.55,fade)+b*.08,.96,max(r,pr*.8));metalnessFactor*=1.-r;
    float du=smoothstep(.55,1.,nW.y)*smoothstep(.3,.8,wn3(vO*5.+3.)*.7+wn3(vO*19.)*.4)*.55+smoothstep(.9,.42,vO.y)*.35*wn3(vO*7.);du*=mix(.3,1.,smoothstep(.02,.25,rs));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.52,.33,.18),du);roughnessFactor=mix(roughnessFactor,.97,du);` });
}
const sideX = y => y > 1.12 ? lerp(.885, .70, clamp((y - 1.12) / .6)) : y > 1.07 ? lerp(.925, .885, (y - 1.07) / .05) : y > .97 ? lerp(.95, .925, (y - .97) / .1) : y > .9 ? lerp(.932, .95, (y - .9) / .07) : lerp(.9, .932, smooth(.44, .9, y));
const topY = z => 1.105 - .05 * smooth(-1.5, -2.26, z);
const archY = (z, zc) => { const d = z - zc; return abs(d) < AR ? .39 + sqrt(AR * AR - d * d) : .5; };
const zs = (a, b, n, ...ex) => [...Array(n + 1).keys()].map(i => lerp(a, b, i / n)).concat(ex).filter(z => z >= min(a, b) && z <= max(a, b)).sort((p, q) => p - q);

function panel(b, z0, z1, zc, top, inner) { // aile / côté de benne, avec passage de roue découpé
  for (const s of [1, -1]) {
    const Z = zs(z0, z1, 40, zc - AR - .001, zc - AR + .001, zc + AR - .001, zc + AR + .001), S = Z.map(z => { const t = top(z), lo = max(.5, archY(z, zc)), P = [[inner, t], [inner + .1, t + .006], [.875, t], [.905, t - .012], [.925, t - .04], [.94, t - .08], [.95, .97], [.946, .94], [.934, .9]]; for (let i = 1; i <= 8; i++) { const y = lerp(.9, lo, i / 8); P.push([sideX(y), y]); } P.push([sideX(lo) - .05, lo - .004]); return P.map(p => [p[0] * s, max(p[1], lo - .004), z]); }); b.loft('paint', S);
    const L = []; for (let i = 0; i <= 24; i++) { const a = PI * i / 24, y = .39 + sin(a) * AR; L.push([(sideX(max(.5, y)) + .004) * s, y, zc - cos(a) * AR]); } b.tube('paint', L, .015, { n: 48, seg: 6 });
    const T = []; for (let i = 0; i <= 14; i++) { const a = PI * i / 14, y = .39 + sin(a) * (AR + .01), z = zc - cos(a) * (AR + .01); T.push([[.93 * s, y, z], [.5 * s, y, z]]); } b.loft('dark', T);
  }
}
function buildSkeleton(extra) {
  const b = new Builder(), st = 0x6d645c, r1 = 0x7a4a30;
  for (const s of [1, -1]) {
    b.box('steel', .07, .14, 4.55, s * .42, .52, .1, { t: r1 }); b.tube('steel', [[s * .42, .56, -2.0], [s * .42, .42, ZF], [s * .42, .56, -.9]], .022, { t: st }); b.tube('steel', [[s * .42, .57, .8], [s * .42, .4, ZR], [s * .42, .57, 2.2]], .026, { t: st });
    for (const z of [ZF, ZR]) { b.cyl('steel', .035, .035, .34, s * .5, .58, z + .12, { rx: .2, t: 0x8a3020 }); b.cyl('steel', .15, .15, .05, s * .70, .39, z, { rz: PI / 2, seg: 24, t: 0x7b6a5e }); b.cyl('chrome', .045, .045, .08, s * .75, .39, z, { rz: PI / 2 }); for (let i = 0; i < 5; i++) b.cyl('chrome', .011, .011, .07, s * .745, .39 + cos(i / 5 * TAU) * .075, z + sin(i / 5 * TAU) * .075, { rz: PI / 2, seg: 6 }); }
    b.box('paint', .1, .1, 1.36, s * .86, .485, -.04); // bas de caisse
  }
  for (const z of [-2.1, -1.0, .1, 1.0, 2.25]) b.box('steel', .86, .1, .08, 0, .51, z, { t: r1 });
  b.cyl('steel', .045, .045, 1.4, 0, .39, ZR, { rz: PI / 2, t: st }); b.geo('steel', new THREE.SphereGeometry(.15, 18, 12), mtx(0, .39, ZR, { sz: 1.15 }), st); b.box('steel', 1.36, .07, .09, 0, .37, ZF, { t: st }); b.rod('steel', [0, .5, -.75], [0, .42, 1.4], .035, { t: st });
  b.tube('steel', [[.25, .5, -1.2], [.3, .42, -.4], [.32, .42, .8], [.55, .5, 1.3], [.6, .46, 2.3], [.62, .44, 2.58]], .028, { t: 0x8a7a6c }); b.rbox('steel', .22, .13, .6, .32, .4, .5, .05, { t: 0x8a7a6c });
  b.rbox('dark', .3, .24, .7, -.62, .5, .98, .05);
  panel(b, -2.27, -.7, ZF, topY, .69); panel(b, .7, 2.46, ZR, () => 1.14, .8);
  // cadre de radiateur, tablier, plancher
  b.box('paint', 1.42, .06, .05, 0, 1.03, -2.16); b.box('paint', 1.42, .08, .06, 0, .6, -2.18); for (const s of [1, -1]) b.box('paint', .05, .45, .05, s * .68, .82, -2.16);
  b.box('paint', 1.62, .66, .035, 0, .8, -.7); b.box('dark', 1.5, .03, 1.34, 0, .5, -.03); b.box('dark', .26, .12, 1.0, 0, .55, -.2);
  b.loft('paint', [-.74, -.7, -.66].map((z, i) => [-.88, -.6, 0, .6, .88].map(x => [x, 1.105 + i * .012 + .012 * (1 - x * x), z])));
  for (const s of [1, -1]) {
    b.loft('paint', [-.71, -.64, -.625].map((z, k) => zs(.5, 1.11, 12).map(y => [s * (sideX(y) - (k === 2 ? .05 : 0)), y, z])));
    b.loft('paint', [.425, .44, .55, .63, .645].map((z, k) => zs(.5, 1.74, 26, 1.12).map(y => [s * (sideX(y) - (k === 0 || k === 4 ? .035 : 0)), y, z])));
    b.tube('paint', [[s * .85, 1.12, -.68], [s * .775, 1.44, -.42], [s * .705, 1.725, -.2]], .034, { n: 14 });
  }
  const roof = []; for (let i = 0; i <= 12; i++) { const z = lerp(-.25, .66, i / 12), dr = .05 * (1 - sqrt(clamp(min(i, 12 - i) / 2))); roof.push([-.7, -.705, -.68, -.6, -.4, -.2, 0, .2, .4, .6, .68, .705, .7].map((x, j) => [x, [1.69, 1.735, 1.77, 1.792, 1.808, 1.815, 1.817, 1.815, 1.808, 1.792, 1.77, 1.735, 1.69][j] - dr, z])); } b.loft('paint', roof); b.loft('leather', roof.map(r => r.slice(2, 11).map(p => [p[0], p[1] - .045, p[2]])), { t: 0x8d7f6a });
  b.box('paint', 1.72, .64, .03, 0, .81, .64); b.box('paint', 1.42, .07, .04, 0, 1.7, .64); for (const s of [1, -1]) b.box('paint', .13, .6, .035, s * .7, 1.42, .64, { rz: s * .3 }); b.box('glass', 1.34, .54, .008, 0, 1.4, .645); b.tube('rubber', [[-.66, 1.14, .65], [.66, 1.14, .65], [.59, 1.66, .65], [-.59, 1.66, .65]], .014, { closed: true, ten: .01, n: 60 });
  // tableau de bord
  b.rbox('leather', 1.56, .2, .26, 0, 1.03, -.53, .06, { t: 0x3a2f28 }); b.rbox('dark', .44, .17, .1, -.38, 1.1, -.44, .05); b.box('steel', .4, .06, .02, .3, 1.02, -.395, { t: 0x8a8378 }); for (const x of [.16, .3, .44]) b.cyl('chrome', .014, .014, .03, x, 1.02, -.38, { rx: PI / 2 });
  b.rod('steel', [-.38, 1.02, -.5], [-.38, 1.06, -.2], .026, { t: 0x2a2623 }); b.rod('chrome', [.02, .56, -.25], [.05, .9, -.12], .01); b.geo('dark', new THREE.SphereGeometry(.03, 12, 10), mtx(.05, .92, -.115)); for (const x of [-.56, -.4, -.24]) b.box('dark', .07, .1, .02, x, .62, -.6, { rx: -.5 });
  // benne
  b.box('steel', 1.62, .03, 1.76, 0, .71, 1.58, { t: 0x8b7663 }); for (let i = 0; i < 9; i++) b.box('steel', .05, .018, 1.74, -.64 + i * .16, .733, 1.58, { t: 0x7a6552 }); for (const s of [1, -1]) { b.box('paint', .03, .44, 1.76, s * .8, .92, 1.58); b.rbox('paint', .24, .24, .86, s * .69, .82, ZR, .05); }
  b.box('paint', 1.64, .44, .04, 0, .92, .72); b.rbox('paint', 1.62, .48, .06, 0, .9, 2.44, .015); b.rbox('paint', 1.2, .26, .02, 0, .9, 2.475, .01); b.box('dark', .2, .045, .03, 0, 1.08, 2.475);
  for (const s of [1, -1]) { b.rbox('red', .1, .24, .03, s * .868, .9, 2.462, .012); b.box('plain', .1, .06, .034, s * .868, .74, 2.461, { t: 0xd8d2c0 }); b.rod('steel', [s * .55, .52, 2.4], [s * .55, .52, 2.58], .025); } b.rbox('steel', 1.72, .13, .08, 0, .53, 2.6, .02, { t: 0xa8a196 });
  extra && extra(b); return b;
}
const engineB = b => {
  const g = 0x8a8f8c, al = 0xb9b4aa; b.rbox('steel', .34, .3, .62, 0, -.06, 0, .03, { t: g }); b.rbox('dark', .28, .14, .54, 0, -.26, .02, .05); b.cyl('steel', .2, .16, .2, 0, -.08, .4, { rx: PI / 2, t: al, seg: 24 }); b.cyl('steel', .12, .1, .22, 0, -.1, .58, { rx: PI / 2, t: al });
  for (const s of [1, -1]) {
    b.stack = mtx(s * .16, .1, 0, { rz: -s * .72 }); b.rbox('steel', .2, .2, .6, 0, 0, 0, .02, { t: g }); b.rbox('plain', .17, .085, .57, 0, .135, 0, .035, { t: 0xb5381f, seg: 3 }); for (const z of [-.2, 0, .2]) b.cyl('chrome', .012, .012, .03, 0, .19, z, { seg: 8 }); b.cyl('chrome', .03, .03, .03, .0, .185, s * .12, { seg: 14 });
    for (let i = 0; i < 4; i++) { b.rod('plain', [s * .1, .03, -.21 + i * .14], [s * .15, .07, -.21 + i * .14], .011, { t: 0xe8e2d4 }); } b.stack = new THREE.Matrix4();
    for (let i = 0; i < 4; i++) { const z = -.22 + i * .145; b.tube('steel', [[s * .27, .06, z], [s * .36, .0, z + .02], [s * .36, -.13, z + .06], [s * .33, -.2, .24]], .021, { t: 0x9a6a48, n: 14 }); b.tube('dark', [[s * .28, .16, z], [s * .22, .27, z * .7], [s * .06, .24, .24]], .007, { n: 12, seg: 5 }); }
    b.tube('steel', [[s * .33, -.2, .22], [s * .3, -.24, .4], [s * .26, -.26, .6]], .032, { t: 0x8a5a3c });
  }
  b.rbox('steel', .22, .09, .5, 0, .17, 0, .02, { t: al }); b.rbox('steel', .13, .07, .15, 0, .23, -.02, .015, { t: 0xc8b070 }); b.lathe('chrome', [[0, .055], [.03, .055], [.17, .048], [.185, .035], [.185, .026]], 0, .265, -.02); b.lathe('plain', [[.17, -.03], [.172, .028]], 0, .265, -.02, { t: 0xd8cdb0 }); b.lathe('chrome', [[.0, -.034], [.185, -.034], [.187, -.022]], 0, .265, -.02); b.cyl('dark', .045, .045, .12, 0, .2, .26, { seg: 14 });
  for (const [x, y, r] of [[0, -.14, .085], [0, .06, .065], [.22, .05, .045], [-.21, .0, .05]]) { b.cyl('steel', r, r, .035, x, y, -.35, { rx: PI / 2, seg: 24, t: 0x4a4744 }); b.cyl('chrome', r * .4, r * .4, .05, x, y, -.352, { rx: PI / 2 }); }
  b.tube('rubber', [[.09, -.16, -.352], [.265, .05, -.352], [.05, .13, -.352], [-.09, -.12, -.352], [0, -.225, -.352]], .011, { closed: true, n: 40, seg: 5 }); b.rbox('steel', .13, .13, .16, .23, .05, -.24, .05, { t: al });
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.box('plain', .075, .2, .008, cos(a) * .13, .06 + sin(a) * .13, -.4, { rz: a - PI / 2, ry: .5, t: 0xd8cfbb }); } b.cyl('chrome', .04, .04, .05, 0, .06, -.4, { rx: PI / 2 });
};
const wheelB = b => {
  const w = .13; b.lathe('rubber', [[.215, -w * .8], [.25, -w * .98], [.33, -w * 1.02], [.365, -w * .92], [.378, -w * .75], [.38, 0], [.378, w * .75], [.365, w * .92], [.33, w * 1.02], [.25, w * .98], [.215, w * .8]], 0, 0, 0, { rz: PI / 2, seg: 48 });
  for (let i = 0; i < 30; i++) { const a = i / 30 * TAU; for (const [x, da, sk] of [[-.085, 0, .35], [-.028, .1, -.25], [.028, 0, .25], [.085, .1, -.35]]) { const q = a + da; b.stack = new THREE.Matrix4().makeRotationX(q); b.box('rubber', .05, .022, .05, x, .384, 0, { ry: sk }); if (abs(x) > .05) b.box('rubber', .012, .05, .03, sign(x) * .132, .345, 0, { rx: 0 }); } } b.stack = new THREE.Matrix4();
  for (const s of [1, -1]) b.lathe('paint', [[.232, s * .122], [.226, s * .128], [.212, s * .118], [.2, s * .07], [.19, s * .02], [.17, 0], [.1, s * .035], [.075, s * .05], [0, s * .05]], 0, 0, 0, { rz: -PI / 2, seg: 36 });
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; b.cyl('dark', .021, .021, .012, .012, cos(a) * .155, sin(a) * .155, { rz: PI / 2, seg: 12 }); } for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; b.cyl('chrome', .012, .012, .03, .055, cos(a) * .065, sin(a) * .065, { rz: PI / 2, seg: 6 }); } b.lathe('chrome', [[.045, .04], [.043, .075], [.025, .09], [0, .092]], 0, 0, 0, { rz: -PI / 2, seg: 20 });
};
const doorB = s => b => { // origine : charnière (s*.9, .82, -.61)
  const Y = y => y - .82, Zz = z => z + .61, X = x => s * (x - .9), o = zs(-.615, .418, 14);
  b.loft('paint', o.map((z, i) => { const e = i === 0 || i === o.length - 1; return zs(.545, 1.12, 22).map(y => [X(sideX(y) + .003 - (e ? .03 : 0)), Y(y), Zz(z)]); }));
  b.loft('leather', [-.6, -.2, .2, .4].map(z => zs(.56, 1.1, 6).map(y => [X(sideX(y) - .065), Y(y), Zz(z)])), { t: 0x8a5a3c }); b.box('dark', .06, .012, 1.0, X(.88), Y(1.118), Zz(-.1)); b.box('dark', .06, .02, 1.0, X(.87), Y(.55), Zz(-.1)); b.box('paint', .06, .56, .012, X(.89), Y(.83), Zz(.412)); b.box('paint', .06, .56, .012, X(.89), Y(.83), Zz(-.605));
  const P = [[1.12, -.585], [1.685, -.155], [1.685, .395], [1.12, .405]], T = P.map(([y, z]) => [X(sideX(y) - .012), Y(y), Zz(z)]); for (let i = 0; i < 3; i++) b.rod('paint', T[i], T[i + 1], .02, { seg: 10 }); for (const t of [T[1], T[2]]) b.geo('paint', new THREE.SphereGeometry(.02, 10, 8), mtx(...t)); b.rod('rubber', [T[0][0], T[0][1] + .005, T[0][2]], [T[3][0], T[3][1] + .005, T[3][2]], .012);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(T.flat(), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); b.geo('glass', g);
  b.rbox('chrome', .03, .03, .13, X(.965), Y(1.0), Zz(.3), .012); b.rbox('chrome', .02, .05, .16, X(.95), Y(1.0), Zz(.3), .01); b.rod('chrome', [X(.83), Y(.93), Zz(.05)], [X(.8), Y(.9), Zz(.13)], .009); b.rbox('leather', .05, .05, .3, X(.82), Y(.84), Zz(.0), .02, { t: 0x5a3a28 });
  b.rod('chrome', [X(.9), Y(1.13), Zz(-.5)], [X(1.06), Y(1.2), Zz(-.52)], .009); b.rbox('chrome', .16, .2, .04, X(1.1), Y(1.24), Zz(-.53), .018); b.box('chrome', .13, .165, .004, X(1.1), Y(1.24), Zz(-.508));
};
const hoodB = b => { // origine : charnière (0,1.11,-.76)
  const S = zs(-2.262, -.765, 18).map((z, i, a) => { const e = i === 0 ? .05 : 0; return [-.683, -.68, -.6, -.45, -.33, -.28, -.15, 0, .15, .28, .33, .45, .6, .68, .683].map((x, j) => { const ax = abs(x), bg = .022 * smooth(.33, .27, ax) * smooth(-2.25, -2.0, z); return [x, topY(z) - 1.11 + .035 * (1 - (ax / .68) ** 2) + bg - (j === 0 || j === 14 ? .03 : 0) - e, z + .76]; }); }); S.push(S[18].map(p => [p[0], p[1] - .075, p[2] + .004])); b.loft('paint', S); b.loft('dark', S.filter((_, i) => i && i < 18).map(r => r.slice(1, 14).map(p => [p[0] * .96, p[1] - .025, p[2]])));
  b.tube('chrome', [[0, topY(-2.2) - 1.075, -1.45], [0, -.0, -1.3], [0, .035, -1.12]], .008); for (const s of [1, -1]) for (let i = 0; i < 4; i++) b.rbox('dark', .16, .006, .02, s * .45, .031, -.12 - i * .04, .003);
};
/* need = à installer par le joueur ; fix = déjà montée d'origine, se répare avec un kit */
const PARTS = {
  moteur: { n: 'Moteur V8', b: engineB, heavy: 1, need: 1,  rest: { y: .32 } },
  batterie: { n: 'Batterie', fix: 1, b: b => { b.rbox('plain', .27, .17, .18, 0, -.01, 0, .012, { t: 0x24211f }); b.rbox('plain', .275, .03, .185, 0, .085, 0, .01, { t: 0xa8321f }); for (const s of [1, -1]) { b.cyl('chrome', .013, .015, .03, s * .1, .112, .05, { seg: 12 }); b.rbox('steel', .04, .02, .04, s * .1, .115, .05, .006); } for (let i = 0; i < 6; i++) b.cyl('plain', .013, .013, .012, -.1 + i * .04, .102, -.04, { t: 0xe0c040, seg: 10 }); b.box('plain', .18, .08, .002, 0, 0, .091, { t: 0xd9c48c }); b.tube('dark', [[-.1, .12, .05], [-.06, .16, -.06], [.05, .13, -.09]], .007); b.tube('rubber', [[-.12, .09, 0], [0, .16, 0], [.12, .09, 0]], .009, { t: 0xffffff }); } },
  radiateur: { n: 'Radiateur', need: 1, b: b => { b.rbox('steel', .62, .06, .09, 0, .22, 0, .02, { t: 0xb58a50 }); b.rbox('steel', .62, .06, .09, 0, -.22, 0, .02, { t: 0xb58a50 }); for (const s of [1, -1]) b.box('steel', .03, .46, .08, s * .3, 0, 0, { t: 0x77706a }); b.box('dark', .56, .39, .03, 0, 0, 0); for (let i = 0; i < 22; i++) b.box('steel', .57, .003, .05, 0, -.185 + i * .0176, 0, { t: 0xa8a298 }); for (let i = 0; i < 15; i++) b.box('steel', .006, .39, .054, -.27 + i * .0386, 0, 0, { t: 0x8a7a5a }); b.cyl('chrome', .03, .03, .03, .15, .265, 0); b.tube('rubber', [[-.18, .22, .05], [-.18, .24, .13], [-.12, .26, .2]], .024); b.tube('rubber', [[.18, -.2, .05], [.18, -.2, .15], [.12, -.16, .22]], .024); } },
  siege: { n: 'Banquette', fix: 1, heavy: 1, b: b => { const c = 0x9a5a34, d = 0x7a4426; b.rbox('steel', 1.36, .06, .44, 0, -.2, 0, .02, { t: 0x3a3532 }); for (const x of [-.46, 0, .46]) { b.rbox('leather', .455, .16, .5, x, -.09, -.02, .055, { t: c, seg: 4 }); b.rbox('leather', .455, .52, .14, x, .2, .22, .055, { t: c, seg: 4, rx: .16 }); for (const q of [-.12, 0, .12]) { b.rbox('leather', .09, .022, .4, x + q, -.008, -.03, .01, { t: d }); b.rbox('leather', .09, .42, .022, x + q, .2, .147, .01, { t: d, rx: .16 }); } } } },
  volant: { n: 'Volant', fix: 1, b: b => { b.geo('leather', new THREE.TorusGeometry(.19, .015, 12, 48), null, 0x2e2621); for (const a of [-PI / 2, .15, PI - .15]) b.rod('chrome', [0, 0, -.02], [cos(a) * .185, sin(a) * .185, 0], .011); b.lathe('dark', [[.055, 0], [.052, .022], [.03, .032], [0, .034]], 0, 0, -.025, { rx: PI / 2 }); b.lathe('chrome', [[.02, .032], [.018, .038], [0, .039]], 0, 0, -.025, { rx: PI / 2 }); b.cyl('steel', .02, .02, .08, 0, 0, -.06, { rx: PI / 2, t: 0x444 }); } },
  roue: { n: 'Roue', need: 1, b: wheelB, col: 0xd8ccae, rust: .25 },
  porteG: { n: 'Porte gauche', b: doorB(-1), heavy: 1, need: 1 }, porteD: { n: 'Porte droite', b: doorB(1), heavy: 1, need: 1 },
  capot: { n: 'Capot', b: hoodB, heavy: 1, need: 1 },
  parebrise: { n: 'Pare-brise', fix: 1, b: b => { const c = (u, v) => { const x = lerp(-.79, .79, u) * lerp(1, .84, v), y = lerp(-.285, .285, v); return [x, y, lerp(-.225, .225, v) + (x / .79) ** 2 * .07 - .03]; }; b.loft('glass', [...Array(13)].map((_, i) => [...Array(7)].map((_, j) => c(i / 12, j / 6)))); const L = []; for (let i = 0; i <= 10; i++) L.push(c(i / 10, 0)); for (let i = 1; i <= 4; i++) L.push(c(1, i / 5)); for (let i = 10; i >= 0; i--) L.push(c(i / 10, 1)); for (let i = 4; i > 0; i--) L.push(c(0, i / 5)); b.tube('rubber', L, .017, { closed: true, n: 120, ten: .2 }); b.rod('dark', [-.4, -.27, -.27], [-.05, -.05, -.115], .006); b.rod('dark', [.25, -.27, -.28], [.55, -.06, -.08], .006); b.rbox('dark', .2, .05, .02, 0, .2, .15, .01); } },
  phares: { n: 'Calandre et phares', fix: 1, b: b => { b.rbox('chrome', 1.78, .05, .05, 0, .16, 0, .02); b.rbox('chrome', 1.78, .05, .05, 0, -.18, 0, .02); b.box('dark', 1.7, .32, .02, 0, -.01, .03); for (let i = 0; i < 5; i++) b.rbox('chrome', 1.12, .016, .035, 0, -.12 + i * .056, -.005, .006); for (let i = 0; i < 9; i++) b.box('chrome', .01, .28, .02, -.5 + i * .125, -.01, 0); for (const s of [1, -1]) { b.lathe('chrome', [[.125, .02], [.13, -.02], [.105, -.03], [.1, .0]], s * .7, -.01, 0, { rx: PI / 2, seg: 32 }); b.lathe('chrome', [[.1, .0], [.07, .045], [.0, .06]], s * .7, -.01, 0, { rx: PI / 2 }); b.lathe('bulb', [[.102, -.012], [.07, -.03], [0, -.038]], s * .7, -.01, 0, { rx: PI / 2, seg: 32 }); b.rbox('plain', .07, .1, .02, s * .87, -.01, 0, .01, { t: 0xd87820 }); } } },
  parechocs: { n: 'Pare-chocs renforcé', fix: 1, heavy: 1, b: b => { b.loft('chrome', [...Array(17)].map((_, i) => { const x = lerp(-.98, .98, i / 16), c = (x / .98) ** 4 * .22; return [[x, .1, c + .05], [x, .1, c - .01], [x, .075, c - .035], [x, .02, c - .045], [x, -.02, c - .045], [x, -.075, c - .035], [x, -.1, c - .01], [x, -.1, c + .05]]; })); for (const s of [1, -1]) { b.tube('steel', [[s * .42, -.05, -.05], [s * .42, .3, -.1], [s * .4, .5, -.04]], .028, { t: 0x35302c }); b.box('steel', .07, .1, .22, s * .42, 0, .12, { t: 0x35302c }); } b.tube('steel', [[-.72, .1, .0], [-.7, .42, -.06], [-.4, .5, -.05], [.4, .5, -.05], [.7, .42, -.06], [.72, .1, 0]], .028, { t: 0x35302c, n: 50 }); b.rod('steel', [-.7, .3, -.09], [.7, .3, -.09], .02, { t: 0x35302c }); } },
};
const SLOTS = [ // clé, pièce, position, rotation
  ['moteur', 'moteur', 0, .76, -1.38], ['batterie', 'batterie', .5, .84, -.98], ['radiateur', 'radiateur', 0, .8, -2.05], ['siege', 'siege', 0, .82, .22], ['volant', 'volant', -.38, 1.1, -.17, [-.42, 0, 0]],
  ['roueAVG', 'roue', -.80, .39, ZF, [0, PI, 0]], ['roueAVD', 'roue', .80, .39, ZF], ['roueARG', 'roue', -.80, .39, ZR, [0, PI, 0]], ['roueARD', 'roue', .80, .39, ZR],
  ['porteG', 'porteG', -.9, .82, -.61], ['porteD', 'porteD', .9, .82, -.61], ['capot', 'capot', 0, 1.11, -.76], ['parebrise', 'parebrise', 0, 1.42, -.45], ['phares', 'phares', 0, .88, -2.285], ['parechocs', 'parechocs', 0, .56, -2.42]
].map(a => ({ k: a[0], t: a[1], p: V(a[2], a[3], a[4]), r: new THREE.Euler(...(a[5] || [0, 0, 0])) }));
const SLOT = Object.fromEntries(SLOTS.map(s => [s.k, s])); const SLOTN = { roueAVG: 'Roue avant gauche', roueAVD: 'Roue avant droite', roueARG: 'Roue arrière gauche', roueARD: 'Roue arrière droite' };
const slotName = k => SLOTN[k] || PARTS[SLOT[k]?.t || k]?.n || 'Roue';
const partB = {}, partBox = {};
let ghostMat, bulbMat;
function partMesh(t, col, rust) { const P = PARTS[t]; partB[t] ||= (() => { const b = new Builder(); P.b(b); return keepGeo(b.build({ bulb: bulbMat, paint: M.plain })); })(); const g = partB[t].clone(); g.traverse(o => { if (o.name === 'paint') o.material = paintMat(col ?? P.col ?? 0x2f8f8a, rust ?? P.rust ?? .3); }); partBox[t] ||= new THREE.Box3().setFromObject(partB[t]); return g; }
function ghostMesh(t) { const g = partMesh(t); g.traverse(o => { if (o.isMesh) { o.material = ghostMat; o.castShadow = o.receiveShadow = false; } }); return g; }
let skelG = null; function skeletonMesh(col, rust) { skelG ||= keepGeo(buildSkeleton().build({ paint: M.plain })); const g = skelG.clone(); g.traverse(o => { if (o.name === 'paint') o.material = paintMat(col, rust); }); return g; }
function makeCarMaterials() { bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff6e0, roughness: .12, emissive: 0xfff0d0, emissiveIntensity: .05, vertexColors: true }); ghostMat = new THREE.MeshBasicMaterial({ color: 0x59e0c8, transparent: true, opacity: .3, depthWrite: false, fog: false }); }
