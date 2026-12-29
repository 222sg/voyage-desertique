/* ============ 10f. Cinématique : le bazooka sort de la poche ============
   Plans en coordonnées locales de l'oasis ; maman est en (15.4, 24.3), le joueur en (15.2, 27.2). */
const CP = [15.2, 27.2], POCKET = .93, clipP = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const SHOTS = [ // début, position [x, y, z], cible, focale ; le 2e jeu = fin du mouvement de caméra
  [0, [14.15, 1.5, 25.35], [15.2, 1.32, 27.2], 42, [14.3, 1.45, 25.6]],
  [2, [16.5, 1.12, 26.3], [15.32, .98, 27.15], 46, [17.05, 1.3, 25.95], [15.3, 1.4, 27.15]],
  [7, [14.55, .5, 25.2], [15.25, 1.35, 27.1], 46, [14.7, .55, 25.45]],
  [8.6, [15.05, 1.6, 26.05], [15.4, 1.42, 24.3], 36, [15.12, 1.6, 25.75]],
  [10.4, [14.4, 1.95, 28.2], [15.4, 1.15, 24.3], 52, [14.45, 1.92, 28.1]],
  [11.2, [17.7, 1.35, 26.1], [15.3, 1.35, 26.1], 44, [17.7, 1.35, 24.9], [15.35, 1.35, 24.9]],
  [12.9, [18.3, 1.95, 27.9], [15.1, 1.05, 25.2], 58, [18.4, 2, 28]],
  [14.8, [14.3, 1.5, 25.3], [15.2, 1.4, 27.2], 40, [14.4, 1.48, 25.5]]];
