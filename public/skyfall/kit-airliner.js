// Skyfall add-on kit: a parametric airliner model. Aircraft files describe a type by its dimensions (fuselage length,
// width and height, an upper-deck hump or a double-deck oval, the wing planform with its kink and winglet style,
// engines, tail, gear legs and window rows) and get a detailed model built from the shared CAD kit: lofted fuselage
// with painted livery, panel normal maps and windows, NACA wing with flaps, ailerons and spoilers on their hinge lines,
// nacelles with spinning fans, bogie gear that retracts, and all the light anchors the simulator needs.
// Render body frame: +X right, +Y up, -Z forward; stations d are metres aft of the nose, the CG at d = cg.
(function () {
  'use strict';
  const reg = window.SkyfallAddons = window.SkyfallAddons || {}; reg.kits = reg.kits || {};
  reg.kits.airliner = P => function build(K) {
    const { THREE, ModelKit: Km, SkinKit, canvasTex, bodyCanvas, sideText, srgb, lerp, DEG, mulberry32 } = K;
    const M = this.mats, LV = this.liv, cg = P.cg, L = P.L, R = P.R, H = P.H || P.R, V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const navy = LV.c1 || '#16233f', amber = LV.c2 || '#ffb547';
    // ---------------- fuselage stations: ogive nose, barrel, upswept tail cone (+ optional hump) ----------------
    const noseL = P.noseL || R * 2.7, tailS = P.tailStart || L - R * 4.4, up = P.tailUp || R * 0.6, st = [];
    for (const f of [0, 0.04, 0.12, 0.26, 0.45, 0.68, 0.88, 1]) { const k = Math.sqrt(1 - (1 - f) * (1 - f)); st.push([f * noseL, -(1 - k) * R * 0.32, R * k, H * k, H * k * 0.97, 2]); }
    const barrel = [noseL + R * 0.6, noseL + R * 1.6]; for (let d = noseL + R * 3; d < tailS - 1; d += Math.max(3, (tailS - noseL) / 6)) barrel.push(d); barrel.push(tailS);
    for (const d of barrel) st.push([d, 0, R, H, H * 0.985, 2.02]);
    for (const f of [0.22, 0.45, 0.68, 0.86, 1]) { const d = tailS + f * (L - tailS), k = 1 - f; st.push([d, Math.pow(f, 1.4) * up, R * (0.08 + 0.92 * Math.pow(k, 0.85)), H * (0.08 + 0.92 * Math.pow(k, 0.75)), H * (0.06 + 0.94 * Math.pow(k, 1.5)), 2]); }
    st.sort((a, b) => a[0] - b[0]);
    if (P.hump) { const h = P.hump; for (const s of st) { const d = s[0]; const w = d < h.d0 ? 0 : d < h.d0 + h.rise ? Math.sin((d - h.d0) / h.rise * Math.PI / 2) : d < h.d1 ? 1 : d < h.d1 + h.fall ? 1 - (d - h.d1) / h.fall : 0; s[3] += h.h * w; s[1] += h.h * w * 0.08; } }
    // ---------------- livery ----------------
    const rows = P.windows || [{ from: 7, to: L - 8, pitch: 0.53, v: 0.205 }];
    const doorList = P.doors || [];
    const liv = bodyCanvas(4096, 1024, (c, W, Hh) => {
      const X = d => d / L * W;
      c.fillStyle = '#f5f5f3'; c.fillRect(0, 0, W, Hh);
      for (const [y0, y1] of [[0.37, 0.5], [0.63, 0.5]]) { const g = c.createLinearGradient(0, Hh * y0, 0, Hh * y1); g.addColorStop(0, '#f5f5f3'); g.addColorStop(0.4, '#ccd0d4'); g.addColorStop(1, '#c2c6ca'); c.fillStyle = g; c.fillRect(0, Math.min(Hh * y0, Hh * y1), W, Math.abs(Hh * (y1 - y0))); }
      for (const s of [1, -1]) {
        const yc = a => Hh * (s > 0 ? a : 1 - a);
        // house sweep: navy belly band rising into the tail, amber pinstripe
        c.fillStyle = navy; c.beginPath(); c.moveTo(X(noseL * 0.6), yc(0.405)); c.bezierCurveTo(X(L * 0.3), yc(0.405), X(L * 0.62), yc(0.38), X(L), yc(0.12)); c.lineTo(X(L), yc(0.5)); c.lineTo(X(noseL * 0.6), yc(0.5)); c.closePath(); c.fill();
        c.fillStyle = amber; c.beginPath(); c.moveTo(X(noseL * 0.8), yc(0.396)); c.bezierCurveTo(X(L * 0.32), yc(0.395), X(L * 0.64), yc(0.365), X(L), yc(0.095)); c.lineTo(X(L), yc(0.107)); c.bezierCurveTo(X(L * 0.64), yc(0.377), X(L * 0.32), yc(0.405), X(noseL * 0.8), yc(0.405)); c.closePath(); c.fill();
        c.fillStyle = '#0d141b';
        const cw = P.cockpitWin || [noseL * 0.62, noseL * 0.98, 0.08, 0.155];
        { const [d0, d1, a0, a1] = cw, m = (d0 + d1) / 2; for (const [p, q] of [[d0, m - 0.05], [m + 0.05, d1]]) { c.beginPath(); c.moveTo(X(p), yc(a1)); c.lineTo(X(p) + 6, yc(a0)); c.lineTo(X(q), yc(a0) + (s > 0 ? -2 : 2)); c.lineTo(X(q), yc(a1)); c.closePath(); c.fill(); } }
        for (const r of rows) for (let d = r.from; d < r.to; d += r.pitch) { if (doorList.some(x => Math.abs(d - x - 0.5) < 0.75)) continue; c.beginPath(); c.ellipse(X(d), yc(r.v), r.rx || 6.5, r.ry || 12.5, 0, 0, Math.PI * 2); c.fill(); }
        c.strokeStyle = 'rgba(40,46,52,0.55)'; c.lineWidth = 2;
        for (const d of doorList) { const v0 = P.doorV || 0.12; c.beginPath(); c.roundRect ? c.roundRect(X(d), yc(s > 0 ? v0 : v0 + 0.17), X(1.05), Hh * 0.17, 10) : c.rect(X(d), yc(s > 0 ? v0 : v0 + 0.17), X(1.05), Hh * 0.17); c.stroke(); }
        sideText(c, LV.name, X(P.titleD || L * 0.3), yc(P.titleV || 0.135), P.titleSize || 130, s, navy, '700 ' + (P.titleSize || 130) + 'px "Saira Semi Condensed", Arial');
        if (P.sub) sideText(c, P.sub, X(P.subD || noseL * 1.6), yc(P.subV || 0.29), 32, s, '#8a94a0', '600 32px "Saira Semi Condensed", Arial');
        sideText(c, P.reg || 'SF-' + P.code, X(L * 0.88), yc(0.3), 30, s, '#f5f5f3', '700 30px "B612", Arial');
      }
      { const r = mulberry32(P.code.length * 97); for (let d = 1; d < L - 1; d += 2.3) for (const [a0, a1] of [[0.06, 0.17], [0.17, 0.3], [0.7, 0.83], [0.83, 0.94]]) { const t = (r() - 0.5) * 0.04; c.fillStyle = t > 0 ? 'rgba(255,255,255,' + t + ')' : 'rgba(0,0,0,' + (-t) + ')'; c.fillRect(X(d), Hh * a0, X(2.3), Hh * (a1 - a0)); } }
      { const g = c.createLinearGradient(X(L - 2.5), 0, X(L), 0); g.addColorStop(0, 'rgba(25,22,20,0)'); g.addColorStop(1, 'rgba(25,22,20,0.7)'); c.fillStyle = g; c.fillRect(X(L - 2.5), 0, X(2.5), Hh); }
      c.strokeStyle = 'rgba(0,0,0,0.1)'; c.lineWidth = 1.5;
      for (let d = 1; d < L; d += 3.4) { c.beginPath(); c.moveTo(X(d), 0); c.lineTo(X(d), Hh); c.stroke(); }
      for (const a of [0.08, 0.31, 0.46, 0.54, 0.69, 0.92]) { c.beginPath(); c.moveTo(0, Hh * a); c.lineTo(W, Hh * a); c.stroke(); }
    });
    const winA = []; for (const r of rows) for (let d = r.from; d < r.to; d += r.pitch) { if (doorList.some(x => Math.abs(d - x - 0.5) < 0.75)) continue; winA.push([d, r.v, (r.rx || 6.5) * 0.5, (r.ry || 12.5) * 0.5], [d, 1 - r.v, (r.rx || 6.5) * 0.5, (r.ry || 12.5) * 0.5]); }
    const frA = []; for (let d = 1; d < L - 1; d += 1.7) frA.push(d);
    const fsk = SkinKit.body(P.code, { L, frames: frA, seams: [0.08, 0.19, 0.31, 0.46, 0.54, 0.69, 0.81, 0.92], rivet: 0.11, rough: [0.28, 0.08], windows: winA,
      doors: doorList.flatMap(d => [[d, 1.05, P.doorV || 0.12, (P.doorV || 0.12) + 0.17], [d, 1.05, 1 - (P.doorV || 0.12) - 0.17, 1 - (P.doorV || 0.12)]]) });
    const bm = this.paint(liv, { roughness: 1, roughnessMap: fsk.roughnessMap, normalMap: fsk.normalMap, normalScale: new THREE.Vector2(0.45, 0.45), clearcoat: 0.75 });
    const fus = this.add(new THREE.Mesh(Km.body(st, cg, 72, 4), bm)); fus.userData.fuselage = true;
    // antennas (VHF, ATC/TCAS, GPS) on the crown and belly, air-data probes beside the nose: placed on the skin
    { const at = d => { let i = 1; while (i < st.length - 1 && st[i][0] < d) i++; const a = st[i - 1], b = st[i], t = Math.max(0, Math.min(1, (d - a[0]) / ((b[0] - a[0]) || 1))), l = k => a[k] + (b[k] - a[k]) * t; return { top: l(1) + l(3), bot: l(1) - l(4), hw: l(2), cy: l(1) }; };
      const am = new THREE.MeshStandardMaterial({ color: srgb(0xe6e7e8), roughness: 0.45, metalness: 0.1 }), k = Math.max(0.8, R / 1.9);
      const list = [[L * 0.24, 0.5, 0.6, 0], [L * 0.6, 0.36, 0.5, 0], [noseL * 1.5, 0.12, 0.35, 0], [L * 0.2, 0.5, 0.6, 1], [L * 0.63, 0.36, 0.45, 1], [noseL * 1.2, 0.18, 0.22, 1]]
        .map(([d, h, c, dn]) => { const s = at(d); return [0, dn ? s.bot + 0.03 : s.top - 0.03, d - cg, h * k, c * k, dn]; });
      this.add(new THREE.Mesh(Km.antennas(list), am));
      const ps = at(noseL * 0.42);
      for (const s of [1, -1]) for (const dy of [-0.32, 0.05]) { const p = new THREE.Group(), y = ps.cy + dy * H, x = ps.hw * Math.sqrt(Math.max(0, 1 - dy * dy)) - 0.02; p.position.set(s * x, y, noseL * 0.42 - cg); p.add(Km.strut(V3(0, 0, 0), V3(s * 0.12, 0, -0.04), 0.02, M.metal)); p.add(Km.strut(V3(s * 0.12, 0, -0.04), V3(s * 0.12, 0, -0.24), 0.013, M.metal)); this.add(p); } }
    if (P.fairing) { const f = P.fairing, bf = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 14), bm); bf.scale.set(f.w, f.h, f.l); bf.position.set(0, f.y, f.d - cg); this.add(bf); }
    // ---------------- wing ----------------
    const Wg = P.wing, tl = Math.tan(Wg.sweep * DEG), dh = Math.tan((Wg.dihedral || 5) * DEG);
    const S0 = { y: Wg.y0, d: Wg.d0, c: Wg.c0, z: Wg.z, tw: 3, t: 0.15 };
    const S1 = { y: Wg.y1, d: Wg.d0 + (Wg.y1 - Wg.y0) * tl, c: Wg.c1, z: Wg.z + (Wg.y1 - Wg.y0) * dh, tw: 1.5, t: 0.125 };
    const S2 = { y: Wg.y2, d: S1.d + (Wg.y2 - Wg.y1) * tl, c: Wg.c2, z: S1.z + (Wg.y2 - Wg.y1) * dh + (Wg.flex || 0), tw: -1.5, t: 0.1 };
    const flex = (A, B, u) => ({ y: lerp(A.y, B.y, u), d: lerp(A.d, B.d, u), c: lerp(A.c, B.c, u), z: lerp(A.z, B.z, u) + (A === S1 ? (Wg.flex || 0) * (u * u - u) : 0), tw: lerp(A.tw, B.tw, u), t: lerp(A.t, B.t, u) });
    const af = { t: 0.13, m: 0.024, p: 0.45, n: 16 }, fx = 0.74, ax = 0.76;
    const fo0 = flex(S1, S2, 0.03), fo1 = flex(S1, S2, 0.55), ai0 = flex(S1, S2, 0.58), ai1 = flex(S1, S2, 0.94);
    const span = S2.y + 2.5, dmin = Wg.d0 - 0.5, dmax = S2.d + S2.c + 3;
    const wparts = [Km.panel(S0, S1, 0, fx, cg, af), Km.panel(S1, fo0, 0, 1, cg, af), Km.panel(fo0, fo1, 0, fx, cg, af), Km.panel(fo1, ai0, 0, 1, cg, af), Km.panel(ai0, ai1, 0, ax, cg, af), Km.panel(ai1, S2, 0, 1, cg, Object.assign({ caps: [1] }, af))];
    let tip = S2;
    if (Wg.tip === 'raked') { const S3 = { y: S2.y + Wg.tipLen, d: S2.d + Wg.tipLen * Math.tan(56 * DEG), c: S2.c * 0.33, z: S2.z + Wg.tipLen * 0.17, tw: -1.5, t: 0.09 }; wparts.push(Km.panel(S2, S3, 0, 1, cg, Object.assign({ caps: [1] }, af))); tip = S3; }
    const wsk = SkinKit.wing(P.code + 'w', [{ y: 0, d: Wg.d0, c: Wg.c0 }, S0, S1, S2], { span, dmin, dmax, base: '#d9dce0', le: [0.1, '#b9bec4'], spars: [0.15, 0.62], ribs: 0.7, rough: [0.38, 0.1], walk: [S0.y + 0.3, S0.y + 5.5, 0.3, 0.62], caps: [[S0.y + 3, 0.35], [S1.y + 3, 0.4]], grime: true, bump: 2.4 });
    const wingS = SkinKit.wingMat(wsk, { metalness: 0.15, clearcoat: 0.3 }), flapM = SkinKit.wingMat(wsk, { color: srgb(0xeeeeee), metalness: 0.12, clearcoat: 0.2 });
    const wR = SkinKit.planarUV(Km.merge(wparts), span, dmin, dmax, cg); this.add(new THREE.Mesh(wR, wingS)); this.add(new THREE.Mesh(Km.mirror(wR), wingS));
    const accent = new THREE.MeshPhysicalMaterial({ color: srgb(parseInt(navy.slice(1), 16)), roughness: 0.35, clearcoat: 0.6 });
    if (Wg.tip === 'blended' || Wg.tip === 'canted') { // blended (737) / canted (747-400) winglet rising from the tip
      const k = Wg.tip === 'blended' ? 1 : 0.7, h = Wg.tipH || 2.4;
      const A = { vert: true, y: tip.z + 0.05, d: tip.d + 0.05, c: tip.c * 0.95, x: tip.y + 0.02, t: 0.09 }, B = { vert: true, y: tip.z + h, d: tip.d + h * 0.75 * k + 0.6, c: tip.c * 0.4, x: tip.y + h * (Wg.tip === 'canted' ? 0.45 : 0.25), t: 0.08 };
      const g = Km.panel(A, B, 0, 1, cg, { t: 0.09, caps: [0, 1] }); this.add(new THREE.Mesh(g, accent)); this.add(new THREE.Mesh(Km.mirror(g), accent));
    } else if (Wg.tip === 'fence') { // A380 wingtip fence: up and down
      for (const sgn of [1, -1]) { const A = { vert: true, y: tip.z, d: tip.d - 0.2, c: tip.c * 1.05, x: tip.y + 0.02, t: 0.07 }, B = { vert: true, y: tip.z + sgn * 1.25, d: tip.d + 0.9, c: tip.c * 0.45, x: tip.y + 0.04, t: 0.06 }; const g = Km.panel(sgn > 0 ? A : B, sgn > 0 ? B : A, 0, 1, cg, { t: 0.07, caps: [0, 1] }); this.add(new THREE.Mesh(g, accent)); this.add(new THREE.Mesh(Km.mirror(g), accent)); }
    }
    const surf = (Aa, Bb, f0, side, mat, opt) => {
      let g = Km.panel(Aa, Bb, f0, 1, cg, Object.assign({ caps: [0, 1] }, af, opt || {})); if (mat === flapM) SkinKit.planarUV(g, span, dmin, dmax, cg);
      const hA = Km.place(Aa, f0, 0, cg, V3()), hB = Km.place(Bb, f0, 0, cg, V3());
      if (side < 0) { g = Km.mirror(g); hA.x *= -1; hB.x *= -1; }
      return Km.hinged(g, hA, hB, this.root, mat);
    };
    this.parts.flapR = [surf(S0, S1, fx, 1, flapM), surf(fo0, fo1, fx, 1, flapM)]; this.parts.flapL = [surf(S0, S1, fx, -1, flapM), surf(fo0, fo1, fx, -1, flapM)];
    this.parts.ailR = surf(ai0, ai1, ax, 1, flapM); this.parts.ailL = surf(ai0, ai1, ax, -1, flapM);
    this.flapMax = (P.flapMax || 35) * DEG; this.parts.spoilers = [];
    const spM = new THREE.MeshStandardMaterial({ color: srgb(0xc8cbcf), roughness: 0.5, metalness: 0.2 });
    for (const s of [1, -1]) for (let k = 0; k < (P.spoilers || 5); k++) {
      const u0 = 0.05 + k * (0.5 / (P.spoilers || 5)), u1 = u0 + 0.45 / (P.spoilers || 5), Aa = flex(S1, S2, u0), Bb = flex(S1, S2, u1), upY = (S, x) => Km.naca(x, S.t, 0.024, 0.45)[0] + 0.004;
      const pA = Km.place(Aa, 0.6, upY(Aa, 0.6), cg, V3()), pB = Km.place(Bb, 0.6, upY(Bb, 0.6), cg, V3()), qA = Km.place(Aa, 0.735, upY(Aa, 0.735), cg, V3()), qB = Km.place(Bb, 0.735, upY(Bb, 0.735), cg, V3());
      if (s < 0) for (const v of [pA, pB, qA, qB]) v.x *= -1;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([pA.x, pA.y, pA.z, pB.x, pB.y, pB.z, qA.x, qA.y, qA.z, qB.x, qB.y, qB.z], 3)); g.setIndex(s > 0 ? [0, 2, 1, 1, 2, 3] : [0, 1, 2, 1, 3, 2]); g.computeVertexNormals();
      const h = Km.hinged(g, pA, pB, this.root, spM); h.mesh.material.side = THREE.DoubleSide; this.parts.spoilers.push({ h, s });
    }
    for (const s of [1, -1]) for (const u of [0.18, 0.45, 0.72]) { const Aa = u < 0.3 ? flex(S0, S1, u * 2.6) : flex(fo0, fo1, (u - 0.3) * 1.6), p = Km.place(Aa, 0.8, -0.08, cg, V3()); const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), spM); m.scale.set(R * 0.06, R * 0.09, Aa.c * 0.42); m.position.set(p.x * s, p.y - R * 0.04, p.z + 0.25); this.add(m); }
    // ---------------- tail ----------------
    const Tl = P.tail, tailM = new THREE.MeshPhysicalMaterial({ color: srgb(0xe9eaeb), roughness: 0.36, clearcoat: 0.5, metalness: 0.08 });
    const HS0 = { y: Tl.hs.y0, d: Tl.hs.d0, c: Tl.hs.c0, z: Tl.hs.z, t: 0.1 }, HS1 = { y: Tl.hs.y1, d: Tl.hs.d0 + (Tl.hs.y1 - Tl.hs.y0) * Math.tan((Tl.hs.sweep || 36) * DEG), c: Tl.hs.c1, z: Tl.hs.z + (Tl.hs.y1 - Tl.hs.y0) * Math.tan(7 * DEG), t: 0.09 };
    const hsR = Km.panel(HS0, HS1, 0, 0.7, cg, { t: 0.1, caps: [1] }); this.add(new THREE.Mesh(hsR, tailM)); this.add(new THREE.Mesh(Km.mirror(hsR), tailM));
    this.parts.elev = [surf(HS0, HS1, 0.7, 1, tailM, { t: 0.1 }), surf(HS0, HS1, 0.7, -1, tailM, { t: 0.1 })];
    const VF0 = { vert: true, y: Tl.vf.y0, d: Tl.vf.d0, c: Tl.vf.c0, t: 0.11 }, VF1 = { vert: true, y: Tl.vf.y0 + Tl.vf.h, d: Tl.vf.d0 + Tl.vf.h * Math.tan((Tl.vf.sweep || 40) * DEG), c: Tl.vf.c1, t: 0.1 };
    const finTex = canvasTex(1024, 1024, (c, w, h) => {
      if (this.liv.name === 'SKYFALL') { c.fillStyle = navy; c.fillRect(0, 0, w, h); K.Brand.fin(c, w, h, VF0, VF1); return; }
      c.scale(w / 512, h / 512); w = h = 512;
      c.fillStyle = navy; c.fillRect(0, 0, w, h);
      c.fillStyle = amber; c.beginPath(); c.moveTo(0, h * 0.9); c.bezierCurveTo(w * 0.3, h * 0.7, w * 0.62, h * 0.35, w, h * 0.04); c.lineTo(w, h * 0.13); c.bezierCurveTo(w * 0.62, h * 0.45, w * 0.3, h * 0.78, 0, h * 0.98); c.closePath(); c.fill();
      c.strokeStyle = '#f4f4f2'; c.lineWidth = 15; c.beginPath(); c.arc(w * 0.48, h * 0.46, w * 0.16, 0, Math.PI * 2); c.stroke();
      c.fillStyle = '#f4f4f2'; c.beginPath(); c.moveTo(w * 0.35, h * 0.54); c.lineTo(w * 0.66, h * 0.34); c.lineTo(w * 0.44, h * 0.44); c.closePath(); c.fill();
    }, { flipY: false });
    const fM = new THREE.MeshPhysicalMaterial({ map: finTex, roughness: 0.3, clearcoat: 0.75 });
    this.add(new THREE.Mesh(Km.panel(VF0, VF1, 0, 0.7, cg, { t: 0.11, caps: [1], span: 10 }), fM));
    this.parts.rudder = Km.hinged(Km.panel(VF0, VF1, 0.7, 1, cg, { t: 0.11, caps: [0, 1], span: 10 }), Km.place(VF0, 0.7, 0, cg, V3()), Km.place(VF1, 0.7, 0, cg, V3()), this.root, fM);
    // ---------------- engines ----------------
    const nacM = new THREE.MeshPhysicalMaterial({ color: srgb(P.nacelle === 'navy' ? parseInt(navy.slice(1), 16) : 0xeceeef), roughness: 0.3, clearcoat: 0.7, metalness: 0.1 });
    const lipM = new THREE.MeshStandardMaterial({ color: srgb(0xd4d7da), metalness: 0.95, roughness: 0.18 }), fanM = new THREE.MeshStandardMaterial({ color: srgb(0x1b1d20), metalness: 0.7, roughness: 0.35 });
    const coreM = new THREE.MeshStandardMaterial({ color: srgb(0x8e9398), metalness: 0.8, roughness: 0.4 }), fanMD = new THREE.MeshStandardMaterial({ color: srgb(0x2a2d31), metalness: 0.85, roughness: 0.28, side: THREE.DoubleSide });
    const swirl = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#1d2024'; c.fillRect(0, 0, w, h); c.strokeStyle = '#f2f2f2'; c.lineWidth = 22; for (const o of [-w, 0, w]) { c.beginPath(); c.moveTo(o, h); c.bezierCurveTo(o + w * 0.25, h * 0.6, o + w * 0.55, h * 0.3, o + w * 0.9, 0); c.stroke(); } });
    this.fans = [];
    for (const E of P.engines) for (const s of [1, -1]) {
      const r = E.r, len = E.len, eg = new THREE.Group(); eg.position.set(E.y * s, E.z, E.d - cg); this.add(eg);
      const flat = E.flat ? 0.88 : 1; // 737: flattened bottom of the CFM56 nacelle
      const nac = new THREE.Mesh(Km.lathe([[r * 0.86, 0.0], [r * 0.97, len * 0.07], [r * 1.02, len * 0.25], [r * 1.0, len * 0.6], [r * 0.9, len * 0.85], [r * 0.75, len]], 44), nacM); nac.scale.y = flat; eg.add(nac);
      const lip = new THREE.Mesh(Km.lathe([[r * 0.83, 0.02], [r * 0.89, -0.03], [r * 0.94, 0.07], [r * 0.86, 0.0]], 44), lipM); lip.scale.y = flat; eg.add(lip);
      eg.add(new THREE.Mesh(Km.lathe([[r * 0.84, 0.02], [r * 0.8, len * 0.17]], 44), new THREE.MeshStandardMaterial({ color: srgb(0x9aa0a6), metalness: 0.8, roughness: 0.35, side: THREE.BackSide })));
      const fan = new THREE.Group(); fan.position.z = len * 0.17; eg.add(fan); this.fans.push(fan);
      fan.add(new THREE.Mesh(Km.fan(r * 0.78, E.blades || 22, r * 0.25), fanMD));
      fan.add(new THREE.Mesh(Km.lathe([[0.001, -r * 0.3], [r * 0.1, -r * 0.22], [r * 0.23, 0.0], [r * 0.26, r * 0.07]], 24), new THREE.MeshStandardMaterial({ map: swirl, metalness: 0.5, roughness: 0.3 })));
      eg.add(new THREE.Mesh(Km.lathe([[r * 0.7, len * 0.98], [r * 0.55, len * 1.15], [r * 0.4, len * 1.28]], 32), coreM));
      eg.add(new THREE.Mesh(Km.lathe([[r * 0.3, len * 1.24], [r * 0.18, len * 1.38], [0.02, len * 1.48]], 24), new THREE.MeshStandardMaterial({ color: srgb(0x6f655c), metalness: 0.7, roughness: 0.5 })));
      const ring = new THREE.Mesh(new THREE.CircleGeometry(r * 0.74, 40), new THREE.MeshBasicMaterial({ color: 0x050505 })); ring.position.z = len * 0.99; ring.rotation.y = Math.PI; eg.add(ring);
      const pyH = E.pylonH || r * 0.9; eg.add(new THREE.Mesh(Km.pylon({ z0: len * 0.12, z1: len * 1.2, y: r * 0.72 + pyH * 0.38, h: pyH, w: r * 0.24, rise: len * 0.06 }), wingS));
      this.exhaust.push(V3(E.y * s, E.z, E.d - cg + len * 1.45));
    }
    // ---------------- landing gear: nose pair, main legs with bogies ----------------
    const G = P.gear, gh = P.gearHeight;
    const legs = { L: [], R: [] }, wheels = { L: [], R: [] };
    for (const leg of G.mains) for (const s of [1, -1]) {
      const piv = new THREE.Group(); piv.position.set(leg.y * s, leg.top, leg.d - cg); this.add(piv);
      const wy = -gh - leg.top + leg.r, strut = Math.abs(wy);
      piv.add(Km.strut(V3(0, 0, 0), V3(0, wy + 0.1, 0), Math.max(0.1, leg.r * 0.3), M.strut));
      piv.add(Km.strut(V3(0, wy * 0.45, 0), V3(-leg.r * 2 * s, -0.2, 0.1), Math.max(0.05, leg.r * 0.12), M.strut));
      const n = leg.axles || 2, pitch = leg.r * 2.35; if (n > 1) piv.add(Km.strut(V3(0, wy, -(pitch * (n - 1) / 2 + 0.25)), V3(0, wy, pitch * (n - 1) / 2 + 0.25), 0.12, M.strut));
      for (let a = 0; a < n; a++) piv.add(Km.strut(V3(-leg.r * 0.9, wy, (a - (n - 1) / 2) * pitch), V3(leg.r * 0.9, wy, (a - (n - 1) / 2) * pitch), 0.07, M.strut));
      for (let a = 0; a < n; a++) for (const o of [-1, 1]) { const w = Km.wheel(leg.r, leg.r * 0.68, M.hub, M.tyre); w.position.set(o * leg.r * 0.9, wy, (a - (n - 1) / 2) * pitch); piv.add(w); wheels[s > 0 ? 'R' : 'L'].push(w); }
      if (!leg.body) { const door = new THREE.Mesh(new THREE.BoxGeometry(0.06, strut * 0.7, leg.r * 2), wingS); door.position.set(0.32 * s, wy * 0.45, -0.3); piv.add(door); }
      piv.userData = { s, body: !!leg.body, strut }; legs[s > 0 ? 'R' : 'L'].push(piv);
    }
    const ng = new THREE.Group(); ng.position.set(0, G.nose.top, G.nose.d - cg); this.add(ng);
    const nwy = -gh - G.nose.top + G.nose.r; ng.add(Km.strut(V3(0, 0, 0), V3(0, nwy, 0), Math.max(0.07, G.nose.r * 0.22), M.strut));
    const nws = []; for (const o of [-1, 1]) { const w = Km.wheel(G.nose.r, G.nose.r * 0.6, M.hub, M.tyre); w.position.set(o * G.nose.r * 0.62, nwy, 0); ng.add(w); nws.push(w); }
    this.parts.gearN = ng; this.parts.gearL = legs.L[0]; this.parts.gearR = legs.R[0];
    this.wheelSets = [{ w: nws }, { w: wheels.L }, { w: wheels.R }]; this.wheelR = [G.nose.r, G.mains[0].r, G.mains[0].r];
    this.customGear = g => {
      const upk = 1 - g; ng.rotation.x = upk * 1.62; ng.visible = g > 0.03;
      for (const p of [...legs.L, ...legs.R]) { if (p.userData.body) p.rotation.x = -upk * 1.5; else p.rotation.z = -upk * 1.5 * p.userData.s; p.visible = g > 0.03; }
    };
    this.anchors = {
      navL: V3(-tip.y, tip.z, tip.d + tip.c * 0.3 - cg), navR: V3(tip.y, tip.z, tip.d + tip.c * 0.3 - cg), tail: V3(0, up, L - cg),
      beacon: V3(0, H + 0.1 + (P.hump && P.hump.h * 0.2 || 0), L * 0.42 - cg), beacon2: V3(0, -H - 0.1, L * 0.34 - cg), landing: V3(-R * 1.5, -H * 0.85, Wg.d0 + 2 - cg),
      strobeL: V3(-tip.y - 0.1, tip.z, tip.d + tip.c - cg), strobeR: V3(tip.y + 0.1, tip.z, tip.d + tip.c - cg),
      tipL: V3(-tip.y, tip.z, tip.d + tip.c - cg), tipR: V3(tip.y, tip.z, tip.d + tip.c - cg), logo: true
    };
  };
})();
