/* ============ 3. Assemblage de géométries fusionnées ============ */
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _v = V(), _n = V(), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _s = V(1, 1, 1), _c = new THREE.Color();
const mtx = (x = 0, y = 0, z = 0, o = {}) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), V(o.sx || o.s || 1, o.sy || o.s || 1, o.sz || o.s || 1));
class Builder {
  constructor() { this.g = {}; this.rooms = []; this.stack = new THREE.Matrix4(); }
  bucket(m) { return this.g[m] ||= { p: [], n: [], u: [], c: [], a: [], i: [] }; }
  geo(mat, geo, m, tint = 0xffffff, uvs = 1) {
    const b = this.bucket(mat), base = b.p.length / 3, P = geo.attributes.position, N = geo.attributes.normal, UVa = geo.attributes.uv; _m.copy(this.stack); if (m) _m.multiply(m);
    const nm = new THREE.Matrix3().getNormalMatrix(_m); _c.set(tint); const flip = _m.determinant() < 0;
    for (let i = 0; i < P.count; i++) { _v.fromBufferAttribute(P, i).applyMatrix4(_m); _n.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); b.p.push(_v.x, _v.y, _v.z); b.n.push(_n.x, _n.y, _n.z); UVa ? b.u.push(UVa.getX(i) * uvs, UVa.getY(i) * uvs) : b.u.push(0, 0); b.c.push(_c.r, _c.g, _c.b); b.a.push(this.aoAt(_v, _n)); }
    const I = geo.index; const cnt = I ? I.count : P.count; for (let i = 0; i < cnt; i += 3) { const a = I ? I.getX(i) : i, c = I ? I.getX(i + 1) : i + 1, d = I ? I.getX(i + 2) : i + 2; flip ? b.i.push(base + a, base + d, base + c) : b.i.push(base + a, base + c, base + d); }
    return this;
  }
  aoAt(p, n) { const x = p.x + n.x * .07, y = p.y + n.y * .07, z = p.z + n.z * .07; for (const r of this.rooms) if (x > r[0] && x < r[3] && y > r[1] - .2 && y < r[4] && z > r[2] && z < r[5]) return .82; return p.y < .12 && this.rooms.length ? .62 : 1; }
  box(mat, w, h, d, x, y, z, o = {}) {
    const s = o.us || M[mat]?.userData.s || 1, P = [], N = [], T = [], I = [], a = w / 2, b = h / 2, c = d / 2, ou = o.ou || 0;
    const f = (n, ux, vx, hu, hv) => { const k = P.length / 3; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(n[0] * a + ux[0] * i * a + vx[0] * j * a, n[1] * b + ux[1] * i * b + vx[1] * j * b, n[2] * c + ux[2] * i * c + vx[2] * j * c); N.push(...n); T.push((i * hu + hu) * s + ou, (j * hv + hv) * s + ou); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    f([0, 0, 1], [1, 0, 0], [0, 1, 0], a, b); f([0, 0, -1], [-1, 0, 0], [0, 1, 0], a, b); f([1, 0, 0], [0, 0, -1], [0, 1, 0], c, b); f([-1, 0, 0], [0, 0, 1], [0, 1, 0], c, b); f([0, 1, 0], [1, 0, 0], [0, 0, -1], a, c); f([0, -1, 0], [1, 0, 0], [0, 0, 1], a, c);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I);
    return this.geo(mat, g, mtx(x, y, z, o), o.t);
  }
  rbox(mat, w, h, d, x, y, z, r = .03, o = {}) { return this.geo(mat, new RoundedBoxGeometry(w, h, d, o.seg || 2, min(r, w / 2.01, h / 2.01, d / 2.01)), mtx(x, y, z, o), o.t); }
  cyl(mat, r0, r1, h, x, y, z, o = {}) { return this.geo(mat, new THREE.CylinderGeometry(r0, r1, h, o.seg || 16, 1, o.open || false), mtx(x, y, z, o), o.t); }
  tube(mat, pts, r, o = {}) { return this.geo(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p)), !!o.closed, 'catmullrom', o.ten ?? .5), o.n || pts.length * 5, r, o.seg || 7, !!o.closed), o.m, o.t); }
  rod(mat, a, b, r, o = {}) { const A = V(...a), B = V(...b), L = A.distanceTo(B), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), B.clone().sub(A).normalize()); return this.geo(mat, new THREE.CylinderGeometry(o.r1 || r, r, L, o.seg || 8), new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5), q, V(1, 1, 1)), o.t); }
  lathe(mat, pts, x, y, z, o = {}) { return this.geo(mat, new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), o.seg || 28), mtx(x, y, z, o), o.t); }
  /* surface lissée à partir de sections [ [x,y,z],… ] */
  loft(mat, secs, o = {}) {
    const n = secs.length, k = secs[0].length, P = [], T = [], I = []; secs.forEach((s, i) => s.forEach((p, j) => { P.push(...p); T.push(i / (n - 1) * 2, j / (k - 1) * 2); }));
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < k - 1; j++) { const a = i * k + j, b = a + k; I.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals(); return this.geo(mat, g, o.m, o.t);
  }
  build(mats = M, shadow = true) {
    const G = new THREE.Group(); for (const k in this.g) { const b = this.g[k], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); g.setAttribute('ao', new THREE.Float32BufferAttribute(b.a, 1)); g.setIndex(b.i); const m = new THREE.Mesh(g, mats[k] || M[k]); m.name = k; m.castShadow = shadow && k !== 'glass'; m.receiveShadow = k !== 'glass'; G.add(m); } return G;
  }
}
const freeGroup = G => { G.traverse(o => { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); }); G.removeFromParent(); };
const keepGeo = G => { G.traverse(o => { if (o.geometry) o.geometry.userData.keep = true; }); return G; };

