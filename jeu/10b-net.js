/* ============ 10b. Multijoueur ============
   Chaque joueur publie son état (« presence ») une dizaine de fois par seconde ; ses actions y voyagent
   dans un petit journal numéroté. L'hôte fait vivre les zombies et l'heure ; le conducteur, la voiture.
   Si l'hôte part, un autre joueur prend le relais. Tout ce qui arrive des autres est vérifié avant usage. */
const MK = 'vd-mp-save', PCOL = [0xc4452a, 0x2f9a90, 0xd99a3a, 0x5b84d8, 0x9a68c8, 0x6fa84a], pcss = i => '#' + PCOL[i % 6].toString(16).padStart(6, '0');
const NET = { on: false, host: false, guest: false, ready: false, lobby: null, room: null, sync: null, state: 'wait', me: '', ep: 0, lastEp: 0, seq: 0, pend: [], log: [], q: [], pl: new Map(), sq: {}, col: 0, name: '', tk: 0, tS: 0, gap: 0, drv: null, hostPeer: null, lost: 0, nn: 0, fuel: 0, fT: 0, un: [] };
const num = (x, a = -1e6, b = 1e6) => typeof x === 'number' && isFinite(x) ? clamp(x, a, b) : 0, r2 = x => round(x * 100) / 100, r3 = x => round(x * 1000) / 1000, bytes = s => new TextEncoder().encode(s).length;
const okT = t => typeof t === 'string' && (Object.hasOwn(PARTS, t) || Object.hasOwn(ITEMS, t)), cleanName = s => String(s ?? '').replace(/[\u0000-\u001f\u200b-\u200f\u2028-\u202e]/g, '').trim().slice(0, 14) || 'Joueur';
const ev = (t, d) => { if (NET.on) NET.pend.push([++NET.seq, t, d]); }, newNid = () => (NET.me || 'solo').slice(0, 6) + '-' + (++NET.nn).toString(36) + floor(random() * 1296).toString(36);
const fresh = a => performance.now() - a.at < 7000, isPl = a => Array.isArray(a.s?.p), carMine = () => G.ride && car === G.ride || !NET.on || (NET.drv ? NET.drv === NET.me : NET.host);
const packIt = it => [it.t, round(it.cond), it.col ?? null, it.fuel != null ? r2(it.fuel) : null], unpackIt = a => Array.isArray(a) && okT(a[0]) ? makeItem(a[0], { cond: num(a[1], 0, 100), col: typeof a[2] === 'number' ? a[2] & 0xffffff : undefined, fuel: typeof a[3] === 'number' ? num(a[3], 0, 20) : undefined }) : null;

