// Skyfall add-on aircraft: F-22A Raptor — twin-engine air-superiority fighter. Supercruise without reheat, two-
// dimensional thrust-vectoring nozzles that keep the nose answering at very low speed, 9 g. Flight model data in aero
// body axes (x forward, y right, z down, metres from the CG); the 3D model is built at load time from the shared
// CAD kit (AircraftVisual).
(function () {
  'use strict';
  const D2R = Math.PI / 180;
  const A = {
    id: 'f22', name: 'F-22A Raptor', short: 'F-22A', klass: 'Twin-engine stealth air-superiority fighter', law: 'fighter', kind: 'fighter',
    blurb: 'Two F119s with ±20° vectoring nozzles: 45° alpha limit, Mach 1.6 supercruise without reheat, Mach 2.2 with it.',
    mEmpty: 19700, mPayload: 900, fuelMax: 8200, fuelStart: 0.8, S: 78.04, b: 13.56, c: 6.4,
    Ixx: 82000, Iyy: 370000, Izz: 440000, Ixz: 2500,
    CL0: 0.0, CLa: 3.5, CLq: 2.5, CLde: 0.5, aStall: 32 * D2R, aStallNeg: 20 * D2R, stallM: 10, CLmaxPost: 1.3, stallSlope: 0.9, spin: 0.6,
    CD0: 0.0175, K: 0.14, CDgear: 0.024, CDbeta: 0.35, mcrit: 0.9, supersonic: true, waveCD: 0.028, waveCD2: 0.01, Ksup: 0.5,
    Cm0: 0.0, Cma: -0.15, Cmq: -5.0, Cmde: -0.9, CmStall: -0.1,
    CYb: -0.9, CYdr: -0.15, Clb: -0.05, Clp: -0.3, Clr: 0.06, Clda: 0.07, Cldr: -0.008,
    Cnb: 0.12, Cnr: -0.35, Cnp: -0.02, Cndr: 0.075, Cnda: -0.004,
    deMax: 25 * D2R, deMin: -25 * D2R, daMax: 25 * D2R, drMax: 30 * D2R, surfRate: 70 * D2R, trimRange: 0.2,
    flaps: [{ n: 'AUTO', dCL: 0, dCD: 0, dA: 0, dCm: 0, vfe: 800 }, { n: 'TO/LDG', dCL: 0.18, dCD: 0.014, dA: 0, dCm: -0.02, vfe: 300 }],
    flapRate: 0.5, gearTime: 5, CDsp: 0.05, CLsp: 0.0, mmo: 2.25, vmo: 800, vne: 800, gLimit: 9, gLimitNeg: -3, crit: 0.95,
    engine: { type: 'afterburner', count: 2, Tmil: 116000, Tab: 156000, idle: 0.05, spoolUp: 0.45, spoolDn: 0.6, tsfc: 2.1e-5, tsfcAB: 5.2e-5, zt: 0.0, lapse: 0.7, ram: 0.21, ramAB: 0.27, inlet: [2.0, 2.5], tvc: 20 * D2R, tvArm: 8.0 },
    aLim: 45, pMax: 240,
    gear: [
      { p: [5.4, 0, 2.2], k: 0.45e6, c: 0.07e6, steer: 35 * D2R, brake: false, nose: true },
      { p: [-0.8, -1.65, 2.2], k: 0.95e6, c: 0.16e6, brake: true },
      { p: [-0.8, 1.65, 2.2], k: 0.95e6, c: 0.16e6, brake: true }
    ],
    contacts: [[10.2, 0, 0.3, 'nose'], [-7.8, 0, 0.75, 'tail'], [-8.6, 0, 0.35, 'nozzle'], [-3.4, -6.75, 0.2, 'wingtip'], [-3.4, 6.75, 0.2, 'wingtip'], [0.5, 0, 1.35, 'belly'], [-3.5, 0, 1.15, 'belly'], [-6.6, -2.2, -2.98, 'fin'], [-6.6, 2.2, -2.98, 'fin'], [-8.6, -3.4, 0.25, 'stab'], [-8.6, 3.4, 0.25, 'stab']],
    eye: [6.3, 0, -1.08], gearHeight: 2.2, sound: 'fighter', vr: 140, vref: 140, vcruise: 450, cruiseAlt: 6000, climbKt: 350, rotPitch: 11, cruiseMach: 1.6, cruiseFL: 12500,
    autopilot: true, camSize: 19, shadowExt: 14, call: 'Raptor one', gLoc: 6.5,
    snd: { pitch: 0.82, vol: 1.25 },

    build(K) {
      const { THREE, ModelKit: Km, SkinKit, canvasTex, bodyCanvas, sideText, srgb, lerp, clamp, DEG, mulberry32, GLSL_LD } = K;
      const M = this.mats, cg = 9.5, L = 18.3, V3 = (x, y, z) => new THREE.Vector3(x, y, z);
      // ---- fuselage: chined nose (diamond-ish sections) blending into the wide, flat engine body ----
      const body = [[0, 0.1, 0, 0, 0, 1.7], [0.6, 0.1, 0.16, 0.12, 0.11, 1.6], [1.6, 0.12, 0.42, 0.3, 0.26, 1.5], [2.8, 0.16, 0.62, 0.5, 0.38, 1.6], [3.8, 0.2, 0.78, 0.66, 0.44, 1.8],
        [5.0, 0.2, 1.2, 0.7, 0.55, 2.4], [6.5, 0.15, 1.7, 0.66, 0.62, 3.0], [9.0, 0.1, 1.82, 0.6, 0.62, 3.2], [12.0, 0.08, 1.78, 0.56, 0.58, 3.2], [14.5, 0.06, 1.6, 0.5, 0.52, 3.0],
        [16.6, 0.04, 1.3, 0.42, 0.42, 2.6], [17.9, 0.04, 1.12, 0.35, 0.35, 2.4], [18.3, 0.04, 1.08, 0.32, 0.32, 2.4]];
      const r = mulberry32(22);
      const camo = bodyCanvas(2048, 1024, (c, W, H) => {
        const X = d => d / L * W;
        c.fillStyle = '#727a80'; c.fillRect(0, 0, W, H);
        // two-tone grey: soft darker blotches; the radome a shade darker
        c.fillStyle = 'rgba(80,87,93,0.55)';
        for (let i = 0; i < 14; i++) { const x = r() * W, y = r() * H; c.beginPath(); c.ellipse(x, y, 120 + r() * 260, 60 + r() * 140, r() * 3, 0, Math.PI * 2); c.fill(); }
        c.fillStyle = '#5f666b'; c.fillRect(0, 0, X(1.7), H);
        // sawtooth door and panel edges (low-observable shaping)
        c.strokeStyle = 'rgba(40,44,48,0.5)'; c.lineWidth = 2;
        const saw = (d0, d1, a0, a1) => { c.beginPath(); const n = 6, step = (X(d1) - X(d0)) / n; c.moveTo(X(d0), H * a0); for (let k = 0; k <= n; k++) c.lineTo(X(d0) + step * k, H * (k % 2 ? a0 + 0.015 : a0)); c.lineTo(X(d1), H * a1); for (let k = n; k >= 0; k--) c.lineTo(X(d0) + step * k, H * (k % 2 ? a1 - 0.015 : a1)); c.closePath(); c.stroke(); };
        for (const s of [1, -1]) { const a = v => (s > 0 ? v : 1 - v); saw(6.2, 9.4, a(0.33), a(0.43)); saw(10.0, 12.6, a(0.33), a(0.43)); saw(4.6, 5.4, a(0.15), a(0.24)); }
        saw(7.0, 11.5, 0.46, 0.54);
        for (const d of [1.7, 4.6, 6.0, 8.0, 10.0, 12.6, 14.6, 16.6]) { c.beginPath(); c.moveTo(X(d), 0); c.lineTo(X(d), H); c.stroke(); }
        for (const s of [1, -1]) {
          const yc = a => H * (s > 0 ? a : 1 - a);
          sideText(c, 'SF', X(5.8), yc(0.2), 40, s, '#4a5056', '700 40px "B612", Arial');
          c.fillStyle = '#4a5056'; c.save(); c.translate(X(7.4), yc(0.2)); c.beginPath(); for (let k = 0; k < 5; k++) { const ang = -Math.PI / 2 + k * 4 * Math.PI / 5; c.lineTo(Math.cos(ang) * 18, Math.sin(ang) * 18); } c.closePath(); c.fill(); c.restore();
        }
      });
      const frF = [1.7, 2.6, 3.6, 4.6, 6.0, 7.0, 8.0, 9.0, 10.0, 11.2, 12.6, 13.6, 14.6, 15.6, 16.6, 17.4];
      const sk = SkinKit.body('f22', { L, frames: frF, seams: [0.12, 0.24, 0.33, 0.43, 0.57, 0.67, 0.76, 0.88], rivet: 0.05, rough: [0.55, 0.12], bump: 2.6,
        doors: [[6.2, 3.2, 0.33, 0.43], [6.2, 3.2, 0.57, 0.67], [10.0, 2.6, 0.33, 0.43], [10.0, 2.6, 0.57, 0.67], [7.0, 4.5, 0.46, 0.54]] });
      const bm = new THREE.MeshPhysicalMaterial({ map: camo, roughness: 1, roughnessMap: sk.roughnessMap, normalMap: sk.normalMap, normalScale: new THREE.Vector2(0.55, 0.55), metalness: 0.28, clearcoat: 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.9 });
      const fus = this.add(new THREE.Mesh(Km.body(body, cg, 56, 4), bm)); fus.userData.fuselage = true;
      // caret intakes
      for (const s of [1, -1]) {
        const g = new THREE.BufferGeometry(); const x0 = 1.0 * s, x1 = 1.62 * s, z0 = 5.05 - cg, z1 = 5.55 - cg;
        g.setAttribute('position', new THREE.Float32BufferAttribute([x0, 0.55, z0, x1, 0.32, z1, x0, -0.5, z0, x1, -0.48, z1], 3)); g.setIndex(s > 0 ? [0, 1, 2, 1, 3, 2] : [0, 2, 1, 1, 2, 3]); g.computeVertexNormals();
        const m = new THREE.Mesh(g, M.black); m.material = M.black; this.add(m);
        const lip = Km.strut(V3(x0, 0.55, z0), V3(x0, -0.5, z0), 0.03, bm); this.add(lip);
      }
      // ---- diamond wing: 42° leading edge, trailing edge swept forward ----
      const tl = Math.tan(42 * DEG);
      const W0 = { y: 1.5, d: 7.2, c: 9.6, z: 0.05, t: 0.045 }, W1 = { y: 6.78, d: 7.2 + 5.28 * tl, c: 1.4, z: 0.0, t: 0.04 };
      const af = { t: 0.045, n: 12 }, ls = (A, B, u) => ({ y: lerp(A.y, B.y, u), d: lerp(A.d, B.d, u), c: lerp(A.c, B.c, u), z: lerp(A.z, B.z, u), t: lerp(A.t, B.t, u) });
      const f0 = ls(W0, W1, 0.04), f1 = ls(W0, W1, 0.5), a0 = ls(W0, W1, 0.54), a1 = ls(W0, W1, 0.92);
      const wsF = SkinKit.wing('f22w', [{ y: 0, d: 7.2, c: 9.6 }, W0, W1], { span: 6.9, dmin: 6.8, dmax: 17.2, base: '#737a80', le: [0.06, '#666d72'], spars: [0.25, 0.5, 0.72], ribs: 0.6, rough: [0.55, 0.12], grime: false, bump: 2.6 });
      const wSk = SkinKit.wingMat(wsF, { metalness: 0.28, clearcoat: 0.2 });
      const wR = SkinKit.planarUV(Km.merge([Km.panel(W0, f0, 0, 1, cg, af), Km.panel(f0, f1, 0, 0.78, cg, af), Km.panel(f1, a0, 0, 1, cg, af), Km.panel(a0, a1, 0, 0.75, cg, af), Km.panel(a1, W1, 0, 1, cg, Object.assign({ caps: [1] }, af))]), 6.9, 6.8, 17.2, cg);
      this.add(new THREE.Mesh(wR, wSk)); this.add(new THREE.Mesh(Km.mirror(wR), wSk));
      const surf = (A, B, fh, side, mat) => {
        let g = SkinKit.planarUV(Km.panel(A, B, fh, 1, cg, Object.assign({ caps: [0, 1] }, af)), 6.9, 6.8, 17.2, cg); const hA = Km.place(A, fh, 0, cg, V3()), hB = Km.place(B, fh, 0, cg, V3());
        if (side < 0) { g = Km.mirror(g); hA.x *= -1; hB.x *= -1; }
        return Km.hinged(g, hA, hB, this.root, mat);
      };
      this.parts.flapR = surf(f0, f1, 0.78, 1, wSk); this.parts.flapL = surf(f0, f1, 0.78, -1, wSk);
      this.parts.ailR = surf(a0, a1, 0.75, 1, wSk); this.parts.ailL = surf(a0, a1, 0.75, -1, wSk); this.flapMax = 20 * DEG;
      // ---- all-moving stabilators ----
      this.parts.stabs = [];
      for (const s of [1, -1]) {
        const A = { y: 1.25, d: 15.4, c: 3.7, z: 0.02, t: 0.04 }, B = { y: 4.35, d: 15.4 + 3.1 * tl, c: 1.15, z: 0.02, t: 0.035 };
        let g = Km.panel(A, B, 0, 1, cg, { t: 0.04, n: 10, caps: [0, 1] }); const hA = Km.place(A, 0.35, 0, cg, V3()), hB = V3(hA.x + 1, hA.y, hA.z);
        if (s < 0) { g = Km.mirror(g); hA.x *= -1; hB.x = hA.x - 1; }
        this.parts.stabs.push({ h: Km.hinged(g, hA, hB, this.root, wSk), s });
      }
      // ---- twin fins canted 28° out, with rudders ----
      const finTex = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#6c7379'; c.fillRect(0, 0, w, h); c.fillStyle = '#4a5056'; c.font = '700 64px "B612", Arial'; c.textAlign = 'center'; c.fillText('SF', w * 0.5, h * 0.58); c.font = '700 22px "B612", Arial'; c.fillText('AF 09-4191', w * 0.5, h * 0.78); }, { flipY: false });
      const finM = new THREE.MeshPhysicalMaterial({ map: finTex, roughness: 0.6, metalness: 0.28, clearcoat: 0.2 });
      const ct = Math.tan(28 * DEG), FA = { vert: true, y: 0.45, d: 13.2, c: 4.3, x: 1.25, t: 0.05 }, FB = { vert: true, y: 2.88, d: 14.5, c: 1.65, x: 1.25 + 2.43 * ct, t: 0.045 };
      const finR = Km.panel(FA, FB, 0, 0.7, cg, { t: 0.05, n: 10, caps: [1] }); this.add(new THREE.Mesh(finR, finM)); this.add(new THREE.Mesh(Km.mirror(finR), finM));
      const rudG = Km.panel(FA, FB, 0.7, 1, cg, { t: 0.05, caps: [0, 1] }), rA = Km.place(FA, 0.7, 0, cg, V3()), rB = Km.place(FB, 0.7, 0, cg, V3());
      this.parts.rudder = Km.hinged(rudG, rA, rB, this.root, finM);
      const rud2 = Km.hinged(Km.mirror(Km.panel(FA, FB, 0.7, 1, cg, { t: 0.05, caps: [0, 1] })), V3(-rA.x, rA.y, rA.z), V3(-rB.x, rB.y, rB.z), this.root, finM);
      // ---- canopy: one-piece bubble with the gold-tinted coating ----
      const can = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 18, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: srgb(0x7a6228), metalness: 0.7, roughness: 0.03, transparent: true, opacity: 0.66, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.6, depthWrite: false }));
      can.scale.set(0.46, 0.44, 1.55); can.position.set(0, 0.6, 3.5 - cg); can.renderOrder = 2; this.add(can); this.canopy = can;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.75, 0.45), M.dark); seat.position.set(0, 0.72, 3.9 - cg); seat.rotation.x = 0.4; seat.userData.fuselage = true; this.add(seat);
      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), new THREE.MeshStandardMaterial({ color: srgb(0x50574b), roughness: 0.6 })); helm.position.set(0, 0.95, 3.6 - cg); helm.userData.fuselage = true; this.add(helm);
      // ---- two-dimensional vectoring nozzles with reheat ----
      const nozM = new THREE.MeshStandardMaterial({ color: srgb(0x55524d), metalness: 0.75, roughness: 0.48 });
      this.flameMat = new THREE.ShaderMaterial({
        uniforms: { uAB: { value: 0 }, uN: { value: 0 }, uTime: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: GLSL_LD.vp + 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); ' + GLSL_LD.v + '}',
        fragmentShader: GLSL_LD.fp + 'uniform float uAB, uN, uTime; varying vec3 vP;\n void main(){ ' + GLSL_LD.f + ' float t = clamp(vP.z, 0.0, 1.0);\n'
          + ' float diamonds = 0.6 + 0.4 * sin(t * 36.0 - uTime * 32.0) * (1.0 - t);\n vec3 core = mix(vec3(1.4, 1.5, 2.6), vec3(2.6, 1.1, 0.35), smoothstep(0.1, 0.7, t));\n'
          + ' float a = (1.0 - t) * (1.0 - t) * diamonds * (0.4 + 0.6 * uAB) * (0.85 + 0.15 * sin(uTime * 61.0 + t * 9.0));\n gl_FragColor = vec4(core * a * uAB * 1.1, 1.0); }'
      });
      this.nozzles = []; this.nozzleGlow = [];
      for (const s of [1, -1]) {
        const ng = new THREE.Group(); ng.position.set(0.6 * s, 0.04, 17.8 - cg); this.add(ng); this.nozzles.push(ng);
        for (const y of [0.3, -0.3]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.06, 1.25), nozM); p.position.set(0, y * (y > 0 ? 1 : 1), 0.55); p.rotation.x = y > 0 ? 0.08 : -0.08; ng.add(p); }
        for (const x of [0.47, -0.47]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.62, 1.0), nozM); p.position.set(x, 0, 0.4); ng.add(p); }
        const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.12, 0.06, 0.035) })); glow.position.set(0, 0, 0.15); glow.rotation.y = Math.PI; ng.add(glow); this.nozzleGlow.push(glow);
        const fl = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1, 4, 1, true).rotateX(Math.PI / 2).rotateZ(Math.PI / 4).translate(0, 0, 0.5), this.flameMat); fl.scale.set(1.35, 0.75, 1);
        fl.position.set(0, 0, 1.1); fl.renderOrder = 4; fl.userData.noShadow = true; ng.add(fl); this.flames.push(fl);
        this.exhaust.push(V3(0.6 * s, 0.04, 19.2 - cg));
      }
      // ---- landing gear ----
      const mainG = s => {
        const piv = new THREE.Group(); piv.position.set(1.65 * s, -0.55, 10.3 - cg); this.add(piv);
        piv.add(Km.strut(V3(0, 0, 0), V3(0, -1.25, 0), 0.07, M.strut));
        const w = Km.wheel(0.4, 0.26, M.hub, M.tyre); w.position.set(0.05 * s, -1.25, 0); piv.add(w); piv.userData = { axis: 'z', s, wheels: [w] }; return piv;
      };
      this.parts.gearL = mainG(-1); this.parts.gearR = mainG(1);
      const ngp = new THREE.Group(); ngp.position.set(0, -0.42, 4.1 - cg); this.add(ngp);
      ngp.add(Km.strut(V3(0, 0, 0), V3(0, -1.46, 0), 0.055, M.strut));
      const nw = Km.wheel(0.32, 0.18, M.hub, M.tyre); nw.position.set(0, -1.46, 0); ngp.add(nw); this.parts.gearN = ngp;
      this.wheelSets = [{ w: [nw] }, { w: this.parts.gearL.userData.wheels }, { w: this.parts.gearR.userData.wheels }]; this.wheelR = [0.32, 0.4, 0.4];
      // nozzles follow the vectoring angle, the second rudder follows the first
      this.onUpdate = (dt, f) => { for (const n of this.nozzles) n.rotation.x = clamp(f.tv || 0, -0.36, 0.36); rud2.mesh.rotation.x = this.parts.rudder.mesh.rotation.x; };
      this.anchors = {
        navL: V3(-6.8, 0.0, 12.4 - cg), navR: V3(6.8, 0.0, 12.4 - cg), tail: V3(0, 0.2, 18.4 - cg),
        beacon: V3(0, 0.66, 10.5 - cg), landing: V3(0, -1.55, 4.1 - cg), strobeL: V3(-6.8, 0.05, 12.9 - cg), strobeR: V3(6.8, 0.05, 12.9 - cg),
        tipL: V3(-6.8, 0.0, 13.3 - cg), tipR: V3(6.8, 0.0, 13.3 - cg)
      };
    }
  };
  const reg = window.SkyfallAddons = window.SkyfallAddons || {}; (reg.aircraft = reg.aircraft || []).push(A);
})();