const SUBS = [[.3, 't', 'Attends, maman. J’ai un truc dans ma poche.'], [2, '', ''], [3.6, 't', 'Je sais même pas comment ça rentre là-dedans…'], [6.8, '', ''], [8.8, 'm', 'C’est quoi, ce tube ? Tu vas te faire mal au dos.'], [10.5, '', ''], [11.4, 'm', 'Mets au moins un pull !'], [12.9, '', ''], [15, 't', '… Oups.']];
const CEND = 31.2;
function startCine() {
  if (!mom || mom.ghost) return; const S = mom.S, y = S.p.y + .08, W = (x, z) => { const [a, b] = S.w(x, z); return V(a, y, b); }, me = W(...CP), mo = mom.g.position; pl.p.copy(me); pl.vx = pl.vz = pl.vy = 0; pl.gnd = true; pl.yaw = atan2(me.x - mo.x, me.z - mo.z); pl.pit = -.06; IN.mx = IN.my = 0; IN.fire = IN.aim = false;
  const { m, B } = rigged(avGeom(NET.on ? NET.col : 0), avMat), g = new THREE.Group(); g.add(m); g.position.copy(me); g.rotation.y = pl.yaw; scene.add(g); renderer.localClippingEnabled = true; clipP.constant = -(y + POCKET);
  const inP = modelMesh('bazooka'); inP.traverse(o => { if (!o.isMesh) return; const a = o.material, c = a.clone(); c.onBeforeCompile = a.onBeforeCompile; c.customProgramCacheKey = a.customProgramCacheKey; c.clippingPlanes = [clipP]; c.side = THREE.DoubleSide; o.material = c; }); inP.rotation.x = PI / 2; inP.visible = false; g.add(inP);
  const up = modelMesh('bazooka'); up.visible = false; g.add(up); G.cine = { t: 0, S, W, y, g, m, B, inP, up, junk: [], done: {}, sub: -1, who: '' }; document.body.classList.add('cine'); setT('cine-s', ''); $('cine').hidden = false;
}
function cineFree() { const c = G.cine; if (!c) return; G.cine = null; if (c.free) { c.free(); document.body.classList.remove('cine'); $('cine').hidden = true; return; } c.g.removeFromParent(); c.m.skeleton.dispose(); c.inP.traverse(o => { if (o.isMesh) o.material.dispose(); }); c.junk.forEach(j => j.g.removeFromParent()); c.rk?.removeFromParent(); dadFree(c); document.body.classList.remove('cine'); $('cine').hidden = true; }
function cineEnd() { const c = G.cine; if (!c) return; if (c.end) return c.end(); if (mom && !mom.ghost) { const p = mom.g.position.clone().setY(c.y + 1.1); explode(p, false); momBoom(p); } cineFree(); if (mom?.ghost) { mom.gt = 9; mom.g.visible = true; if (mom.fv) { mom.fv = null; mom.fl.position.y = mom.S.p.y + .115; mom.fl.rotation.set(-PI / 2 + .3, 0, .5); } } if (!inv.w.includes('bazooka')) inv.w.push('bazooka'); inv.mag.bazooka = 0; inv.ammo.bazooka = max(inv.ammo.bazooka || 0, 6); equip('bazooka'); hudObj(); boomEnd(); }
const cineOnce = (k, at, f) => { const c = G.cine; if (c.t >= at && !c.done[k]) { c.done[k] = 1; f(c); } };
function cineUpdate(dt) {
  const c = G.cine, t = c.t += dt, { B, g, up, inP } = c; if (!mom) return cineEnd(); IN.mx = IN.my = 0; IN.fire = false;
  // sous-titres
  let i = -1; while (i + 1 < SUBS.length && t >= SUBS[i + 1][0]) i++; if (i !== c.sub && i >= 0) { c.sub = i; const [, w, s] = SUBS[i]; c.who = w; setT('cine-w', { m: 'Maman', f: 'Le fantôme de maman', p: 'Papa', t: 'Toi' }[w] || ''); setT('cine-s', s); if (w) sfx.talk(w, s.length); }
  // le contenu impossible de la poche
  const pop = (t0, vx, sc) => { const o = modelOf(t0), q = new THREE.Group(); q.add(o); q.position.copy(V(.2, POCKET, -.02).applyMatrix4(g.matrixWorld)); scene.add(q); const r = V(vx * .7, 3.1, .9).applyAxisAngle(V(0, 1, 0), g.rotation.y); c.junk.push({ g: q, v: r, s: sc, t: 0, r: t0 === 'roue' ? .38 : .05 }); sfx.tone(.2, .16, 260, 900, 'sine'); sfx.noise(.12, .1, 1500, .8, 'bandpass'); };
  cineOnce('zip', 1.75, () => sfx.noise(.16, .5, 1400, 2, 'bandpass', null, 0, 3600)); cineOnce('can', 2.35, () => pop('conserve', .9, 1)); cineOnce('jer', 2.75, () => pop('jerrican', 1.3, 1)); cineOnce('whl', 3.15, () => pop('roue', .5, 1));
  for (const j of c.junk) { j.t += dt; j.g.scale.setScalar(min(1, .12 + j.t * 3.4)); if (j.on) continue; j.v.y -= 9.8 * dt; j.g.position.addScaledVector(j.v, dt); if (!j.lay) { j.g.rotation.x += dt * 5; j.g.rotation.z += dt * 3; } if (j.g.position.y < c.y + j.r && j.v.y < 0) { j.g.position.y = c.y + j.r; if (j.v.y < -2) { j.v.multiplyScalar(.45); j.v.y = abs(j.v.y); sfx.metal(.16); } else { j.on = 1; j.g.rotation.set(0, j.g.rotation.y, j.lay ? PI / 2 : 0); } } }
  // le tube : il monte, il coince, il sort d'un coup
  let k = .46 * smooth(3.4, 5, t) + .54 * smooth(5.75, 6.15, t); const jam = t > 5 && t < 5.75 ? sin(t * 46) * .012 : 0; if (t > 3.4 && t < 6.2) cineOnce('sq' + floor(t * 5), t, () => t < 5 || t > 5.75 ? sfx.tone(.05, .13, 300 + k * 700, 380 + k * 800, 'triangle') : sfx.noise(.1, .08, 700, 2, 'bandpass')); cineOnce('plop', 6.05, () => { sfx.tone(.35, .2, 180, 1100, 'sine'); sfx.metal(.35); G.shake = .4; });
  inP.visible = t > 3.35 && t < 7; inP.position.set(.185 + jam, lerp(.12, 1.5, k), -.015 + jam * .6); up.visible = t >= 7; cineOnce('clac', 7.75, () => { sfx.metal(.5); sfx.click(); });
  // le héros
  for (const n in B) B[n].rotation.set(0, 0, 0); const br = sin(t * 2) * .015, r = smooth(1.2, 1.9, t), h = smooth(3.4, 6.1, t), up1 = smooth(7, 7.7, t), dn = smooth(14.9, 15.7, t); B.chest.rotation.set(-.02 + br, t > 2 && t < 7 ? -.12 : 0, t > 5 && t < 5.75 ? sin(t * 30) * .05 : 0);
  const pull = smooth(4.95, 5.2, t) * (1 - smooth(6.3, 6.8, t));
  if (t < 7) { const hy = lerp(POCKET - .02, 1.42, h) + (t > 2.2 && t < 3.4 ? sin(t * 17) * .015 : 0); reach(B, 1, lerp(.33, .27, r) + jam, lerp(.9, hy, r), lerp(-.06, -.05, r)); reach(B, -1, lerp(-.36, .1, pull) + jam, lerp(.9, 1.18, pull), lerp(-.08, -.2, pull)); B.head.rotation.set(t > 2 ? -.42 + h * .5 : 0, t > 2 ? -.5 : -.1, 0); }
  else if (up.parent === g) { up.position.set(.19, lerp(1.2, 1.5, up1) - dn * .4, lerp(-.2, -.3, up1) + (c.kick || 0) * .14); up.rotation.set(lerp(.8, 0, up1) - dn * .5 + (c.kick || 0) * .12, 0, 0); up.updateMatrix(); const a = V(.035, -.075, .03).applyMatrix4(up.matrix), b = V(-.035, -.04, -.2).applyMatrix4(up.matrix); reach(B, 1, a.x, a.y, a.z); reach(B, -1, b.x, b.y, b.z); B.head.rotation.set(dn * -.15, 0, .06 * up1); } c.kick = damp(c.kick || 0, 0, 5, dt);
  // tir, roquette au ralenti, boum
  cineOnce('tir', 10.95, () => { c.kick = 1; G.shake = .7; sfx.shot('pompe'); sfx.noise(.6, 1.3, 900, .7, 'bandpass', null, 0, 2600); const q = V(.17, 1.5, .55).applyMatrix4(g.matrixWorld), f = V(0, 0, 1).applyQuaternion(g.quaternion); for (let n = 0; n < 22; n++) puff(q.x, q.y, q.z, { c: n < 7 ? [4, 2.2, .8] : [.8, .78, .74], vx: f.x * 5, vy: .4, vz: f.z * 5, sp: 2, s: .45, g: 3, a: .5, l: n < 7 ? .2 : 1.6 }); const a = V(.17, 1.5, -.9).applyMatrix4(g.matrixWorld), d = mom.g.position.clone().setY(c.y + 1.15).sub(a).normalize(); ev('rk', [...a.toArray().map(r2), ...d.toArray().map(r3)]); up.traverse(o => { if (o.isMesh && o.name === 'plain') o.visible = false; }); });
  if (t > 11.2 && t < 12.9) { if (!c.rk) { launch(c.W(15.24, 26.3).setY(c.y + 1.45), V(0, 0, -1).applyAxisAngle(V(0, 1, 0), g.rotation.y), false); const R = rockets.pop(); c.rk = R.g; sfx.noise(.3, 1.7, 500, 1, 'bandpass', null, 0, 1700); } const e = (t - 11.2) / 1.7; c.rk.position.copy(c.W(lerp(15.24, 15.38, e), lerp(26.3, 24.72, e))).setY(c.y + lerp(1.47, 1.2, e)); c.rk.rotation.z += dt * 2.5; const b = V(0, 0, .32).applyQuaternion(c.rk.quaternion).add(c.rk.position); if (random() < dt * 60) puff(b.x, b.y, b.z, { c: random() < .4 ? [5, 2.4, .8] : [.75, .72, .68], s: .13, g: 3, a: .5, l: .7, sp: .25, vy: .15 }); }
  cineOnce('boum', 12.9, () => { c.rk?.removeFromParent(); const p = mom.g.position.clone().setY(c.y + 1.1); explode(p, false); momBoom(p); G.shake = 1.5; });
  if (t > 14.8 && t < 20 && random() < dt * 10) { const q = V(.17, 1.3, -.75).applyMatrix4(g.matrixWorld); puff(q.x, q.y, q.z, { c: [.5, .48, .45], vy: .5, s: .12, g: 4, a: .3, l: 1.4 }); }
  if (t > 12.9) dadUpdate(c, dt);
  // caméra
  let s = 0; while (s + 1 < SHOTS.length && t >= SHOTS[s + 1][0]) s++; const A = SHOTS[s], u = clamp((t - A[0]) / ((SHOTS[s + 1]?.[0] ?? CEND) - A[0])), e = u * u * (3 - 2 * u), mx = (a, b) => b ? a.map((v, n) => lerp(v, b[n], e)) : a, pc = mx(A[1], A[4]), tg = mx(A[2], A[5]); camera.position.copy(c.W(pc[0], pc[2])).setY(c.y + pc[1]); const d = c.W(tg[0], tg[2]).setY(c.y + tg[1]).sub(camera.position), K2 = G.shake * .05; G.shake = damp(G.shake, 0, 3.2, dt); camera.rotation.set(atan2(d.y, hypot(d.x, d.z)) + (random() - .5) * K2, atan2(-d.x, -d.z) + (random() - .5) * K2, 0); setFov(A[3] * (camera.aspect < 1 ? 1.45 : 1), 9); camera.updateMatrixWorld(); g.updateMatrixWorld(true); if (t >= CEND) cineEnd();
}
/* place le poignet d'un bras sur un point (repère du personnage) : s = 1 droite, -1 gauche */
const IKL = [hypot(.16, .23), hypot(.16, .27, .02)]; function reach(B, s, x, y, z) {
  const S0 = V(.2 * s, 1.4, 0), T = V(x, y, z).sub(S0), [a, b] = IKL, L = clamp(T.length(), .12, a + b - .004), d = T.normalize(), c = clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1), pole = V(.55 * s, -1, .35); pole.addScaledVector(d, -pole.dot(d)).normalize(); const e = d.clone().multiplyScalar(a * c).addScaledVector(pole, a * sqrt(1 - c * c)), f = d.clone().multiplyScalar(L).sub(e).normalize(); e.normalize();
  const n = s > 0 ? 'R' : 'L', q = new THREE.Quaternion().setFromUnitVectors(V(.16 * s, -.23, 0).normalize(), e); B['ua' + n].quaternion.copy(q); B['fa' + n].quaternion.copy(q.clone().invert().multiply(new THREE.Quaternion().setFromUnitVectors(V(.16 * s, -.27, -.02).normalize(), f)));
}
const modelOf = t => { const m = isPart(t) ? partMesh(t) : modelMesh(t), b = new THREE.Box3().setFromObject(m), q = b.getCenter(V()); m.position.sub(q); return m; };