/* --- connexion au salon --- */
async function netInit() {
  let r = null; try { r = await window.claude?.use?.('room'); } catch { } if (!r) { NET.state = 'off'; return netUi(); }
  NET.lobby = r; const err = () => { NET.state = 'off'; netUi(); }; r.onConnection(c => { NET.state = c ? 'ok' : 'wait'; netUi(); }, err); r.onPeers(() => { if (!$('m-multi').hidden) netUi(); }, () => { });
}
const openGames = () => { const m = new Map(); if (NET.lobby) for (const p of NET.lobby.peers()) { const g = p.presence?.g; if (p.sameTab || !g || typeof g.c !== 'string' || !/^vd[a-z0-9]{5}$/.test(g.c)) continue; m.set(g.c, { c: g.c, n: cleanName(g.n), k: num(g.k, 1, 8) }); } return [...m.values()]; };
function netUi() {
  const ok = NET.state === 'ok'; for (const b of document.querySelectorAll('.mpgo')) b.disabled = !ok; $('mp-cont').hidden = !store.get(MK); $('mp-solo').hidden = !(store.get(SK) || G.saved);
  setT('mp-st', ok ? '' : NET.state === 'off' ? 'Le multijoueur ne marche que dans le jeu ouvert depuis Claude, en étant connecté à ton compte.' : 'Connexion en cours…'); const L = $('mp-games'), g = ok ? openGames() : []; L.replaceChildren(...g.map(q => { const b = document.createElement('button'); b.textContent = 'Rejoindre ' + q.n; const s = document.createElement('small'); s.textContent = q.k + (q.k > 1 ? ' joueurs' : ' joueur'); b.append(s); b.className = 'hot'; b.addEventListener('click', () => { sfx.init(); joinGame(q.c); }); return b; })); $('mp-none').hidden = !ok || g.length > 0;
}
const readName = () => { NET.name = cleanName($('mp-name').value); $('mp-name').value = NET.name; store.set('vd-name', NET.name); };
async function enterRooms(code) { NET.code = code; NET.room = await NET.lobby.join(code); NET.sync = await NET.lobby.join(code + '.s'); NET.un = [NET.room.onPeers(netPeers, netLost), NET.sync.onPeers(netSync, () => { })]; }
function netReset() { NET.un.forEach(f => f()); for (const a of NET.pl.values()) avFree(a); Object.assign(NET, { on: false, host: false, guest: false, ready: false, room: null, sync: null, ep: 0, lastEp: 0, seq: 0, pend: [], log: [], q: [], sq: {}, gap: 0, drv: null, hostPeer: null, lost: 0, srv: null, rx: null, fuel: 0, un: [] }); NET.pl.clear(); document.body.classList.remove('mp', 'pass'); closeChat(); }
function netLeave() { if (!NET.on) return; NET.lobby?.presence({ g: null }).catch(() => { }); NET.room?.leave().catch(() => { }); NET.sync?.leave().catch(() => { }); netReset(); }
function netLost() { if (!NET.on) return; toast('Connexion multijoueur perdue : tu continues en solo'); if (NET.guest) G.nosave = true; netReset(); G.seat = 1; uiMode(); }
async function hostGame(s, sand) {
  readName(); if (NET.state !== 'ok') return; const code = 'vd' + [...Array(5)].map(() => 'abcdefghjkmnpqrstuvwxyz23456789'[floor(random() * 31)]).join('');
  try { await enterRooms(code); } catch { netReset(); return setT('mp-st', 'Impossible de créer la partie. Réessaie dans un instant.'); }
  Object.assign(NET, { on: true, host: true, ep: 1, col: 0 }); await startGame(s, sand); NET.ready = true; document.body.classList.add('mp'); adv(); toast('Partie ouverte : tes amis peuvent la rejoindre');
}
const adv = () => { if (NET.on && NET.host) NET.lobby.presence({ g: { c: NET.code, n: NET.name, k: 1 + [...NET.pl.values()].filter(a => isPl(a) && fresh(a)).length } }).catch(() => { }); };
async function joinGame(code) {
  readName(); if (NET.joining) return; NET.joining = 1; $('load').hidden = false; $('bar').style.width = '5%'; setT('load-t', 'Connexion à la partie');
  try {
    await enterRooms(code); Object.assign(NET, { on: true, guest: true }); NET.room.presence({ n: NET.name }).catch(() => { }); const s = await getSnap(25000); const h = s.hp || [0, 0, 0, 0, 0], me = store.get('vd-mp-me'), back = me?.seed === s.seed ? me : null; NET.sq = s.sq || {}; NET.col = num(s.co, 0, 99) % 6;
    const S = { ...s, v: 2, won: false, story: back?.story || { call: s.drv ? 1 : 0, st: 0, f: [0, 0, 0] }, p: [num(h[0]) + 1.1, num(h[1]) + .2, num(h[2]) + 1.1, num(h[3])], s: back ? back.s : [100, 85, 80], inv: back ? back.inv : s.diff ? null : { ...newInv(), food: 1, water: 1, bandage: 1 } };
    await startGame(S); if (s.diff && !back) { inv.w = [...WORD]; inv.cur = 'pistolet'; inv.ammo = { pistolet: 300, pompe: 200, carabine: 200, bazooka: 40 }; inv.mag = { pistolet: 14, pompe: 6, carabine: 10, bazooka: 1 }; Object.assign(inv, { bandage: 9, food: 9, water: 9, kit: 9 }); hudInv(); hudWeapons(); }
    NET.ready = true; document.body.classList.add('mp'); toast('Tu as rejoint la partie'); netTick(.05); if (h[4] && car.parts.siege) enterCar();
  } catch (e) { console.warn(e); netLeave(); $('load').hidden = true; if (G.menu && !G.busy) { show('m-multi'); netUi(); setT('mp-st', 'L’hôte n’a pas répondu. Vérifie que sa partie est toujours ouverte.'); } else await menuScene(); } NET.joining = 0;
}
/* --- transfert du monde à un nouveau joueur, par morceaux avec accusé de réception --- */
function snapshot(co) { const s = save(true); delete s.inv; s.sq = Object.fromEntries([...NET.pl.values()].filter(a => a.seen != null).map(a => [a.peer, a.done ?? a.seen])); s.sq[NET.me] = NET.seq; s.hp = [r2(pl.p.x), r2(pl.p.y), r2(pl.p.z), r2(pl.yaw), G.driving ? 1 : 0]; s.co = co; return s; }
function getSnap(ms) { return new Promise((ok, no) => { NET.rx = { q: floor(random() * 1e9), c: [], ok, no }; NET.sync.presence({ rq: NET.rx.q, ak: -1 }).catch(() => { }); setTimeout(() => { if (NET.rx) { NET.rx = null; no(new Error('sans réponse')); } }, ms); }); }
function netSync() {
  if (!NET.sync) return; const P = NET.sync.peers(), rx = NET.rx;
  if (rx) for (const p of P) { const s = p.presence; if (p.sameTab || s.to !== meOf(P) || s.q !== rx.q || s.i !== rx.c.length || typeof s.d !== 'string') continue; rx.c.push(s.d); $('bar').style.width = 5 + 15 * rx.c.length / max(1, num(s.n)) + '%'; if (rx.c.length >= s.n) { NET.rx = null; NET.sync.presence({ rq: null, ak: null }).catch(() => { }); try { rx.ok(JSON.parse(rx.c.join(''))); } catch (e) { rx.no(e); } } else NET.sync.presence({ ak: rx.c.length - 1 }).catch(() => { }); break; }
  if (!NET.host || !NET.ready) return; let v = NET.srv; if (v && (!P.some(p => p.peer === v.to && p.presence.rq === v.q) || performance.now() - v.at > 9000)) v = NET.srv = null;
  if (!v) for (const p of P) if (!p.sameTab && typeof p.presence.rq === 'number') { const t = JSON.stringify(snapshot(1 + [...NET.pl.values()].filter(isPl).length)), c = []; for (let i = 0; i < t.length;) { let n = 2600; while (bytes(JSON.stringify(t.slice(i, i + n))) > 3500) n -= 200; c.push(t.slice(i, i + n)); i += n; } v = NET.srv = { to: p.peer, q: p.presence.rq, c, i: -1, at: 0 }; break; }
  if (!v) return; const p = P.find(p => p.peer === v.to), ak = num(p.presence.ak, -1, 1e5); if (ak >= v.i && v.i < v.c.length - 1) { v.i = ak + 1; v.at = performance.now(); NET.sync.presence({ to: v.to, q: v.q, i: v.i, n: v.c.length, d: v.c[v.i] }).catch(() => { }); }
}
const meOf = P => P.find(p => p.sameTab)?.peer || NET.me;
/* --- réception --- */
function netPeers(ch) {
  const t = performance.now(); for (const p of [...ch.joined, ...ch.updated]) {
    if (p.sameTab) { NET.me = p.peer; continue; } if (p.kind === 'agent') continue; const s = p.presence; if (!s || !s.n) continue; let a = NET.pl.get(p.peer); if (!a) NET.pl.set(p.peer, a = { peer: p.peer, seen: null, p: V(), yaw: 0 }); a.s = s; a.at = t; a.name = cleanName(s.n);
    if (Array.isArray(s.l)) for (const e of s.l) { if (!Array.isArray(e) || typeof e[0] !== 'number' || a.seen != null && e[0] <= a.seen) continue; if (a.seen != null && e[0] > a.seen + 1) NET.gap = 1; a.seen = e[0]; NET.q.push([a, e[0], e[1], e[2]]); }
  }
  for (const p of ch.left) { const a = NET.pl.get(p.peer); if (!a) continue; NET.pl.delete(p.peer); avFree(a); if (NET.ready && isPl(a)) { toast(a.name + ' a quitté la partie'); if (NET.host && a.s.h) { const it = unpackIt(a.s.h); if (it) { it.nid = newNid(); placeItem(it, a.p.x, supportY(a.p.x, a.p.z, a.p.y + 1), a.p.z, 0); ev('dr', [it.nid, packIt(it), r2(a.p.x), r2(a.p.y + .5), r2(a.p.z), 0]); } } } }
}
const byNid = n => { for (const i of items) if (i.nid === n) return i; }, takeId = id => { taken.add(id); for (const i of items) if (i.id === id) { removeItem(i); break; } }, zBy = n => zombies.find(z => z.nid === n);
function strip(k) { const P = car.parts[k]; if (!P) return; delete car.parts[k]; P.mesh.removeFromParent(); if (k === 'capot') car.hoodT = car.hood = 0; if (SLOT[k].t === 'roue') { car.frozen = true; car.v.set(0, 0, 0); car.w.set(0, 0, 0); } }
const NEV = {
  tk: (a, d) => { if (typeof d === 'string') takeId(d.slice(0, 24)); }, pk: (a, d) => { const i = byNid(d); if (i) removeItem(i); },
  dr: (a, d) => { const it = unpackIt(d[1]); if (!it || byNid(d[0])) return; it.nid = String(d[0]).slice(0, 24); placeItem(it, num(d[2]), supportY(num(d[2]), num(d[4]), num(d[3]) + .6), num(d[4]), num(d[5])); sfx.noise(.2, .15, 400, 1, 'lowpass', it.pos); },
  bd: (a, d) => { const it = unpackIt(d[1]), i = num(d[0], 0, BEDN - 1) | 0; if (!it) return; if (car.bed[i]) car.bed[i].g.removeFromParent(); bedPlace(it, i, [num(d[2], -1, 1), num(d[3], 0, 3), num(d[4])]); sfx.crash(.12, car.p); }, bt: (a, d) => bedTake(num(d, 0, BEDN - 1) | 0)?.g.removeFromParent(),
  m: (a, d) => { if (!Object.hasOwn(SLOT, d[0]) || car.parts[d[0]]) return; mountPart(d[0], { cond: num(d[1], 0, 100), col: typeof d[2] === 'number' ? d[2] & 0xffffff : undefined }); sfx.metal(.35, car.p); toast(a.name + ' a monté : ' + slotName(d[0]).toLowerCase()); hudCar(); }, u: (a, d) => { if (Object.hasOwn(SLOT, d)) strip(d); }, hd: (a, d) => { car.hoodT = d ? 1 : 0; },
  f: (a, d) => { if (carMine()) car.fuel = clamp(car.fuel + num(d, 0, 20), 0, car.S.tank); }, pu: (a, d) => { if (typeof d[0] === 'string') G.pumps[d[0].slice(0, 24)] = num(d[1], 0, 99); }, kt: (a, d) => { const P = Object.hasOwn(SLOT, d[0]) && car.parts[d[0]]; if (P) { P.cond = num(d[1], 0, 100); P.mesh.traverse(o => { if (o.name === 'glass') o.visible = true; }); } },
  fl: () => { if (carMine() && wheelsOK()) flipCar(); }, c: (a, d) => { if (typeof d === 'string') { toast(a.name + ' : ' + d.slice(0, 120)); sfx.pick(); } },
  sh: (a, d) => { if (!WP[d]?.mag || !Object.hasOwn(WP, d)) return; sfx.noise(.9, .2, 3200, .6, 'lowpass', a.p, 130, 400); sfx.noise(.5, .7, 800, .5, 'lowpass', a.p, 130, 120); a.fl = .06; if (NET.host) noise(a.p.x, a.p.z, 65); },
  zh: (a, d) => { if (!NET.host) return; const Z = zBy(d[0]); if (!Z || Z.st === 'dead') return; const q = V(num(d[2], -1, 1), 0, num(d[3], -1, 1)), h = G.hm; hitZombie(Z, num(d[1], 0, 400), V(Z.p.x, Z.p.y + 1.3, Z.p.z), q, !!d[4]); G.hm = h; },
  zr: (a, d) => { const Z = NET.host && zBy(d[0]); if (Z) runOver(Z, num(d[1], 0, 900), V(num(d[2], -60, 60), num(d[3], 0, 20), num(d[4], -60, 60))); },
  zd: (a, d) => { if (NET.host) return; const Z = zBy(d[0]); if (Z) { killZombie(Z, Array.isArray(d[2]) ? V(num(d[2][0], -60, 60), num(d[2][1], -9, 20), num(d[2][2], -60, 60)) : null); Z.fall = d[1] < 0 ? -1 : 1; } },
  hit: (a, d) => { if (d[0] === NET.me && a.peer === NET.hostPeer) zombieHit(num(d[1], 0, 40), { p: { x: num(d[2]), z: num(d[3]) } }); }
};
function resync(s) {
  for (const id of s.taken || []) takeId(String(id)); for (const i of [...items]) if (!i.id) removeItem(i); for (const q of s.loose || []) if (okT(q.t)) { const it = makeItem(q.t, { cond: q.c, col: q.k ?? undefined, fuel: q.f ?? undefined }); it.nid = q.n; placeItem(it, q.x, supportY(q.x, q.z, q.y + .3), q.z, q.r || 0); }
  for (const o of SLOTS) { const P = s.car.P[o.k]; if (P && !car.parts[o.k]) mountPart(o.k, { cond: P[0], col: P[1] ?? undefined }); else if (!P) strip(o.k); } car.bed.forEach(i => i?.g.removeFromParent()); car.bed = []; s.car.b.forEach((q, i) => q && okT(q.t) && bedPlace(makeItem(q.t, { cond: q.c, col: q.k ?? undefined, fuel: q.f ?? undefined }), i, q.x != null ? [q.x, q.z, q.r] : null)); for (const k in s.car.up || {}) if (Object.hasOwn(UPG, k)) pickup.up[k] = 1; fitUps(); pickup.tint = s.car.tint ?? null; pickup.rim = s.car.rim ?? null; pickPaint(); vehLoad(s.veh); car.fuel = num(s.car.f, 0, car.S.tank); G.pumps = s.pumps || {}; NET.sq = s.sq || {}; day.h = num(s.h, 0, 24);
}
/* --- envoi --- */
function netSend() { asPickup(netSend0); }
function netSend0() {
  const t = performance.now(); NET.log = NET.log.filter(e => t - e.t < 3500); let z = NET.log.reduce((a, e) => a + e.n, 0); while (NET.pend.length) { const n = bytes(JSON.stringify(NET.pend[0])) + 1; if (z + n > 1800 && NET.log.length) break; NET.log.push({ t, n, e: NET.pend.shift() }); z += n; }
  const mine = carMine(), h = pl.held, P = { n: NET.name, c: NET.col, t: NET.tk = (NET.tk + 1) % 1e6, p: [r2(pl.p.x), r2(pl.p.y), r2(pl.p.z), r2(G.driving ? camera.rotation.y : pl.yaw), r2(pl.pit)], w: inv.cur && !h ? WORD.indexOf(inv.cur) : -1, h: h ? packIt(h) : null, d: G.driving && !G.ride ? G.seat : 0, v: vehNet(), o: G.over ? 1 : 0, a: vm.sw > 0 ? 1 : 0, l: NET.log.map(e => e.e), hs: NET.host ? NET.ep : null, k: null, pc: null, z: null, tm: null, rd: null };
  if (mine) { P.k = [r3(car.p.x), r3(car.p.y), r3(car.p.z), ...car.q.toArray().map(r3), r2(car.v.x), r2(car.v.y), r2(car.v.z), r2(car.steer), r2(car.thr), (car.on ? 1 : 0) + (car.lights ? 2 : 0) + (car.brk ? 4 : 0), r2(car.fuel), round(car.temp)]; P.pc = SLOTS.map(s => car.parts[s.k] ? round(car.parts[s.k].cond) : -1); }
  if (NET.host) { P.rd = raiders.size ? raidNet() : null; P.tm = [r3(day.h), round(G.storm), G.kills]; P.z = zombies.filter(q => q.st !== 'dead' || q.t < 1.5).slice(0, 26).map(q => [q.nid, round(q.p.x * 20), round(q.p.y * 20), round(q.p.z * 20), round(q.g.rotation.y % TAU * 50), (q.st === 'idle' ? 0 : q.st === 'dead' ? 2 : 1) + (q.atk > .3 ? 4 : 0), q.kind * 3 + q.gi]); }
  NET.room.presence(P).catch(() => { });
}
/* --- cycle : rôle d'hôte, conducteur, événements, avatars --- */
function netTick(dt) { asPickup(() => netTick0(dt)); }
function netTick0(dt) {
  if (!NET.on || !NET.ready) return; const t = performance.now(), ps = [...NET.pl.values()]; let b = NET.host ? { peer: NET.me, ep: NET.ep } : null; for (const a of ps) if (typeof a.s.hs === 'number' && fresh(a) && (!b || a.s.hs > b.ep || a.s.hs === b.ep && a.peer < b.peer)) b = { peer: a.peer, ep: a.s.hs, a };
  if (b) { NET.lastEp = max(NET.lastEp, b.ep); NET.lost = 0; NET.hostPeer = b.peer; if (NET.host && b.peer !== NET.me) { NET.host = false; NET.guest = true; NET.gap = 1; [...zombies].forEach(freeZombie); NET.lobby.presence({ g: null }).catch(() => { }); } } else { NET.lost += dt; NET.hostPeer = null; const c = ps.filter(a => isPl(a) && fresh(a)).map(a => a.peer).concat(NET.me).sort(); if (NET.lost > 1 && (c[0] === NET.me || NET.lost > 5)) { NET.host = true; NET.ep = NET.lastEp + 1; NET.hostPeer = NET.me; [...zombies].forEach(freeZombie); for (const S of sites.values()) S.up = null; adv(); toast('L’hôte est parti : tu prends le relais'); } }
  // conducteur : en cas de conflit, la plus petite étiquette garde le volant
  const D = ps.filter(a => fresh(a) && a.s.d === 1).map(a => a.peer); if (G.driving && !G.ride && G.seat === 1) D.push(NET.me); D.sort(); NET.drv = D[0] || null; if (G.driving && !G.ride && G.seat === 1 && NET.drv !== NET.me) { G.seat = freeSeat(); uiMode(); }
  for (const [a, n, k, d] of NET.q.splice(0)) { a.done = n; if (n <= (NET.sq[a.peer] || 0) || !Object.hasOwn(NEV, k)) continue; try { NEV[k](a, d); } catch (e) { console.warn('événement ignoré', k, e.message); } }
  if (NET.gap && !NET.host && !NET.rx && NET.hostPeer) { NET.gap = 0; getSnap(12000).then(s => asPickup(() => resync(s))).catch(() => { NET.gap = 1; }); } if (NET.host) NET.gap = 0;
  const h = b?.a; if (h && !NET.host) { const T = h.s.tm; if (Array.isArray(T) && h.tmT !== h.s.t) { h.tmT = h.s.t; if (abs(day.h - num(T[0])) > .02) day.h = num(T[0], 0, 24); G.storm = num(T[1], -80, 1e4); G.kills = num(T[2], 0, 1e6) | 0; } }
  for (const a of ps) if (isPl(a)) avatar(a, dt); if (NET.fuel > .01 && t - NET.fT > 300) { NET.fT = t; ev('f', r2(NET.fuel)); NET.fuel = 0; }
  if (t - NET.tS > 85) { NET.tS = t; netSend(); netSync(); } if ((NET.advT = (NET.advT || 0) - dt) < 0) { NET.advT = 2; adv(); if (NET.guest) store.set('vd-mp-me', { seed: SEED, inv, story, s: [max(20, pl.hp), pl.food, pl.water] }); }
}
function netTargets() { const L = [], me = G.driving ? car.g.position : pl.p, add = (p, drive, over, peer, v) => L.push({ x: p.x, y: p.y, z: p.z, drive, over, peer, vx: v?.x || 0, vz: v?.z || 0 }); if (!(NET.on && G.driving && !G.ride && G.seat > 1 && NET.drv)) add(me, G.driving, G.over, null, G.driving ? car.v : { x: pl.vx, z: pl.vz }); if (NET.on) for (const a of NET.pl.values()) if (isPl(a) && fresh(a) && !(a.s.d > 1 && NET.drv)) { const rv = Array.isArray(a.s.v) && vehicles.get(a.s.v[0]); add(rv ? rv.g.position : a.s.d ? pickup.g.position : a.p, !!a.s.d || !!rv, !!a.s.o, a.peer, rv ? rv.v : a.s.d ? pickup.v : null); } if (!L.length) add(me, G.driving, G.over, null); return L; }
function zStrike(d, Z, tg) { tg.peer ? ev('hit', [tg.peer, d, r2(Z.p.x), r2(Z.p.z)]) : zombieHit(d, Z); }
function runOver(Z, dmg, v) { if (NET.on && !NET.host) { ev('zr', [Z.nid, round(dmg), r2(v.x), r2(v.y), r2(v.z)]); return; } Z.hp -= dmg; if (Z.hp <= 0) killZombie(Z, v); else { Z.p.x += v.x * .05; Z.p.z += v.z * .05; Z.hitT = .6; } }
const freeSeat = () => { const u = [...NET.pl.values()].filter(fresh).map(a => a.s.d); for (let i = NET.drv && NET.drv !== NET.me || u.includes(1) ? 2 : 1; i < 7; i++) if (!u.includes(i)) return i; return 6; };
const SEATS = [, [-.38, 1.44, .12], [.38, 1.44, .12], [-.42, 1.72, 1.15], [.42, 1.72, 1.15], [-.42, 1.72, 1.95], [.42, 1.72, 1.95]];
/* zombies vus par un invité : positions reçues, animation locale */
function zPuppets(dt) {
  const a = NET.pl.get(NET.hostPeer), L = a?.s.z; if (Array.isArray(L) && a.zT !== a.s.t) { a.zT = a.s.t; const on = new Set(); for (const q of L) { if (!Array.isArray(q) || q.length < 7) continue; const [n, x, y, z, w, st, g] = q.map(v => num(v)); on.add(n); let Z = zBy(n); if (!Z) { if (st % 4 === 2) continue; Z = spawnZombie(x / 20, z / 20, null, clamp(floor(g / 3), 0, 2), clamp(g % 3, 0, 2)); Z.nid = n; Z.p.y = y / 20; } Z.to = [x / 20, y / 20, z / 20, w / 50]; if (st % 4 === 2) killZombie(Z, null); else if (Z.st !== 'dead') { Z.st = st % 4 ? 'chase' : 'idle'; if (st > 3 && !(Z.atk > 0)) { Z.atk = 1.25; sfx.groan(Z.p, 1.1); } } } for (let i = zombies.length - 1; i >= 0; i--) { const Z = zombies[i]; if (Z.st !== 'dead' && !on.has(Z.nid)) freeZombie(Z); } }
  for (let i = zombies.length - 1; i >= 0; i--) { const Z = zombies[i]; if (Z.st === 'dead') { zombieUpdate(Z, dt, pl.p); continue; } Z.t += dt; Z.atk = max(0, Z.atk - dt); Z.hitT = max(0, Z.hitT - dt); const T = Z.to, x = Z.p.x, z = Z.p.z, k = 1 - exp(-9 * dt); if (T) { if (hypot(T[0] - x, T[2] - z) > 6) Z.p.set(T[0], T[1], T[2]); else { Z.p.x += (T[0] - x) * k; Z.p.y += (T[1] - Z.p.y) * k; Z.p.z += (T[2] - z) * k; } Z.g.rotation.y += angDiff(Z.g.rotation.y, T[3]) * k; } Z.sp = damp(Z.sp, min(6, hypot(Z.p.x - x, Z.p.z - z) / max(dt, .004)), 8, dt); if ((Z.groan -= dt) < 0) { Z.groan = 4 + random() * 7; sfx.groan(Z.p, .6); } zombieAnim(Z, dt); }
}
/* voiture vue par ceux qui ne la conduisent pas */
function carRemote(dt) {
  const a = NET.pl.get(NET.drv || NET.hostPeer), k = a?.s.k; car.w.set(0, 0, 0); if (!Array.isArray(k) || k.length < 15) return; const n = k.map(v => num(v)), g = min(.35, (performance.now() - a.at) / 1000), T = V(n[0] + n[7] * g, n[1] + n[8] * g, n[2] + n[9] * g); if (car.p.distanceTo(T) > 14) car.p.copy(T); else car.p.addScaledVector(car.v, dt).lerp(T, 1 - exp(-9 * dt)); _iq.set(n[3], n[4], n[5], n[6]); if (_iq.length() > .5) car.q.slerp(_iq.normalize(), 1 - exp(-12 * dt)); car.v.set(n[7], n[8], n[9]);
  car.steer = damp(car.steer, clamp(n[10], -.7, .7), 10, dt); car.thr = clamp(n[11], -1, 1); const was = car.on; car.on = !!(n[12] & 1); if (car.on && !was) sfx.starter(); car.lights = !!(n[12] & 2); car.brk = n[12] & 4 ? 1 : 0; if (NET.fuel < .01) car.fuel = clamp(n[13], 0, car.S.tank); car.temp = n[14]; car.frozen = false; car.settle = 1; const vf = -(car.v.x * sin(car.yaw) + car.v.z * cos(car.yaw)); for (const W of car.wh) { W.gr = 1; W.slip = 0; W.y = .39; W.spin = vf / WR; W.off = abs(car.p.x - roadX(car.p.z)) > 4.2; }
  const C = a.s.pc; if (Array.isArray(C)) SLOTS.forEach((s, i) => { const P = car.parts[s.k]; if (P && C[i] >= 0) P.cond = num(C[i], 0, 100); });
}
/* --- avatars --- */
let avGeo = null, avMat = null; const avRe = {};
function avGeom(i) { avGeo ||= zombieGeo(3); return avRe[i] ||= (() => { const g = avGeo.clone(), C = g.attributes.color, c = new THREE.Color(PCOL[i]); for (let v = 0; v < C.count; v++) { const x = C.getX(v); if (x === C.getY(v) && x === C.getZ(v)) C.setXYZ(v, x * c.r, x * c.g, x * c.b); } return g; })(); }
function avFree(a) { if (!a.g) return; a.g.removeFromParent(); a.m.skeleton.dispose(); a.tag.material.map.dispose(); a.tag.material.dispose(); a.g = null; }
function avBuild(a) {
  const i = num(a.s.c, 0, 99) % 6; avMat ||= patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), 'avatar', { frag: 'diffuseColor.rgb*=.86+.16*wn3(vO*70.)+.1*wn3(vO*190.);' }); const { m, B } = rigged(avGeom(i), avMat); a.m = m; a.B = B; a.g = new THREE.Group(); a.g.rotation.order = 'YXZ'; a.g.add(m);
  const tx = canvasTex(256, 64, g => { g.font = '800 34px Overpass,Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 7; g.strokeStyle = 'rgba(30,15,6,.85)'; g.strokeText(a.name, 128, 34); g.fillStyle = '#fff4de'; g.fillText(a.name, 128, 34); }); a.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthWrite: false, fog: false, sizeAttenuation: true })); a.tag.scale.set(1.2, .3, 1); a.tag.position.y = 2.02; a.g.add(a.tag); a.wm = {}; scene.add(a.g); a.p.set(num(a.s.p[0]), num(a.s.p[1]), num(a.s.p[2])); a.yaw = num(a.s.p[3]); a.ph = 0; toast(a.name + ' est dans la partie');
}
function avatar(a, dt) {
  if (!a.g || a.tn !== a.name) { if (a.g) avFree(a); a.tn = a.name; avBuild(a); } const s = a.s, B = a.B, T = s.p.map(v => num(v)), k = 1 - exp(-11 * dt), x = a.p.x, z = a.p.z, rv = vehRecv(a), seat = rv ? rv.D.seat : SEATS[s.d]; if (hypot(T[0] - x, T[2] - z) > 9) a.p.set(T[0], T[1], T[2]); else { a.p.x += (T[0] - x) * k; a.p.y += (T[1] - a.p.y) * k; a.p.z += (T[2] - z) * k; } a.yaw += angDiff(a.yaw, T[3]) * k; a.sp = damp(a.sp || 0, seat ? 0 : min(7, hypot(a.p.x - x, a.p.z - z) / max(dt, .004)), 9, dt); const w = clamp(a.sp / 2), run = clamp((a.sp - 3.4) / 2), ph = a.ph += dt * (1.5 + a.sp * 2), S = sin(ph), C = cos(ph); a.dead = damp(a.dead || 0, s.o ? 1 : 0, 5, dt);
  for (const b in B) B[b].rotation.set(0, 0, 0); const wi = Number.isInteger(s.w) ? WORD[s.w] : null, arm = seat || s.o ? 0 : s.h ? 1 : wi && wi !== 'pied' ? 1 : 0; a.arm = damp(a.arm || 0, arm, 9, dt); const A = a.arm, pit = clamp(T[4], -1.2, 1.2); a.sw = s.a ? min(1, (a.sw || 0) + dt * 6) : max(0, (a.sw || 0) - dt * 4);
  B.hip.position.y = .95 + abs(C) * .03 * w; B.hip.rotation.set(-run * .14, S * .08 * w, 0); B.chest.rotation.set(-.03 + pit * .35 * A, -S * .1 * w, 0); B.head.rotation.set(pit * .5, 0, 0); B.thL.rotation.x = S * (.5 + run * .3) * w; B.thR.rotation.x = -S * (.5 + run * .3) * w; B.shL.rotation.x = -max(0, -C * .8 + .1) * w * (1 + run * .6); B.shR.rotation.x = -max(0, C * .8 + .1) * w * (1 + run * .6);
  B.uaL.rotation.set(-S * .45 * w * (1 - A) + A * 1.05, 0, .58 - A * .1); B.uaR.rotation.set(S * .45 * w * (1 - A) + A * 1.0 + (wi === 'pied' && !seat ? .5 + a.sw * 1.7 : 0), 0, -.58 + A * .1); B.faL.rotation.set(.2 + A * .5, 0, A * -.55); B.faR.rotation.set(.2 + A * .45 + (wi === 'pied' && !seat ? .6 : 0), 0, A * .45);
  if (rv) { for (const n in B) B[n].rotation.set(0, 0, 0); const R0 = rider, C0 = G.cam; rider = { g: { position: V(), set visible(_) { } }, B }; G.cam = 1; riderPose(rv, G.t); rider = R0; G.cam = C0; a.g.position.copy(V(seat[0], seat[1] - .95, seat[2]).applyMatrix4(rv.b.matrixWorld)); a.g.quaternion.copy(rv.q); a.p.copy(rv.g.position); }
  else if (seat) { const c = s.d < 3; B.thL.rotation.set(1.42, 0, .06); B.thR.rotation.set(1.42, 0, -.06); B.shL.rotation.x = B.shR.rotation.x = c ? -1.15 : -.35; if (s.d === 1) { B.uaL.rotation.set(1.0, 0, .5); B.uaR.rotation.set(1.0, 0, -.5); B.faL.rotation.x = B.faR.rotation.x = .35; } B.head.rotation.y = clamp(angDiff(car.yaw, T[3]), -1.1, 1.1); a.g.position.copy(cw(seat[0], c ? -.06 : -.08, c ? .2 : seat[2] + .1)); a.g.quaternion.copy(car.q); a.p.copy(car.g.position); }
  else { a.g.position.copy(a.p); a.g.rotation.set(a.dead * PI / 2, a.yaw, 0, 'YXZ'); a.g.position.y += a.dead * .13; }
  for (const n of WORD) { const v = !seat && !s.o && !s.h && wi === n; if (v && !a.wm[n]) { const o = a.wm[n] = new THREE.Group(); o.add(modelMesh(n)); a.g.add(o); } if (a.wm[n]) { a.wm[n].visible = v; if (n === 'pied') { a.wm[n].position.set(.3, 1.22 + a.sw * .3, -.36 - a.sw * .1); a.wm[n].rotation.set(1.1 - a.sw * 1.5, 0, 0); } else { a.wm[n].position.set(.1, 1.32 + pit * .4, n === 'pistolet' ? -.52 : -.32); a.wm[n].rotation.set(pit, 0, 0); } } }
  const hk = Array.isArray(s.h) && okT(s.h[0]) ? s.h[0] + s.h[2] : ''; if (a.hk !== hk) { a.hk = hk; a.hm?.removeFromParent(); a.hm = null; if (hk) { const it = unpackIt(s.h); a.hm = it.g; const r = { porteG: [0, PI / 2], porteD: [0, -PI / 2], capot: [1.15, 0], roue: [0, PI / 2] }[it.t] || [0, 0]; it.g.rotation.set(r[0], r[1], 0, 'YXZ'); it.g.position.set(0, 1.08, -.42 - it.sz * .5); a.g.add(it.g); } }
  if (a.fl > 0) { a.fl -= dt; if (a.fl <= 0 || !a.fd) { a.fd = a.fl > 0; } if (random() < .7) { const q = V(.1, 1.36, -1).applyMatrix4(a.g.matrixWorld); puff(q.x, q.y, q.z, { c: [6, 3, 1], s: .28, a: .9, l: .08, g: .4 }); } }
}
/* --- messages --- */
function openChat() { if (!NET.on || G.menu) return; for (const k in K) K[k] = 0; IN.mx = IN.my = 0; IN.fire = false; $('chatbar').hidden = false; document.exitPointerLock?.(); $('chat-in').focus(); }
function closeChat() { $('chatbar').hidden = true; $('chat-in').blur(); }