/* surface d'un champ de distance (surface nets) : corps organiques */
function polygonize(sdf, lo, hi, st) {
  const nx = Math.ceil((hi[0] - lo[0]) / st) + 1, ny = Math.ceil((hi[1] - lo[1]) / st) + 1, nz = Math.ceil((hi[2] - lo[2]) / st) + 1, F = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [], at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[at(i, j, k)] = sdf(lo[0] + i * st, lo[1] + j * st, lo[2] + k * st);
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], f = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let s = 0; for (let c = 0; c < 8; c++) { f[c] = F[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; if (f[c] < 0) s |= 1 << c; } if (s === 0 || s === 255) continue;
    let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of E) if ((f[a] < 0) !== (f[b] < 0)) { const t = f[a] / (f[a] - f[b]); x += lerp(a & 1, b & 1, t); y += lerp(a >> 1 & 1, b >> 1 & 1, t); z += lerp(a >> 2, b >> 2, t); n++; }
    id[at(i, j, k)] = P.length / 3; P.push(lo[0] + (i + x / n) * st, lo[1] + (j + y / n) * st, lo[2] + (k + z / n) * st);
  }
  const quad = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; fl ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = F[at(i, j, k)] < 0;
    if (s !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (s !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  }
  const N = [], e = st * .6; for (let v = 0; v < P.length; v += 3) { const x = P[v], y = P[v + 1], z = P[v + 2], a = sdf(x + e, y, z) - sdf(x - e, y, z), b = sdf(x, y + e, z) - sdf(x, y - e, z), c = sdf(x, y, z + e) - sdf(x, y, z - e), l = 1 / (hypot(a, b, c) || 1); N.push(a * l, b * l, c * l); }
  return { P, N, I };
}
const smin = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k); return lerp(b, a, h) - k * h * (1 - h); };
const cone = (x, y, z, a, b, r0, r1, sz = 1) => { const ax = b[0] - a[0], ay = b[1] - a[1], az = b[2] - a[2], px = x - a[0], py = y - a[1], pz = (z - a[2]), t = clamp((px * ax + py * ay + pz * az) / (ax * ax + ay * ay + az * az)); return hypot(px - ax * t, py - ay * t, (pz - az * t) * sz) - lerp(r0, r1, t); };
const ell = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k = hypot(a, b, d); return (k - 1) * min(r[0], r[1], r[2]); };
