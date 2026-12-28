// Skyfall add-on aircraft: P-51D Mustang — WWII piston fighter. Tailwheel, 1,490 hp supercharged V-12 driving a
// four-blade constant-speed propeller. Flight model data in aero body axes (x forward, y right, z down, metres from
// the CG); the 3D model is built at load time from the shared CAD kit (see AircraftVisual in flight.html).
(function () {
  'use strict';
  const D2R = Math.PI / 180;
  const A = {
    id: 'p51', name: 'P-51D Mustang', short: 'P-51D', klass: 'WWII piston fighter · tailwheel', law: 'direct', kind: 'light',
    blurb: '1,490 hp Merlin on a four-blade prop. Tail-dragger: feed in right rudder, raise the tail at 60 kt, fly it off at 100.',
    mEmpty: 3465, mPayload: 420, fuelMax: 733, fuelStart: 0.75, S: 21.65, b: 11.28, c: 2.06,
    Ixx: 8200, Iyy: 11500, Izz: 18500, Ixz: 300,
    CL0: 0.15, CLa: 5.0, CLq: 4.0, CLde: 0.4, aStall: 15 * D2R, aStallNeg: 12 * D2R, stallM: 30, CLmaxPost: 1.0, stallSlope: 2.6, spin: 0.75,
    CD0: 0.0163, K: 0.06, CDgear: 0.02, CDbeta: 0.2, mcrit: 0.72,
    Cm0: 0.03, Cma: -0.7, Cmq: -12, Cmde: -1.2, CmStall: -0.1,
    CYb: -0.42, CYdr: -0.2, Clb: -0.08, Clp: -0.45, Clr: 0.1, Clda: 0.16, Cldr: 0.005,
    Cnb: 0.08, Cnr: -0.12, Cnp: -0.03, Cndr: 0.075, Cnda: -0.02,
    deMax: 30 * D2R, deMin: -20 * D2R, daMax: 15 * D2R, drMax: 30 * D2R, surfRate: 80 * D2R, trimRange: 0.35,
    flaps: [{ n: 'UP', dCL: 0, dCD: 0, dA: 0, dCm: 0, vfe: 440 }, { n: '15°', dCL: 0.25, dCD: 0.01, dA: -0.5 * D2R, dCm: -0.03, vfe: 143 }, { n: '30°', dCL: 0.5, dCD: 0.03, dA: -1 * D2R, dCm: -0.055, vfe: 143 }, { n: '47°', dCL: 0.72, dCD: 0.065, dA: -1.5 * D2R, dCm: -0.08, vfe: 143 }],
    flapRate: 0.15, gearTime: 8, mmo: 0.8, vmo: 440, vne: 440, gLimit: 8, gLimitNeg: -4, crit: 0.85,
    engine: { type: 'piston', P: 1111000, eta: 0.85, Vs: 42, rpmMax: 3000, rpmIdle: 900, ffMax: 0.1, count: 1, torque: 0.07, pfactor: 0.022, torqueV: 1.4, zt: 0.05, cs: true, critAlt: 6500, dProp: 3.4, wash: 0.25, Iprop: 32, gear: 0.479 },
    // tailwheel layout: in the three-point attitude (11° nose up) the mains and the tailwheel touch together
    gear: [
      { p: [-5.7, 0, 0.875], k: 60000, c: 7000, steer: 25 * D2R, brake: false, tail: true },
      { p: [0.6, -1.83, 2.1], k: 210000, c: 21000, brake: true },
      { p: [0.6, 1.83, 2.1], k: 210000, c: 21000, brake: true }
    ],
    groundPitch: 11,
    contacts: [[3.3, 0, 1.68, 'propeller'], [-6.2, 0, 0.5, 'tail'], [0.1, -5.64, 0.17, 'wingtip'], [0.1, 5.64, 0.17, 'wingtip'], [1.0, 0, 0.6, 'belly'], [-2.5, 0, 0.98, 'belly'], [-6.4, 0, -1.6, 'fin']],
    eye: [-1.05, 0, -0.82], gearHeight: 1.95, sound: 'piston', vr: 95, vref: 105, vcruise: 280, cruiseAlt: 2500, rotPitch: 9, climbKt: 160, vmaxAlt: 7600,
    autopilot: false, cockpit: 'warbird', hud: 'none', camSize: 11, shadowExt: 9, call: 'Mustang', gLoc: 5.5, contrails: true, bankWarn: 180, pax: 1, boardS: 8, minRwy: 800,
    asiMax: 450, asi: [82, 143, 95, 330, 440],
    snd: { fires: 6, am: 0.5, blades: 4, gear: 0.479, vol: 1.6, tone: 0.8, propVol: 1.4, cabin: 1800 },

    build(K) {
      const { THREE, ModelKit: Km, SkinKit, canvasTex, bodyCanvas, sideText, srgb, lerp, DEG } = K;
      const M = this.mats, cg = 3.4, L = 9.83, V3 = (x, y, z) => new THREE.Vector3(x, y, z);
      const navy = this.liv.c1 || '#16233f', amber = this.liv.c2 || '#ffb547';
      // ---- fuselage: long Merlin cowl, cockpit, deep belly for the radiator, slim tail ----
      const body = [[0.35, 0.0, 0.34, 0.36, 0.36, 2], [0.9, 0.04, 0.42, 0.45, 0.47, 2.2], [1.8, 0.04, 0.45, 0.5, 0.52, 2.4], [2.8, 0.02, 0.46, 0.54, 0.58, 2.4], [3.6, 0.02, 0.46, 0.56, 0.62, 2.4],
        [4.5, 0.0, 0.44, 0.52, 0.66, 2.3], [5.6, 0.0, 0.38, 0.47, 0.64, 2.3], [6.6, 0.03, 0.3, 0.43, 0.5, 2.2], [7.8, 0.08, 0.2, 0.37, 0.32, 2.1], [8.9, 0.14, 0.11, 0.3, 0.18, 2], [9.83, 0.2, 0.03, 0.14, 0.04, 2]];
      // natural metal with painted panels: the colour canvas, plus a metalness canvas (white = bare aluminium)
      const paintPass = (c, W, H, metal) => {
        const X = d => d / L * W;
        c.fillStyle = metal ? '#ffffff' : '#c9cdd1'; c.fillRect(0, 0, W, H);
        if (!metal) { for (let i = 0; i < 40; i++) { const d = 0.4 + i * 0.24, t = ((i * 37) % 11 - 5) / 220; c.fillStyle = t > 0 ? 'rgba(255,255,255,' + t + ')' : 'rgba(0,0,0,' + (-t) + ')'; c.fillRect(X(d), 0, X(0.24), H); } }
        const P = col => (c.fillStyle = metal ? '#000000' : col);
        // nose band: checkers in the house colours
        for (let i = 0; i < 4; i++) for (let j = 0; j < 16; j++) { P((i + j) % 2 ? navy : amber); c.fillRect(X(0.35 + i * 0.14), H * j / 16, X(0.14) + 1, H / 16 + 1); }
        // anti-glare panel ahead of the windscreen
        P('#3c4232'); c.fillRect(X(0.95), 0, X(3.0), H * 0.07); c.fillRect(X(0.95), H * 0.93, X(3.0), H * 0.07);
        // stripes round the rear fuselage
        for (let k = 0; k < 5; k++) { P(k % 2 ? '#111214' : '#f2f2ee'); c.fillRect(X(6.25 + k * 0.17), 0, X(0.17) + 1, H); }
        // rudder trim tab and fin cap are separate parts; side code letters and registration
        for (const s of [1, -1]) {
          const yc = a => H * (s > 0 ? a : 1 - a);
          if (!metal) { sideText(c, 'SF', X(5.35), yc(0.26), 70, s, '#111214', '700 70px "B612", Arial'); sideText(c, 'N51SF', X(8.3), yc(0.3), 26, s, '#111214', '700 26px "B612", Arial'); }
          else { c.fillStyle = '#000'; c.fillRect(X(5.0), yc(0.22) - 40, X(0.75), 80); c.fillRect(X(7.9), yc(0.3) - 16, X(0.8), 32); }
          P(navy); c.beginPath(); c.arc(X(7.2), yc(0.25), 34, 0, Math.PI * 2); c.fill();
          if (!metal) { c.fillStyle = amber; c.beginPath(); for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * 4 * Math.PI / 5; c.lineTo(X(7.2) + Math.cos(a) * 28, yc(0.25) + Math.sin(a) * 28); } c.closePath(); c.fill(); }
        }
        if (!metal) { c.strokeStyle = 'rgba(30,34,38,0.35)'; c.lineWidth = 1.4; for (const d of [0.95, 1.6, 2.3, 3.0, 3.9, 5.0, 6.2, 7.2, 8.3]) { c.beginPath(); c.moveTo(X(d), 0); c.lineTo(X(d), H); c.stroke(); } }
      };
      const liv = bodyCanvas(2048, 512, (c, W, H) => paintPass(c, W, H, false));
      const metMap = bodyCanvas(1024, 256, (c, W, H) => paintPass(c, W, H, true)); metMap.encoding = THREE.LinearEncoding;
      const sk = SkinKit.body('p51', { L, frames: [0.95, 1.6, 2.3, 3.0, 3.9, 5.0, 5.6, 6.2, 7.2, 8.3, 9.2], seams: [0.1, 0.22, 0.38, 0.5, 0.62, 0.78, 0.9], rivet: 0.04, rough: [0.26, 0.1], bump: 2.4,
        doors: [[1.0, 0.9, 0.18, 0.32], [1.0, 0.9, 0.68, 0.82], [5.6, 0.5, 0.2, 0.3]] });
      const bm = new THREE.MeshPhysicalMaterial({ map: liv, metalnessMap: metMap, metalness: 0.85, roughness: 1, roughnessMap: sk.roughnessMap, normalMap: sk.normalMap, normalScale: new THREE.Vector2(0.5, 0.5), clearcoat: 0.25, clearcoatRoughness: 0.3, envMapIntensity: 1.25 });
      const fus = this.add(new THREE.Mesh(Km.body(body, cg, 48, 5), bm)); fus.userData.fuselage = true;
      const metal = new THREE.MeshPhysicalMaterial({ color: srgb(0xc6cace), metalness: 0.85, roughness: 0.3, clearcoat: 0.25, envMapIntensity: 1.25 });
      // belly radiator scoop, with its intake
      this.add(new THREE.Mesh(Km.body([[4.2, -0.78, 0.3, 0.12, 0.2, 2.6], [4.8, -0.8, 0.33, 0.16, 0.24, 2.6], [5.9, -0.76, 0.32, 0.14, 0.22, 2.6], [7.0, -0.58, 0.2, 0.08, 0.12, 2.4]], cg, 24, 3), metal));
      { const mouth = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.3), M.black); mouth.position.set(0, -0.79, 4.21 - cg); mouth.rotation.y = Math.PI; this.add(mouth); }
      // exhaust stacks either side of the cowl
      const stackM = new THREE.MeshStandardMaterial({ color: srgb(0x3a3430), metalness: 0.6, roughness: 0.6 });
      for (const s of [1, -1]) for (let k = 0; k < 6; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.12), stackM); m.position.set(0.44 * s, 0.22, 0.95 + k * 0.2 - cg); this.add(m); }
      // ---- laminar-flow wing: straight leading edge, swept-forward trailing edge, 5° dihedral ----
      const dh = Math.tan(5 * DEG);
      const W0 = { y: 0.45, d: 2.25, c: 2.68, z: -0.62, tw: 1.0, t: 0.15 }, W1 = { y: 2.0, d: 2.35, c: 2.32, z: -0.62 + 1.55 * dh, tw: 0.5, t: 0.14 }, W2 = { y: 5.64, d: 2.66, c: 1.25, z: -0.62 + 5.19 * dh, tw: -1.0, t: 0.115 };
      const af = { t: 0.15, m: 0.016, p: 0.5, n: 16 }, ls = (A, B, u) => ({ y: lerp(A.y, B.y, u), d: lerp(A.d, B.d, u), c: lerp(A.c, B.c, u), z: lerp(A.z, B.z, u), tw: lerp(A.tw, B.tw, u), t: lerp(A.t, B.t, u) });
      const fo = ls(W1, W2, 0.42), a0 = ls(W1, W2, 0.46), a1 = ls(W1, W2, 0.94);
      const ws = SkinKit.wing('p51w', [{ y: 0, d: 2.25, c: 2.68 }, W0, W1, W2], { span: 5.7, dmin: 2.1, dmax: 5.05, base: '#c5c9cd', spars: [0.2, 0.62], ribs: 0.3, rough: [0.26, 0.1], tip: [5.5, navy], grime: true, bump: 2.6 });
      const wSk = SkinKit.wingMat(ws, { metalness: 0.82, clearcoat: 0.25, envMapIntensity: 1.25 });
      const wR = SkinKit.planarUV(Km.merge([Km.panel(Object.assign({}, W0, { y: 0.0 }), W0, 0, 1, cg, af), Km.panel(W0, W1, 0, 0.75, cg, af), Km.panel(W1, fo, 0, 0.75, cg, af), Km.panel(fo, a0, 0, 1, cg, af), Km.panel(a0, a1, 0, 0.76, cg, af), Km.panel(a1, W2, 0, 1, cg, Object.assign({ caps: [1] }, af))]), 5.7, 2.1, 5.05, cg);
      this.add(new THREE.Mesh(wR, wSk)); this.add(new THREE.Mesh(Km.mirror(wR), wSk));
      const surf = (A, B, f0, side, mat) => {
        let g = SkinKit.planarUV(Km.panel(A, B, f0, 1, cg, Object.assign({ caps: [0, 1] }, af)), 5.7, 2.1, 5.05, cg); const hA = Km.place(A, f0, 0, cg, V3()), hB = Km.place(B, f0, 0, cg, V3());
        if (side < 0) { g = Km.mirror(g); hA.x *= -1; hB.x *= -1; }
        return Km.hinged(g, hA, hB, this.root, mat);
      };
      this.parts.flapR = [surf(W0, W1, 0.75, 1, wSk), surf(W1, fo, 0.75, 1, wSk)]; this.parts.flapL = [surf(W0, W1, 0.75, -1, wSk), surf(W1, fo, 0.75, -1, wSk)];
      this.parts.ailR = surf(a0, a1, 0.76, 1, wSk); this.parts.ailL = surf(a0, a1, 0.76, -1, wSk); this.flapMax = 47 * DEG;
      // ---- tail ----
      const HS0 = { y: 0.15, d: 8.0, c: 1.55, z: 0.12, t: 0.1 }, HS1 = { y: 2.4, d: 8.42, c: 0.85, z: 0.12, t: 0.09 };
      const hs = Km.panel(HS0, HS1, 0, 0.62, cg, { t: 0.1, caps: [1] }); this.add(new THREE.Mesh(hs, metal)); this.add(new THREE.Mesh(Km.mirror(hs), metal));
      this.parts.elev = [surf(HS0, HS1, 0.62, 1, metal), surf(HS0, HS1, 0.62, -1, metal)];
      const finM = new THREE.MeshPhysicalMaterial({ map: canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#c9cdd1'; c.fillRect(0, 0, w, h); c.fillStyle = navy; c.fillRect(0, 0, w, h * 0.26); c.fillStyle = '#111214'; c.font = '700 40px "B612", Arial'; c.textAlign = 'center'; c.fillText('451', w * 0.45, h * 0.62); }, { flipY: false }), metalness: 0.75, roughness: 0.32, clearcoat: 0.25 });
      const VF0 = { vert: true, y: 0.25, d: 7.7, c: 1.95, t: 0.1 }, VF1 = { vert: true, y: 1.6, d: 8.75, c: 0.85, t: 0.09 };
      this.add(new THREE.Mesh(Km.panel(VF0, VF1, 0, 0.68, cg, { t: 0.1, caps: [1] }), finM));
      this.add(new THREE.Mesh(Km.panel({ vert: true, y: 0.22, d: 6.6, c: 2.2, t: 0.05 }, { vert: true, y: 0.5, d: 7.5, c: 1.0, t: 0.05 }, 0, 1, cg, { t: 0.05, caps: [1] }), metal)); // dorsal fillet
      this.parts.rudder = Km.hinged(Km.panel(VF0, VF1, 0.68, 1, cg, { t: 0.1, caps: [0, 1] }), Km.place(VF0, 0.68, 0, cg, V3()), Km.place(VF1, 0.68, 0, cg, V3()), this.root, finM);
      // ---- bubble canopy, windscreen frame, pilot ----
      const glassM = new THREE.MeshPhysicalMaterial({ color: srgb(0x223038), metalness: 0.1, roughness: 0.03, transparent: true, opacity: 0.42, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.0, depthWrite: false });
      const can = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 16, 0, Math.PI * 2, 0, Math.PI / 2), glassM); can.scale.set(0.4, 0.55, 1.1); can.position.set(0, 0.5, 4.55 - cg); can.renderOrder = 2; this.add(can); this.canopy = can;
      { const bow = new THREE.Mesh(new THREE.TorusGeometry(1, 0.028, 8, 32, Math.PI), M.dark); bow.scale.set(0.4, 0.55, 1); bow.position.set(0, 0.5, 3.75 - cg); bow.userData.fuselage = true; this.add(bow); }
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.6, 0.12), M.dark); seat.position.set(0, 0.5, 4.95 - cg); seat.userData.fuselage = true; this.add(seat);
      const helm = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), new THREE.MeshStandardMaterial({ color: srgb(0x4a3a2a), roughness: 0.7 })); helm.position.set(0, 0.84, 4.6 - cg); helm.userData.fuselage = true; this.add(helm);
      // ---- spinner and four-blade propeller (the update loop spins this.blades and fades in the disc) ----
      const prop = new THREE.Group(); prop.position.set(0, 0.02, 0.1 - cg); this.add(prop);
      prop.add(new THREE.Mesh(Km.lathe([[0.001, -0.45], [0.16, -0.35], [0.3, -0.08], [0.35, 0.2], [0.34, 0.33]], 28), new THREE.MeshPhysicalMaterial({ color: srgb(parseInt(amber.slice(1), 16)), roughness: 0.3, clearcoat: 0.8 })));
      const bladeM = new THREE.MeshStandardMaterial({ color: srgb(0x141516), roughness: 0.55, metalness: 0.25 }), tipM = new THREE.MeshStandardMaterial({ color: srgb(0xe8c21a), roughness: 0.5 });
      this.blades = new THREE.Group(); prop.add(this.blades);
      for (const rot of [0, Math.PI / 2]) {
        const pair = new THREE.Group(); pair.rotation.z = rot; this.blades.add(pair);
        for (const s of [1, -1]) {
          const bl = [{ vert: true, y: 0.28 * s, d: 0.3, c: 0.22, tw: 48 * s }, { vert: true, y: 0.9 * s, d: 0.3, c: 0.27, tw: 64 * s }, { vert: true, y: 1.55 * s, d: 0.3, c: 0.2, tw: 74 * s }, { vert: true, y: 1.7 * s, d: 0.3, c: 0.12, tw: 76 * s }];
          pair.add(new THREE.Mesh(Km.merge([Km.panel(bl[0], bl[1], 0, 1, 0.3, { t: 0.12 }), Km.panel(bl[1], bl[2], 0, 1, 0.3, { t: 0.1 })]), bladeM));
          pair.add(new THREE.Mesh(Km.panel(bl[2], bl[3], 0, 1, 0.3, { t: 0.09, caps: [1] }), tipM));
        }
      }
      this.propDisc = new THREE.Mesh(new THREE.CircleGeometry(1.7, 56), new THREE.MeshBasicMaterial({ color: 0x111111, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
      this.propDisc.position.z = 0.02; prop.add(this.propDisc); this.prop = prop;
      // ---- landing gear: wide-track mains folding inward, steerable tailwheel folding up ----
      const mainG = s => {
        const piv = new THREE.Group(); piv.position.set(1.7 * s, -0.6, 2.8 - cg); this.add(piv);
        piv.add(Km.strut(V3(0, 0, 0), V3(0.13 * s, -1.15, -0.05), 0.055, M.strut));
        const w = Km.wheel(0.35, 0.18, M.hub, M.tyre); w.position.set(0.13 * s, -1.15, -0.05); piv.add(w);
        const door = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.9, 0.55), metal); door.position.set(0.04 * s, -0.55, -0.02); piv.add(door);
        piv.userData = { axis: 'z', s, wheels: [w] }; return piv;
      };
      const gL = this.parts.gearL = mainG(-1), gR = this.parts.gearR = mainG(1);
      const tw = new THREE.Group(); tw.position.set(0, -0.2, 9.0 - cg); this.add(tw);
      const tws = new THREE.Group(); tw.add(tws); tws.add(Km.strut(V3(0, 0, 0), V3(0, -0.5, 0.1), 0.035, M.strut));
      const twh = Km.wheel(0.16, 0.08, M.hub, M.tyre); twh.position.set(0, -0.52, 0.1); tws.add(twh);
      this.parts.steer = tws; this.parts.steerSign = -1;
      this.wheelSets = [{ w: [twh] }, { w: gL.userData.wheels }, { w: gR.userData.wheels }]; this.wheelR = [0.16, 0.35, 0.35];
      this.customGear = g => { const up = 1 - g; for (const p of [gL, gR]) { p.rotation.z = -up * 1.55 * p.userData.s; p.visible = g > 0.03; } tw.rotation.x = -up * 1.3; tw.visible = g > 0.03; };
      const tipY = W2.z;
      this.anchors = {
        navL: V3(-5.66, tipY, 3.3 - cg), navR: V3(5.66, tipY, 3.3 - cg), tail: V3(0, 0.25, 9.85 - cg),
        beacon: V3(0, 1.62, 8.9 - cg), landing: V3(-2.3, -0.55, 2.4 - cg), strobeL: V3(-5.68, tipY, 3.5 - cg), strobeR: V3(5.68, tipY, 3.5 - cg),
        tipL: V3(-5.64, tipY, 3.9 - cg), tipR: V3(5.64, tipY, 3.9 - cg)
      };
    }
  };
  const reg = window.SkyfallAddons = window.SkyfallAddons || {}; (reg.aircraft = reg.aircraft || []).push(A);
})();
