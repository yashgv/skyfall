// Skyfall add-on aircraft: Concorde — supersonic airliner. Ogival slender delta with vortex lift (high-alpha
// approaches), four Olympus 593 turbojets with reheat and variable intakes for Mach 2 cruise, droop nose on the
// flap lever. Flight model data in aero body axes (x forward, y right, z down, metres from the CG); the 3D model
// is built at load time from the shared CAD kit (AircraftVisual).
(function () {
  'use strict';
  const D2R = Math.PI / 180;
  const A = {
    id: 'concorde', name: 'Concorde', short: 'Concorde', klass: 'Supersonic delta-wing airliner', law: 'airbus', kind: 'airliner',
    blurb: 'Mach 2.02 at 58,000 ft. Reheat for take-off and the transonic push, a 13° nose-up approach riding vortex lift. F / V droop the nose.',
    mEmpty: 78700, mPayload: 11000, fuelMax: 95600, fuelStart: 0.38, S: 358.25, b: 25.6, c: 14.0,
    Ixx: 1.9e6, Iyy: 21e6, Izz: 23e6, Ixz: 0.3e6,
    CL0: 0.0, CLa: 2.45, CLq: 2.0, CLde: 0.3, vortex: 2.6, aStall: 23 * D2R, aStallNeg: 15 * D2R, stallM: 22, CLmaxPost: 1.2, stallSlope: 1.0, spin: 0.35,
    CLaM: [[0, 1], [0.6, 1.08], [0.95, 1.18], [1.15, 1.12], [1.5, 0.98], [2.0, 0.82], [2.4, 0.74]],
    CD0: 0.0098, K: 0.19, CDgear: 0.012, CDbeta: 0.2, mcrit: 0.93, supersonic: true, waveCD: 0.0085, waveCD2: 0.0, Ksup: 0.75,
    Cm0: 0.0, Cma: -0.6, Cmq: -4.5, Cmde: -1.0, CmStall: -0.08,
    CYb: -0.6, CYdr: -0.15, Clb: -0.08, Clp: -0.25, Clr: 0.06, Clda: 0.08, Cldr: 0.008,
    Cnb: 0.1, Cnr: -0.2, Cnp: -0.02, Cndr: 0.07, Cnda: -0.006,
    deMax: 25 * D2R, deMin: -17 * D2R, daMax: 20 * D2R, drMax: 30 * D2R, surfRate: 40 * D2R, trimRange: 0.2,
    // the 'flap' lever drives the droop nose and visor: up, 5° (take-off / taxi), 12.5° (landing)
    flaps: [{ n: 'NOSE UP', dCL: 0, dCD: 0, dA: 0, dCm: 0, vfe: 530 }, { n: 'NOSE 5°', dCL: 0.0, dCD: 0.0012, dA: 0, dCm: 0, vfe: 325 }, { n: 'NOSE 12.5°', dCL: 0.0, dCD: 0.003, dA: 0, dCm: 0, vfe: 270 }],
    flapRate: 0.25, gearTime: 12, mmo: 2.04, vmo: 530, vne: 560, gLimit: 2.5, gLimitNeg: -1, crit: 0.7,
    engine: { type: 'afterburner', count: 4, Tmil: 139400, Tab: 169200, idle: 0.05, spoolUp: 0.3, spoolDn: 0.4, tsfc: 3.0e-5, tsfcAB: 5.0e-5, zt: 1.0, lapse: 0.68, ram: 0.2, ramAB: 0.24, inlet: [2.04, 2.4], rev: 0.25 },
    gear: [
      { p: [14.8, 0, 6.2], k: 1.1e6, c: 0.2e6, steer: 60 * D2R, brake: false, nose: true },
      { p: [-3.4, -3.85, 6.2], k: 3.2e6, c: 0.8e6, brake: true },
      { p: [-3.4, 3.85, 6.2], k: 3.2e6, c: 0.8e6, brake: true }
    ],
    contacts: [[31.0, 0, 0.5, 'nose'], [-19.9, 0, 1.6, 'tail'], [-23.0, 0, 0.4, 'tail'], [-27.0, 0, -0.8, 'tail'], [-28.6, 0, -1.29, 'tail'], [-14.0, -12.8, 1.15, 'wingtip'], [-14.0, 12.8, 1.15, 'wingtip'], [-4.7, -4.5, 2.67, 'engine'], [-4.7, 4.5, 2.67, 'engine'], [-16.6, -4.5, 2.17, 'engine'], [-16.6, 4.5, 2.17, 'engine'], [-18.2, -4.5, 1.74, 'engine'], [-18.2, 4.5, 1.74, 'engine'], [-19.8, -4.5, 1.54, 'engine'], [-19.8, 4.5, 1.54, 'engine'], [4.0, 0, 1.5, 'belly'], [-12, 0, 1.5, 'belly'], [-21.5, 0, -6.0, 'fin']],
    eye: [25.4, -0.42, -1.05], gearHeight: 6.2, sound: 'fighter', vr: 199, vref: 162, vcruise: 330, cruiseAlt: 4500, rotPitch: 13, climbKt: 300,
    flareTh: 10.5, geLift: 0.6, landFlap: 2, apprFlap: 2, toFlap: 1, toFlaps: [1], configWarn: false, cruiseMach: 2.02, cruiseFL: 17500, aStallWarnMargin: 2,
    autopilot: true, cockpit: 'concorde', camSize: 46, shadowExt: 38, rwyOffset: 50, pax: 100, boardS: 30, minRwy: 2800, call: 'Concorde', lightK: 1.8, vortexK: 1.2,
    snd: { pitch: 0.7, vol: 1.35, cabin: 1500, whine: 0.5 },

    build(K) {
      const { THREE, ModelKit: Km, SkinKit, canvasTex, bodyCanvas, sideText, srgb, lerp, clamp, DEG, mulberry32, GLSL_LD } = K;
      const M = this.mats, cg = 33.0, LV = this.liv, L = 61.66, V3 = (x, y, z) => new THREE.Vector3(x, y, z);
      const navy = LV.c1 || '#16233f', amber = LV.c2 || '#ffb547';
      // ---- fuselage: 2.9 m slender tube; the first 6.6 m is the droop nose on its own hinge ----
      const nose = [[0, 0.0, 0, 0, 0, 2], [0.6, -0.02, 0.11, 0.11, 0.11, 2], [1.6, -0.04, 0.29, 0.29, 0.29, 2], [3.0, -0.04, 0.55, 0.56, 0.55, 2], [4.6, 0.0, 0.82, 0.86, 0.82, 2], [6.6, 0.06, 1.08, 1.18, 1.08, 2]];
      const body = [[6.6, 0.06, 1.08, 1.18, 1.08, 2], [8.5, 0.1, 1.28, 1.45, 1.35, 2], [11, 0.12, 1.42, 1.62, 1.55, 2], [14, 0.12, 1.44, 1.66, 1.6, 2], [30, 0.12, 1.44, 1.66, 1.6, 2], [42, 0.12, 1.44, 1.66, 1.6, 2],
        [50, 0.2, 1.3, 1.5, 1.35, 2], [56, 0.45, 0.95, 1.1, 0.85, 2], [60, 1.1, 0.45, 0.45, 0.3, 2], [61.66, 1.35, 0.08, 0.08, 0.06, 2]];
      const winD = []; for (let d = 11.2; d < 46.5; d += 0.55) { if (Math.abs(d - 27.5) < 0.5) continue; winD.push(d); }
      const liv = bodyCanvas(4096, 1024, (c, W, H) => {
        const X = d => d / L * W;
        c.fillStyle = '#f7f7f5'; c.fillRect(0, 0, W, H);
        { const g = c.createLinearGradient(0, H * 0.4, 0, H * 0.5); g.addColorStop(0, '#f7f7f5'); g.addColorStop(1, '#d9dcdf'); c.fillStyle = g; c.fillRect(0, H * 0.4, W, H * 0.1); const g2 = c.createLinearGradient(0, H * 0.6, 0, H * 0.5); g2.addColorStop(0, '#f7f7f5'); g2.addColorStop(1, '#d9dcdf'); c.fillStyle = g2; c.fillRect(0, H * 0.5, W, H * 0.1); }
        for (const s of [1, -1]) {
          const yc = a => H * (s > 0 ? a : 1 - a);
          // a long sweep in the house colours rising into the tail
          c.fillStyle = navy; c.beginPath(); c.moveTo(X(8), yc(0.33)); c.bezierCurveTo(X(25), yc(0.34), X(45), yc(0.32), X(61.7), yc(0.08)); c.lineTo(X(61.7), yc(0.14)); c.bezierCurveTo(X(45), yc(0.36), X(25), yc(0.355), X(8), yc(0.345)); c.closePath(); c.fill();
          c.fillStyle = amber; c.beginPath(); c.moveTo(X(10), yc(0.355)); c.bezierCurveTo(X(28), yc(0.365), X(46), yc(0.35), X(61.7), yc(0.16)); c.lineTo(X(61.7), yc(0.18)); c.bezierCurveTo(X(46), yc(0.37), X(28), yc(0.375), X(10), yc(0.365)); c.closePath(); c.fill();
          c.fillStyle = '#0e151c';
          c.beginPath(); c.moveTo(X(6.62), yc(0.12)); c.lineTo(X(7.0), yc(0.07)); c.lineTo(X(7.7), yc(0.075)); c.lineTo(X(7.7), yc(0.14)); c.closePath(); c.fill(); // flight deck side glass
          for (const d of winD) { c.beginPath(); c.ellipse(X(d), yc(0.19), 5.5, 9.5, 0, 0, Math.PI * 2); c.fill(); }
          c.strokeStyle = 'rgba(40,46,52,0.55)'; c.lineWidth = 2;
          for (const d of [9.2, 27.2, 44.6]) { c.beginPath(); c.roundRect ? c.roundRect(X(d), yc(s > 0 ? 0.11 : 0.28), X(0.85), H * 0.17, 8) : c.rect(X(d), yc(s > 0 ? 0.11 : 0.28), X(0.85), H * 0.17); c.stroke(); }
          sideText(c, LV.name, X(20), yc(0.125), 96, s, navy, '700 96px "Saira Semi Condensed", Arial');
          sideText(c, 'SF-ONIC', X(57), yc(0.26), 24, s, navy, '700 24px "B612", Arial');
        }
        // windscreen and visor on the crown
        c.fillStyle = '#0e151c'; c.fillRect(X(6.62), 0, X(1.0), H * 0.07); c.fillRect(X(6.62), H * 0.93, X(1.0), H * 0.07);
        { const r = mulberry32(2002); for (let d = 7; d < 60; d += 2.4) for (const [a0, a1] of [[0.05, 0.16], [0.16, 0.3], [0.7, 0.84], [0.84, 0.95]]) { const t = (r() - 0.5) * 0.035; c.fillStyle = t > 0 ? 'rgba(255,255,255,' + t + ')' : 'rgba(0,0,0,' + (-t) + ')'; c.fillRect(X(d), H * a0, X(2.4), H * (a1 - a0)); } }
        c.strokeStyle = 'rgba(0,0,0,0.09)'; c.lineWidth = 1.4;
        for (let d = 7; d < 61; d += 2.6) { c.beginPath(); c.moveTo(X(d), 0); c.lineTo(X(d), H); c.stroke(); }
        for (const a of [0.08, 0.3, 0.45, 0.55, 0.7, 0.92]) { c.beginPath(); c.moveTo(0, H * a); c.lineTo(W, H * a); c.stroke(); }
      });
      const winA = []; for (const d of winD) winA.push([d, 0.19, 3.0, 4.9], [d, 0.81, 3.0, 4.9]);
      const frA = []; for (let d = 7; d < 61; d += 1.3) frA.push(d);
      const fsk = SkinKit.body('concorde', { L, frames: frA, seams: [0.08, 0.2, 0.3, 0.45, 0.55, 0.7, 0.8, 0.92], rivet: 0.09, rough: [0.26, 0.07], windows: winA,
        doors: [[9.2, 0.85, 0.11, 0.28], [9.2, 0.85, 0.72, 0.89], [27.2, 0.85, 0.11, 0.28], [27.2, 0.85, 0.72, 0.89], [44.6, 0.85, 0.11, 0.28], [44.6, 0.85, 0.72, 0.89]], glass: [[6.62, 7.7, 0.0, 0.14], [6.62, 7.7, 0.86, 1.0]] });
      const bm = this.paint(liv, { roughness: 1, roughnessMap: fsk.roughnessMap, normalMap: fsk.normalMap, normalScale: new THREE.Vector2(0.4, 0.4), clearcoat: 0.8 });
      const fus = this.add(new THREE.Mesh(Km.body(body, cg, 64, 4), bm)); fus.userData.fuselage = true;
      // droop nose: hinged under the windscreen frame
      const noseM = new THREE.MeshPhysicalMaterial({ color: srgb(0xf7f7f5), roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.15, metalness: 0.04 });
      const hinge = V3(0, -0.85, 6.6 - cg), ng0 = Km.body(nose, cg, 48, 4); ng0.translate(-hinge.x, -hinge.y, -hinge.z);
      const nosePiv = new THREE.Group(); nosePiv.position.copy(hinge); this.root.add(nosePiv);
      const noseMesh = new THREE.Mesh(ng0, noseM); noseMesh.userData.fuselage = true; nosePiv.add(noseMesh); this.extParts.push(noseMesh);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.6, 16).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: srgb(0x2a2d30), roughness: 0.5, metalness: 0.4 }));
      tip.position.set(0, 0.85, -6.6 + 0.25); tip.userData.fuselage = true; nosePiv.add(tip); this.extParts.push(tip);
      this.parts.nose = nosePiv;
      // ---- ogival delta: straight trailing edge, leading edge curving from a sharp root sweep out to the tip ----
      const W = [{ y: 1.3, d: 16.5, c: 33.0, z: -0.95, t: 0.03 }, { y: 3.2, d: 24.0, c: 25.6, z: -0.95, t: 0.03 }, { y: 5.6, d: 32.0, c: 17.8, z: -0.98, t: 0.03 },
        { y: 8.4, d: 38.0, c: 11.9, z: -1.02, t: 0.03 }, { y: 11.0, d: 42.6, c: 7.4, z: -1.08, t: 0.032 }, { y: 12.8, d: 46.6, c: 3.2, z: -1.15, t: 0.035 }];
      const af = { t: 0.03, m: 0.004, p: 0.5, n: 18 };
      const ev = [[W[1], W[2], 2.4], [W[2], W[3], 2.2], [W[3], W[4], 1.9]]; // elevon spans with their chord in metres
      const wsk = SkinKit.wing('concw', [{ y: 0, d: 16.5, c: 33.0 }, ...W], { span: 12.9, dmin: 16.0, dmax: 50.2, base: '#eceeef', spars: [0.3, 0.55, 0.78], ribs: 0.9, rough: [0.3, 0.08], grime: true, bump: 2.0 });
      const wingS = SkinKit.wingMat(wsk, { metalness: 0.06, clearcoat: 0.5 });
      const parts = [Km.panel(W[0], W[1], 0, 1, cg, af)];
      for (const [A, B, ce] of ev) parts.push(Km.panel(A, B, 0, 1 - ce / ((A.c + B.c) / 2), cg, af));
      parts.push(Km.panel(W[4], W[5], 0, 1, cg, Object.assign({ caps: [1] }, af)));
      const wR = SkinKit.planarUV(Km.merge(parts), 12.9, 16.0, 50.2, cg); this.add(new THREE.Mesh(wR, wingS)); this.add(new THREE.Mesh(Km.mirror(wR), wingS));
      this.parts.elevons = [];
      for (const [A, B, ce] of ev) for (const s of [1, -1]) {
        const f0 = 1 - ce / ((A.c + B.c) / 2); let g = SkinKit.planarUV(Km.panel(A, B, f0, 1, cg, Object.assign({ caps: [0, 1] }, af)), 12.9, 16.0, 50.2, cg);
        const hA = Km.place(A, f0, 0, cg, V3()), hB = Km.place(B, f0, 0, cg, V3()); if (s < 0) { g = Km.mirror(g); hA.x *= -1; hB.x *= -1; }
        this.parts.elevons.push({ h: Km.hinged(g, hA, hB, this.root, wingS), s });
      }
      // ---- fin and rudder ----
      const VF0 = { vert: true, y: 1.5, d: 44.0, c: 13.0, t: 0.035 }, VF1 = { vert: true, y: 6.0, d: 51.5, c: 5.2, t: 0.035 };
      const finTex = canvasTex(1024, 1024, (c, w, h) => {
        if (this.liv.name === 'SKYFALL') { c.fillStyle = navy; c.fillRect(0, 0, w, h); K.Brand.fin(c, w, h, VF0, VF1, { r: 0.2, y: 0.46 }); return; }
        c.scale(w / 512, h / 512); w = h = 512;
        c.fillStyle = '#f7f7f5'; c.fillRect(0, 0, w, h);
        c.fillStyle = navy; c.beginPath(); c.moveTo(0, h * 0.95); c.bezierCurveTo(w * 0.4, h * 0.8, w * 0.7, h * 0.45, w, h * 0.1); c.lineTo(w, h); c.lineTo(0, h); c.closePath(); c.fill();
        c.fillStyle = amber; c.beginPath(); c.moveTo(0, h * 0.9); c.bezierCurveTo(w * 0.4, h * 0.75, w * 0.7, h * 0.4, w, h * 0.04); c.lineTo(w, h * 0.09); c.bezierCurveTo(w * 0.7, h * 0.45, w * 0.4, h * 0.8, 0, h * 0.94); c.closePath(); c.fill();
        c.strokeStyle = navy; c.lineWidth = 12; c.beginPath(); c.arc(w * 0.42, h * 0.5, w * 0.13, 0, Math.PI * 2); c.stroke();
      }, { flipY: false });
      const fM = new THREE.MeshPhysicalMaterial({ map: finTex, roughness: 0.3, clearcoat: 0.75 });
      this.add(new THREE.Mesh(Km.panel(VF0, VF1, 0, 0.74, cg, { t: 0.035, caps: [1], span: 10 }), fM));
      this.parts.rudder = Km.hinged(Km.panel(VF0, VF1, 0.74, 1, cg, { t: 0.035, caps: [0, 1], span: 10 }), Km.place(VF0, 0.74, 0, cg, V3()), Km.place(VF1, 0.74, 0, cg, V3()), this.root, fM);
      // ---- engines: two boxy nacelles, two Olympus 593s each, intakes ahead, nozzles past the trailing edge ----
      const nacM = new THREE.MeshPhysicalMaterial({ color: srgb(0xe9ebec), roughness: 0.34, clearcoat: 0.6, metalness: 0.08 });
      const nozM = new THREE.MeshStandardMaterial({ color: srgb(0x6b645c), metalness: 0.85, roughness: 0.4 });
      const nac = [[37.7, -1.75, 1.48, 0.58, 0.92, 4], [39.3, -1.76, 1.52, 0.62, 0.98, 4], [46.0, -1.7, 1.5, 0.62, 0.93, 4], [49.6, -1.45, 1.44, 0.62, 0.72, 4], [51.2, -1.22, 1.36, 0.52, 0.52, 4]];
      this.flameMat = new THREE.ShaderMaterial({
        uniforms: { uAB: { value: 0 }, uN: { value: 0 }, uTime: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: GLSL_LD.vp + 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); ' + GLSL_LD.v + '}',
        fragmentShader: GLSL_LD.fp + 'uniform float uAB, uN, uTime; varying vec3 vP;\n void main(){ ' + GLSL_LD.f + ' float t = clamp(vP.z, 0.0, 1.0);\n'
          + ' float diamonds = 0.6 + 0.4 * sin(t * 30.0 - uTime * 28.0) * (1.0 - t);\n vec3 core = mix(vec3(1.5, 1.4, 2.2), vec3(2.6, 1.0, 0.3), smoothstep(0.05, 0.6, t));\n'
          + ' float a = (1.0 - t) * (1.0 - t) * diamonds * (0.4 + 0.6 * uAB) * (0.85 + 0.15 * sin(uTime * 57.0 + t * 9.0));\n gl_FragColor = vec4(core * a * uAB * 1.1, 1.0); }'
      });
      this.nozzleGlow = []; this.flameLen = 0.75;
      for (const s of [1, -1]) {
        const g = Km.body(nac, cg, 32, 3); g.translate(4.5 * s, 0, 0); this.add(new THREE.Mesh(g, nacM));
        const mouth = new THREE.Mesh(new THREE.PlaneGeometry(2.86, 1.3), M.black); mouth.position.set(4.5 * s, -1.9, 37.78 - cg); mouth.rotation.y = Math.PI; this.add(mouth);
        const split = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.4, 1.2), nacM); split.position.set(4.5 * s, -1.85, 38.3 - cg); this.add(split);
        for (const o of [-0.7, 0.7]) {
          const x = 4.5 * s + o, noz = new THREE.Mesh(Km.lathe([[0.5, 51.0], [0.5, 51.8], [0.46, 52.6], [0.44, 52.8]], 24), nozM); noz.geometry.translate(x, -1.1, -cg); this.add(noz);
          const inner = new THREE.Mesh(new THREE.CircleGeometry(0.44, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.12, 0.06, 0.035) })); inner.position.set(x, -1.1, 52.55 - cg); this.add(inner); this.nozzleGlow.push(inner);
          const fl = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1, 16, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), this.flameMat);
          fl.position.set(x, -1.1, 52.8 - cg); fl.renderOrder = 4; fl.userData.noShadow = true; this.add(fl); this.flames.push(fl);
          this.exhaust.push(V3(x, -1.1, 53.2 - cg));
        }
      }
      // ---- landing gear: tall four-wheel mains, twin nose wheels, tail bumper ----
      const mainG = s => {
        const piv = new THREE.Group(); piv.position.set(3.85 * s, -1.1, 36.4 - cg); this.add(piv);
        piv.add(Km.strut(V3(0, 0, 0), V3(0, -4.43, 0), 0.17, M.strut));
        piv.add(Km.strut(V3(0, -1.4, 0), V3(-1.2 * s, -0.25, 0.4), 0.07, M.strut));
        const bogie = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 1.7), M.strut); bogie.position.set(0, -4.5, 0); piv.add(bogie);
        piv.userData.wheels = [];
        for (const ax of [-0.65, 0.65]) for (const o of [-0.42, 0.42]) { const w = Km.wheel(0.6, 0.36, M.hub, M.tyre); w.position.set(o, -4.5, ax); piv.add(w); piv.userData.wheels.push(w); }
        piv.userData.axis = 'z'; piv.userData.s = s; return piv;
      };
      this.parts.gearL = mainG(-1); this.parts.gearR = mainG(1);
      const ngp = new THREE.Group(); ngp.position.set(0, -1.45, 18.2 - cg); this.add(ngp);
      ngp.add(Km.strut(V3(0, 0, 0), V3(0, -4.3, 0), 0.11, M.strut));
      const nws = []; for (const o of [-0.28, 0.28]) { const w = Km.wheel(0.45, 0.28, M.hub, M.tyre); w.position.set(o, -4.3, 0); ngp.add(w); nws.push(w); }
      this.parts.gearN = ngp;
      const tb = new THREE.Group(); tb.position.set(0, -0.75, 52.9 - cg); this.add(tb); tb.add(Km.strut(V3(0, 0, 0), V3(0, -0.6, 0.2), 0.06, M.strut)); { const w = Km.wheel(0.2, 0.12, M.hub, M.tyre); w.position.set(0, -0.65, 0.22); tb.add(w); }
      this.wheelSets = [{ w: nws }, { w: this.parts.gearL.userData.wheels }, { w: this.parts.gearR.userData.wheels }]; this.wheelR = [0.45, 0.6, 0.6];
      const gL = this.parts.gearL, gR = this.parts.gearR;
      this.customGear = g => { const up = 1 - g; ngp.rotation.x = up * 1.62; ngp.visible = g > 0.03; for (const p of [gL, gR]) { p.rotation.z = -up * 1.55 * p.userData.s; p.visible = g > 0.03; } tb.visible = g > 0.03; tb.rotation.x = -up * 1.5; };
      // the droop nose follows the lever; elevons mix pitch and roll
      this.onUpdate = (dt, f) => {
        const fl = f.flaps, a = fl <= 1 ? 5 * fl : 5 + 7.5 * Math.min(1, fl - 1);
        nosePiv.rotation.x = -a * DEG;
        for (const e of this.parts.elevons) e.h.set(clamp(f.de * 0.9 - e.s * f.da * 0.85, -0.42, 0.42));
      };
      this.anchors = {
        navL: V3(-12.85, -1.15, 48 - cg), navR: V3(12.85, -1.15, 48 - cg), tail: V3(0, 1.35, 61.7 - cg),
        beacon: V3(0, 1.82, 30 - cg), beacon2: V3(0, -1.5, 24 - cg), landing: V3(-2.0, -1.3, 20 - cg),
        strobeL: V3(-12.9, -1.1, 48.6 - cg), strobeR: V3(12.9, -1.1, 48.6 - cg),
        tipL: V3(-12.8, -1.15, 49.6 - cg), tipR: V3(12.8, -1.15, 49.6 - cg), logo: true
      };
    }
  };
  const reg = window.SkyfallAddons = window.SkyfallAddons || {}; (reg.aircraft = reg.aircraft || []).push(A);
})();
