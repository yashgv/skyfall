// Skyfall add-on aircraft: Boeing 787-9 Dreamliner — long-haul widebody twin. Fly-by-wire with envelope protection,
// raked wingtips with the in-flight upward flex built in, chevron nacelles, four-wheel main bogies.
// Flight model data in aero body axes (x forward, y right, z down, metres from the CG). The 3D model is built at load
// time from the shared CAD kit (AircraftVisual in flight.html): render body frame +X right, +Y up, -Z forward,
// fuselage stations measured aft from the nose (d), the CG at d = 30.5 m.
(function () {
  'use strict';
  const D2R = Math.PI / 180;
  const A = {
    id: 'b789', name: '787-9 Dreamliner', short: '787-9', klass: 'Long-haul widebody twinjet', law: 'airbus', kind: 'airliner',
    blurb: '254 t widebody on two 320 kN fans. Fly-by-wire with protections, autopilot and autothrust. Big, slow to spool, very stable.',
    mEmpty: 128000, mPayload: 30000, fuelMax: 101000, fuelStart: 0.32, S: 377, b: 60.1, c: 7.2,
    Ixx: 15.5e6, Iyy: 31e6, Izz: 44e6, Ixz: 0.35e6,
    CL0: 0.26, CLa: 5.7, CLq: 5.5, CLde: 0.32, aStall: 14.2 * D2R, aStallNeg: 11 * D2R, stallM: 26, CLmaxPost: 0.95, stallSlope: 3.4, spin: 0.55,
    CD0: 0.0185, K: 0.041, CDgear: 0.016, CDbeta: 0.25, mcrit: 0.82,
    Cm0: 0.0, Cma: -1.2, Cmq: -25, Cmde: -1.5, CmStall: -0.15,
    CYb: -0.8, CYdr: -0.2, Clb: -0.12, Clp: -0.45, Clr: 0.15, Clda: 0.1, Cldr: -0.01,
    Cnb: 0.12, Cnr: -0.22, Cnp: -0.035, Cndr: 0.1, Cnda: -0.008,
    deMax: 30 * D2R, deMin: -20 * D2R, daMax: 25 * D2R, drMax: 30 * D2R, surfRate: 42 * D2R, trimRange: 0.25,
    flaps: [{ n: 'UP', dCL: 0, dCD: 0, dA: 0, dCm: 0, vfe: 360 }, { n: '1', dCL: 0.2, dCD: 0.006, dA: 2.6 * D2R, dCm: -0.02, vfe: 255 }, { n: '5', dCL: 0.38, dCD: 0.014, dA: 2.4 * D2R, dCm: -0.04, vfe: 235 }, { n: '15', dCL: 0.52, dCD: 0.026, dA: 2.0 * D2R, dCm: -0.055, vfe: 215 }, { n: '25', dCL: 0.62, dCD: 0.042, dA: 1.6 * D2R, dCm: -0.07, vfe: 185 }, { n: '30', dCL: 0.68, dCD: 0.058, dA: 1.4 * D2R, dCm: -0.08, vfe: 175 }],
    flapRate: 0.1, gearTime: 10, CDsp: 0.07, CLsp: 0.45, mmo: 0.9, vmo: 360, vne: 390, gLimit: 2.5, gLimitNeg: -1, crit: 0.68,
    engine: { type: 'turbofan', T: 320000, count: 2, idle: 0.04, spoolUp: 0.19, spoolDn: 0.3, tsfc: 1.32e-5, rev: 0.3, zt: 2.4, lapse: 0.85 },
    gear: [
      { p: [24.3, 0, 5.2], k: 1.9e6, c: 0.34e6, steer: 65 * D2R, brake: false, nose: true },
      { p: [-1.6, -4.9, 5.2], k: 5.0e6, c: 1.2e6, brake: true },
      { p: [-1.6, 4.9, 5.2], k: 5.0e6, c: 1.2e6, brake: true }
    ],
    contacts: [[30.0, 0, 1.6, 'nose'], [-15.5, 0, 2.85, 'tail'], [-17.5, 0, 2.45, 'tail'], [-21.5, 0, 1.6, 'tail'], [-29.5, 0, -0.6, 'tail'], [-11.5, -30.0, -1.1, 'wingtip'], [-11.5, 30.0, -1.1, 'wingtip'], [7.5, -9.8, 4.35, 'engine'], [7.5, 9.8, 4.35, 'engine'], [6.0, 0, 2.9, 'belly'], [-10, 0, 2.85, 'belly'], [-24.0, 0, -14.0, 'fin']],
    eye: [26.9, -0.6, -1.0], gearHeight: 5.2, sound: 'turbofan', vr: 158, vref: 148, vcruise: 290, cruiseAlt: 3500, climbKt: 250,
    autopilot: true, cockpit: 'boeing', camSize: 50, shadowExt: 46, rwyOffset: 60, pax: 290, boardS: 45, minRwy: 2400, call: '789 heavy', lightK: 2.2,
    snd: { pitch: 0.74, vol: 1.15, cabin: 1150 },

    build(K) {
      const { THREE, ModelKit: Km, SkinKit, canvasTex, bodyCanvas, sideText, srgb, lerp, DEG, mulberry32 } = K;
      const M = this.mats, cg = 30.5, LV = this.liv, L = 62.8, V3 = (x, y, z) => new THREE.Vector3(x, y, z);
      const navy = LV.c1 || '#16233f', amber = LV.c2 || '#ffb547';
      // ---- fuselage: 5.77 m circular-ish barrel, smooth four-window nose, upswept tail cone ----
      const body = [[0, -0.55, 0, 0, 0, 2], [0.35, -0.52, 0.55, 0.52, 0.55, 2], [1.0, -0.42, 1.15, 1.12, 1.1, 2], [2.0, -0.28, 1.78, 1.76, 1.64, 2], [3.3, -0.14, 2.32, 2.34, 2.16, 2],
        [5.0, -0.04, 2.73, 2.78, 2.62, 2], [7.0, 0, 2.88, 2.95, 2.83, 2], [10, 0, 2.89, 2.97, 2.85, 2], [28, 0, 2.89, 2.97, 2.86, 2.03], [46, 0, 2.89, 2.97, 2.85, 2.03],
        [50, 0.3, 2.75, 2.85, 2.35, 2], [54, 0.55, 2.3, 2.5, 1.7, 2], [58, 1.0, 1.55, 1.75, 0.95, 2], [61.2, 1.4, 0.7, 0.8, 0.4, 2], [62.8, 1.6, 0.15, 0.18, 0.12, 2]];
      const winD = []; for (let d = 7.4; d < 51.5; d += 0.81) { if ([13.9, 14.7, 33.5, 34.3, 47.6].some(x => Math.abs(d - x) < 0.5)) continue; winD.push(d); }
      const liv = bodyCanvas(4096, 1024, (c, W, H) => {
        const X = d => d / L * W;
        c.fillStyle = '#f5f5f3'; c.fillRect(0, 0, W, H);
        const belly = (y0, y1) => { const g = c.createLinearGradient(0, H * y0, 0, H * y1); g.addColorStop(0, '#f5f5f3'); g.addColorStop(0.4, '#cfd3d7'); g.addColorStop(1, '#c4c8cc'); c.fillStyle = g; c.fillRect(0, Math.min(H * y0, H * y1), W, Math.abs(H * (y1 - y0))); };
        belly(0.36, 0.5); belly(0.64, 0.5);
        for (const s of [1, -1]) {
          const yc = a => H * (s > 0 ? a : 1 - a);
          // navy belly sweep rising into the tail, amber pinstripe above it
          c.fillStyle = navy; c.beginPath(); c.moveTo(X(2), yc(0.4)); c.bezierCurveTo(X(20), yc(0.4), X(40), yc(0.37), X(62.8), yc(0.1)); c.lineTo(X(62.8), yc(0.5)); c.lineTo(X(2), yc(0.5)); c.closePath(); c.fill();
          c.fillStyle = amber; c.beginPath(); c.moveTo(X(4), yc(0.392)); c.bezierCurveTo(X(22), yc(0.39), X(42), yc(0.355), X(62.8), yc(0.085)); c.lineTo(X(62.8), yc(0.097)); c.bezierCurveTo(X(42), yc(0.367), X(22), yc(0.4), X(4), yc(0.4)); c.closePath(); c.fill();
          // flight deck: four big panes with the 787's swept side windows
          c.fillStyle = '#0d141b';
          for (const [d0, d1, a0, a1] of [[1.7, 2.55, 0.075, 0.15], [2.6, 3.4, 0.085, 0.158], [3.45, 3.95, 0.1, 0.152]]) { c.beginPath(); c.moveTo(X(d0), yc(a1)); c.lineTo(X(d0) + 8, yc(a0)); c.lineTo(X(d1), yc(a0) + (s > 0 ? -2 : 2)); c.lineTo(X(d1), yc(a1)); c.closePath(); c.fill(); }
          // large cabin windows (0.28 x 0.47 m), dimmable glass
          for (const d of winD) { c.beginPath(); c.ellipse(X(d), yc(0.205), 8.5, 15.5, 0, 0, Math.PI * 2); c.fill(); }
          c.strokeStyle = 'rgba(40,46,52,0.55)'; c.lineWidth = 2;
          for (const d of [6.1, 13.9, 33.5, 47.6]) { c.beginPath(); c.roundRect ? c.roundRect(X(d), yc(s > 0 ? 0.12 : 0.29), X(1.07), H * 0.17, 10) : c.rect(X(d), yc(s > 0 ? 0.12 : 0.29), X(1.07), H * 0.17); c.stroke(); }
          sideText(c, LV.name, X(19), yc(0.135), 150, s, navy, '700 150px "Saira Semi Condensed", Arial');
          sideText(c, 'DREAMLINER', X(9.2), yc(0.29), 34, s, '#8a94a0', '600 34px "Saira Semi Condensed", Arial');
          sideText(c, 'SF-B789', X(55), yc(0.3), 30, s, '#f5f5f3', '700 30px "B612", Arial');
        }
        // wear: panel-to-panel tint, belly grime behind the gear, APU soot at the tail
        { const r = mulberry32(789); for (let d = 1; d < 61; d += 2.2) for (const [a0, a1] of [[0.06, 0.17], [0.17, 0.3], [0.7, 0.83], [0.83, 0.94]]) { const t = (r() - 0.5) * 0.04; c.fillStyle = t > 0 ? 'rgba(255,255,255,' + t + ')' : 'rgba(0,0,0,' + (-t) + ')'; c.fillRect(X(d), H * a0, X(2.2), H * (a1 - a0)); } }
        { const g = c.createLinearGradient(X(60.5), 0, X(62.8), 0); g.addColorStop(0, 'rgba(25,22,20,0)'); g.addColorStop(1, 'rgba(25,22,20,0.7)'); c.fillStyle = g; c.fillRect(X(60.5), 0, X(2.3), H); }
        c.strokeStyle = 'rgba(0,0,0,0.1)'; c.lineWidth = 1.5;
        for (let d = 1; d < 62; d += 3.6) { c.beginPath(); c.moveTo(X(d), 0); c.lineTo(X(d), H); c.stroke(); }
        for (const a of [0.08, 0.31, 0.46, 0.54, 0.69, 0.92]) { c.beginPath(); c.moveTo(0, H * a); c.lineTo(W, H * a); c.stroke(); }
      });
      const winA = []; for (const d of winD) winA.push([d, 0.205, 4.6, 7.8], [d, 0.795, 4.6, 7.8]);
      const frA = []; for (let d = 1; d < 62; d += 1.8) frA.push(d);
      const fsk = SkinKit.body('b789', { L, frames: frA, seams: [0.08, 0.19, 0.31, 0.46, 0.54, 0.69, 0.81, 0.92], rivet: 0.12, rough: [0.28, 0.08], windows: winA,
        doors: [[6.1, 1.07, 0.12, 0.29], [6.1, 1.07, 0.71, 0.88], [13.9, 1.07, 0.12, 0.29], [13.9, 1.07, 0.71, 0.88], [33.5, 1.07, 0.12, 0.29], [33.5, 1.07, 0.71, 0.88], [47.6, 1.07, 0.12, 0.29], [47.6, 1.07, 0.71, 0.88], [9, 2.2, 0.38, 0.45], [40, 2.2, 0.38, 0.45], [9, 2.2, 0.55, 0.62], [40, 2.2, 0.55, 0.62]],
        glass: [[1.7, 3.95, 0.075, 0.158], [1.7, 3.95, 0.842, 0.925]] });
      const bm = this.paint(liv, { roughness: 1, roughnessMap: fsk.roughnessMap, normalMap: fsk.normalMap, normalScale: new THREE.Vector2(0.45, 0.45), clearcoat: 0.75 });
      const fus = this.add(new THREE.Mesh(Km.body(body, cg, 72, 4), bm)); fus.userData.fuselage = true;
      // antennas on the crown and belly, air-data probes beside the nose
      { const am = new THREE.MeshStandardMaterial({ color: srgb(0xe6e7e8), roughness: 0.45, metalness: 0.1 });
        this.add(new THREE.Mesh(Km.antennas([[0, 2.94, 15 - cg, 0.55, 0.62], [0, 2.94, 38 - cg, 0.4, 0.5], [0, 2.92, 8.5 - cg, 0.13, 0.4], [0, -2.82, 12 - cg, 0.55, 0.62, 1], [0, -2.82, 40 - cg, 0.4, 0.5, 1], [0, -2.6, 6 - cg, 0.2, 0.26, 1]]), am));
        for (const s of [1, -1]) for (const [y, x] of [[-1.0, 2.18], [0.0, 2.38]]) { const p = new THREE.Group(); p.position.set(s * x, y, 3.6 - cg); p.add(Km.strut(V3(0, 0, 0), V3(s * 0.14, 0, -0.05), 0.022, M.metal)); p.add(Km.strut(V3(s * 0.14, 0, -0.05), V3(s * 0.14, 0, -0.28), 0.014, M.metal)); this.add(p); } }
      // belly fairing
      const bf = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 14), bm); bf.scale.set(2.5, 0.8, 9.5); bf.position.set(0, -2.45, 29.5 - cg); this.add(bf);
      // ---- wing: 32° sweep, kinked trailing edge, 6° dihedral plus the in-flight flex, raked tip ----
      const tl = Math.tan(32 * DEG), dh = Math.tan(6 * DEG);
      const S0 = { y: 2.6, d: 23.0, c: 12.6, z: -1.9, tw: 3, t: 0.15 }, S1 = { y: 10.6, d: 23.0 + 8 * tl, c: 7.4, z: -1.9 + 8 * dh, tw: 1.5, t: 0.125 };
      const S2 = { y: 27.6, d: S1.d + 17 * tl, c: 2.7, z: S1.z + 17 * dh + 0.95, tw: -1.5, t: 0.1 }, S3 = { y: 30.05, d: S2.d + 2.45 * Math.tan(56 * DEG), c: 0.9, z: S2.z + 0.42, tw: -1.5, t: 0.09 };
      const flex = (A, B, u) => ({ y: lerp(A.y, B.y, u), d: lerp(A.d, B.d, u), c: lerp(A.c, B.c, u), z: lerp(A.z, B.z, u) + (A === S1 ? 0.95 * (u * u - u) : 0), tw: lerp(A.tw, B.tw, u), t: lerp(A.t, B.t, u) });
      const af = { t: 0.13, m: 0.024, p: 0.45, n: 16 };
      const fo0 = flex(S1, S2, 0.03), fo1 = flex(S1, S2, 0.55), ai0 = flex(S1, S2, 0.58), ai1 = flex(S1, S2, 0.95), fx = 0.74, ax = 0.76;
      const wparts = [Km.panel(S0, S1, 0, fx, cg, af), Km.panel(S1, fo0, 0, 1, cg, af), Km.panel(fo0, fo1, 0, fx, cg, af), Km.panel(fo1, ai0, 0, 1, cg, af), Km.panel(ai0, ai1, 0, ax, cg, af), Km.panel(ai1, S2, 0, 1, cg, af), Km.panel(S2, S3, 0, 1, cg, Object.assign({ caps: [1] }, af))];
      const wsk = SkinKit.wing('b789w', [{ y: 0, d: 23.0, c: 12.6 }, S0, S1, S2, S3], { span: 30.2, dmin: 22.5, dmax: 41.5, base: '#d9dce0', le: [0.1, '#b9bec4'], spars: [0.15, 0.62], ribs: 0.75, rough: [0.38, 0.1], walk: [2.8, 8.4, 0.3, 0.62], caps: [[5.5, 0.35], [12, 0.4], [17, 0.42]], grime: true, bump: 2.4 });
      const wingS = SkinKit.wingMat(wsk, { metalness: 0.15, clearcoat: 0.3 }), flapM = SkinKit.wingMat(wsk, { color: srgb(0xeeeeee), metalness: 0.12, clearcoat: 0.2 });
      const wR = SkinKit.planarUV(Km.merge(wparts), 30.2, 22.5, 41.5, cg); this.add(new THREE.Mesh(wR, wingS)); this.add(new THREE.Mesh(Km.mirror(wR), wingS));
      const surf = (Aa, Bb, f0, side, mat, opt) => {
        let g = Km.panel(Aa, Bb, f0, 1, cg, Object.assign({ caps: [0, 1] }, af, opt || {})); if (mat === flapM) SkinKit.planarUV(g, 30.2, 22.5, 41.5, cg);
        const hA = Km.place(Aa, f0, 0, cg, V3()), hB = Km.place(Bb, f0, 0, cg, V3());
        if (side < 0) { g = Km.mirror(g); hA.x *= -1; hB.x *= -1; }
        return Km.hinged(g, hA, hB, this.root, mat);
      };
      this.parts.flapR = [surf(S0, S1, fx, 1, flapM), surf(fo0, fo1, fx, 1, flapM)]; this.parts.flapL = [surf(S0, S1, fx, -1, flapM), surf(fo0, fo1, fx, -1, flapM)];
      this.parts.ailR = surf(ai0, ai1, ax, 1, flapM); this.parts.ailL = surf(ai0, ai1, ax, -1, flapM);
      this.flapMax = 33 * DEG;
      this.parts.spoilers = [];
      const spM = new THREE.MeshStandardMaterial({ color: srgb(0xc8cbcf), roughness: 0.5, metalness: 0.2 });
      for (const s of [1, -1]) for (let k = 0; k < 6; k++) {
        const u0 = 0.05 + k * 0.08, u1 = u0 + 0.075, Aa = flex(S1, S2, u0), Bb = flex(S1, S2, u1), up = (S, x) => Km.naca(x, S.t, 0.024, 0.45)[0] + 0.004;
        const pA = Km.place(Aa, 0.6, up(Aa, 0.6), cg, V3()), pB = Km.place(Bb, 0.6, up(Bb, 0.6), cg, V3()), qA = Km.place(Aa, 0.735, up(Aa, 0.735), cg, V3()), qB = Km.place(Bb, 0.735, up(Bb, 0.735), cg, V3());
        if (s < 0) for (const v of [pA, pB, qA, qB]) v.x *= -1;
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([pA.x, pA.y, pA.z, pB.x, pB.y, pB.z, qA.x, qA.y, qA.z, qB.x, qB.y, qB.z], 3)); g.setIndex(s > 0 ? [0, 2, 1, 1, 2, 3] : [0, 1, 2, 1, 3, 2]); g.computeVertexNormals();
        const h = Km.hinged(g, pA, pB, this.root, spM); h.mesh.material.side = THREE.DoubleSide; this.parts.spoilers.push({ h, s });
      }
      // flap track fairings
      for (const s of [1, -1]) for (const u of [0.18, 0.45, 0.72]) {
        const Aa = u < 0.3 ? flex(S0, S1, u * 2.6) : flex(fo0, fo1, (u - 0.3) * 1.6), p = Km.place(Aa, 0.8, -0.08, cg, V3());
        const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), spM); m.scale.set(0.22, 0.32, Aa.c * 0.42); m.position.set(p.x * s, p.y - 0.14, p.z + 0.25); this.add(m);
      }
      // ---- tail ----
      const HS0 = { y: 1.0, d: 52.4, c: 6.6, z: 0.95, t: 0.1 }, HS1 = { y: 10.0, d: 52.4 + 9 * Math.tan(36 * DEG), c: 2.1, z: 0.95 + 9 * Math.tan(7 * DEG), t: 0.09 };
      const tailM = new THREE.MeshPhysicalMaterial({ color: srgb(0xe9eaeb), roughness: 0.36, clearcoat: 0.5, metalness: 0.08 });
      const hsR = Km.panel(HS0, HS1, 0, 0.7, cg, { t: 0.1, caps: [1] }); this.add(new THREE.Mesh(hsR, tailM)); this.add(new THREE.Mesh(Km.mirror(hsR), tailM));
      this.parts.elev = [surf(HS0, HS1, 0.7, 1, tailM, { t: 0.1 }), surf(HS0, HS1, 0.7, -1, tailM, { t: 0.1 })];
      const VF0 = { vert: true, y: 2.4, d: 48.2, c: 10.6, t: 0.11 }, VF1 = { vert: true, y: 12.0, d: 48.2 + 9.6 * Math.tan(42 * DEG), c: 3.4, t: 0.1 };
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
      // ---- engines: GEnx-type nacelles with chevron nozzles, on pylons ----
      const nacM = new THREE.MeshPhysicalMaterial({ color: srgb(0xeceeef), roughness: 0.3, clearcoat: 0.7, metalness: 0.1 });
      const lipM = new THREE.MeshStandardMaterial({ color: srgb(0xd4d7da), metalness: 0.95, roughness: 0.18 });
      const fanM = new THREE.MeshStandardMaterial({ color: srgb(0x1b1d20), metalness: 0.7, roughness: 0.35 });
      const coreM = new THREE.MeshStandardMaterial({ color: srgb(0x8e9398), metalness: 0.8, roughness: 0.4 });
      const chevron = (profile, segs, depth) => { // a lathe whose last ring is cut into a sawtooth
        const g = Km.lathe(profile, segs), p = g.attributes.position, n = profile.length;
        for (let i = 0; i <= segs; i++) { const v = i * n + n - 1; p.setZ(v, p.getZ(v) + (i % 2 ? depth : 0)); p.setX(v, p.getX(v) * (i % 2 ? 0.94 : 1)); p.setY(v, p.getY(v) * (i % 2 ? 0.94 : 1)); }
        p.needsUpdate = true; g.computeVertexNormals(); return g;
      };
      this.fans = [];
      for (const s of [1, -1]) {
        const eg = new THREE.Group(); eg.position.set(9.8 * s, -2.6, 19.4 - cg); this.add(eg);
        eg.add(new THREE.Mesh(chevron([[1.52, 0.0], [1.7, 0.35], [1.78, 1.2], [1.76, 2.8], [1.6, 4.0], [1.36, 4.6]], 48, 0.22), nacM));
        eg.add(new THREE.Mesh(Km.lathe([[1.46, 0.02], [1.54, -0.04], [1.62, 0.08], [1.52, 0.0]], 48), lipM));
        eg.add(new THREE.Mesh(Km.lathe([[1.47, 0.02], [1.42, 0.8]], 48), new THREE.MeshStandardMaterial({ color: srgb(0x9aa0a6), metalness: 0.8, roughness: 0.35, side: THREE.BackSide })));
        const fan = new THREE.Group(); fan.position.z = 0.75; eg.add(fan); this.fans.push(fan);
        { const fm = fanM.clone(); fm.side = THREE.DoubleSide; fan.add(new THREE.Mesh(Km.fan(1.38, 18, 0.42), fm)); } // GEnx: 18 wide-chord composite blades
        const swirl = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#1d2024'; c.fillRect(0, 0, w, h); c.strokeStyle = '#f2f2f2'; c.lineWidth = 22; for (const o of [-w, 0, w]) { c.beginPath(); c.moveTo(o, h); c.bezierCurveTo(o + w * 0.25, h * 0.6, o + w * 0.55, h * 0.3, o + w * 0.9, 0); c.stroke(); } });
        fan.add(new THREE.Mesh(Km.lathe([[0.001, -0.5], [0.18, -0.36], [0.4, 0.0], [0.45, 0.12]], 24), new THREE.MeshStandardMaterial({ map: swirl, metalness: 0.5, roughness: 0.3 })));
        eg.add(new THREE.Mesh(chevron([[1.2, 4.5], [1.0, 5.3], [0.78, 5.9]], 40, 0.14), coreM));
        eg.add(new THREE.Mesh(Km.lathe([[0.62, 5.7], [0.4, 6.4], [0.03, 6.9]], 24), new THREE.MeshStandardMaterial({ color: srgb(0x6f655c), metalness: 0.7, roughness: 0.5 })));
        const ring = new THREE.Mesh(new THREE.CircleGeometry(1.3, 40), new THREE.MeshBasicMaterial({ color: 0x050505 })); ring.position.z = 4.58; ring.rotation.y = Math.PI; eg.add(ring);
        eg.add(new THREE.Mesh(Km.pylon({ z0: 0.6, z1: 6.9, y: 1.78, h: 1.25, w: 0.44, rise: 0.32 }), wingS));
        this.exhaust.push(V3(9.8 * s, -2.6, 19.4 - cg + 6.9));
      }
      // ---- landing gear: two four-wheel bogies, twin nose wheels ----
      const mainG = s => {
        const piv = new THREE.Group(); piv.position.set(4.9 * s, -1.9, 32.1 - cg); this.add(piv);
        piv.add(Km.strut(V3(0, 0, 0), V3(0, -2.55, 0), 0.2, M.strut));
        piv.add(Km.strut(V3(0, -1.1, 0), V3(-1.3 * s, -0.35, 0.1), 0.09, M.strut));
        piv.add(Km.strut(V3(0, -2.64, -1.05), V3(0, -2.64, 1.05), 0.13, M.strut)); for (const ax of [-0.78, 0.78]) piv.add(Km.strut(V3(-0.6, -2.64, ax), V3(0.6, -2.64, ax), 0.075, M.strut));
        piv.userData.wheels = [];
        for (const ax of [-0.78, 0.78]) for (const o of [-0.58, 0.58]) { const w = Km.wheel(0.66, 0.45, M.hub, M.tyre); w.position.set(o, -2.64, ax); piv.add(w); piv.userData.wheels.push(w); }
        const door = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.2, 1.4), wingS); door.position.set(0.32 * s, -1.2, -0.4); piv.add(door);
        piv.userData.axis = 'z'; piv.userData.s = s; return piv;
      };
      this.parts.gearL = mainG(-1); this.parts.gearR = mainG(1);
      const ng = new THREE.Group(); ng.position.set(0, -2.55, 6.2 - cg); this.add(ng);
      ng.add(Km.strut(V3(0, 0, 0), V3(0, -2.15, 0), 0.11, M.strut));
      const nws = []; for (const o of [-0.3, 0.3]) { const w = Km.wheel(0.5, 0.3, M.hub, M.tyre); w.position.set(o, -2.15, 0); ng.add(w); nws.push(w); }
      this.parts.gearN = ng;
      this.wheelSets = [{ w: nws }, { w: this.parts.gearL.userData.wheels }, { w: this.parts.gearR.userData.wheels }]; this.wheelR = [0.5, 0.66, 0.66];
      this.anchors = {
        navL: V3(-S3.y, S3.z, S3.d - cg), navR: V3(S3.y, S3.z, S3.d - cg), tail: V3(0, 1.6, 62.8 - cg),
        beacon: V3(0, 3.0, 26 - cg), beacon2: V3(0, -2.95, 20 - cg), landing: V3(-4.5, -2.4, 24.5 - cg),
        strobeL: V3(-S3.y - 0.1, S3.z, S3.d + 0.6 - cg), strobeR: V3(S3.y + 0.1, S3.z, S3.d + 0.6 - cg),
        tipL: V3(-S3.y, S3.z, S3.d + 0.7 - cg), tipR: V3(S3.y, S3.z, S3.d + 0.7 - cg), logo: true
      };
    }
  };
  const reg = window.SkyfallAddons = window.SkyfallAddons || {}; (reg.aircraft = reg.aircraft || []).push(A);
})();
