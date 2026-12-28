// Skyfall add-on aircraft: Boeing 747-400 — the Queen of the Skies. Four-engine widebody with the upper-deck hump,
// canted winglets and a sixteen-wheel main gear (two wing and two body bogies). Flight model in aero body axes
// (x forward, y right, z down, metres from the CG); the model comes from the parametric airliner kit.
(function () {
  'use strict';
  const D2R = Math.PI / 180;
  const A = {
    id: 'b744', name: '747-400', short: '747-400', klass: 'Four-engine widebody · Queen of the Skies', law: 'airbus', kind: 'airliner', ctlLabel: 'Yoke + AP',
    blurb: '397 t on four 252 kN fans, the hump, the sixteen-wheel gear. Heavy, stable, slow to answer: plan every turn and flare early.',
    mEmpty: 178800, mPayload: 50000, fuelMax: 173000, fuelStart: 0.3, S: 525, b: 64.4, c: 8.32,
    Ixx: 26e6, Iyy: 57e6, Izz: 78e6, Ixz: 0.6e6,
    CL0: 0.24, CLa: 5.6, CLq: 5.5, CLde: 0.32, aStall: 14 * D2R, aStallNeg: 11 * D2R, stallM: 26, CLmaxPost: 0.95, stallSlope: 3.4, spin: 0.5,
    CD0: 0.0195, K: 0.043, CDgear: 0.016, CDbeta: 0.25, mcrit: 0.84,
    Cm0: 0.0, Cma: -1.2, Cmq: -26, Cmde: -1.45, CmStall: -0.15,
    CYb: -0.82, CYdr: -0.2, Clb: -0.13, Clp: -0.45, Clr: 0.15, Clda: 0.1, Cldr: -0.01,
    Cnb: 0.12, Cnr: -0.22, Cnp: -0.035, Cndr: 0.1, Cnda: -0.008,
    deMax: 30 * D2R, deMin: -20 * D2R, daMax: 25 * D2R, drMax: 30 * D2R, surfRate: 40 * D2R, trimRange: 0.25,
    flaps: [{ n: 'UP', dCL: 0, dCD: 0, dA: 0, dCm: 0, vfe: 365 }, { n: '1', dCL: 0.16, dCD: 0.006, dA: 2.6 * D2R, dCm: -0.02, vfe: 280 }, { n: '5', dCL: 0.3, dCD: 0.014, dA: 2.4 * D2R, dCm: -0.04, vfe: 260 }, { n: '10', dCL: 0.42, dCD: 0.022, dA: 2.2 * D2R, dCm: -0.05, vfe: 240 }, { n: '20', dCL: 0.54, dCD: 0.032, dA: 2.0 * D2R, dCm: -0.06, vfe: 230 }, { n: '25', dCL: 0.62, dCD: 0.045, dA: 1.7 * D2R, dCm: -0.07, vfe: 205 }, { n: '30', dCL: 0.7, dCD: 0.06, dA: 1.5 * D2R, dCm: -0.08, vfe: 180 }],
    flapRate: 0.08, gearTime: 11, CDsp: 0.07, CLsp: 0.45, mmo: 0.92, vmo: 365, vne: 395, gLimit: 2.5, gLimitNeg: -1, crit: 0.68,
    engine: { type: 'turbofan', T: 252000, count: 4, idle: 0.04, spoolUp: 0.18, spoolDn: 0.3, tsfc: 1.5e-5, rev: 0.3, zt: 2.5, lapse: 0.84 },
    gear: [
      { p: [25.1, 0, 5.9], k: 2.2e6, c: 0.4e6, steer: 65 * D2R, brake: false, nose: true },
      { p: [-2.5, -5.5, 5.9], k: 7.5e6, c: 1.7e6, brake: true },
      { p: [-2.5, 5.5, 5.9], k: 7.5e6, c: 1.7e6, brake: true }
    ],
    contacts: [[32.0, 0, 2.0, 'nose'], [-14.5, 0, 3.35, 'tail'], [-19.7, 0, 2.24, 'tail'], [-25.1, 0, 1.05, 'tail'], [-30.6, 0, -0.03, 'tail'], [-38.2, 0, -1.2, 'tail'], [-14.0, -32.2, -2.5, 'wingtip'], [-14.0, 32.2, -2.5, 'wingtip'], [3.9, -12.4, 4.25, 'engine'], [3.9, 12.4, 4.25, 'engine'], [-4.0, -21.0, 3.15, 'engine'], [-4.0, 21.0, 3.15, 'engine'], [8.0, 0, 3.3, 'belly'], [-12, 0, 3.3, 'belly'], [-32.0, 0, -16.0, 'fin']],
    eye: [28.2, -0.6, -3.6], gearHeight: 5.9, sound: 'turbofan', vr: 165, vref: 150, vcruise: 290, cruiseAlt: 3500, climbKt: 250, landFlap: 6, apprFlap: 4, toFlap: 3, toFlaps: [3, 4],
    autopilot: true, cockpit: 'boeing', camSize: 64, shadowExt: 50, rwyOffset: 70, pax: 416, boardS: 50, minRwy: 2800, call: '744 heavy', lightK: 2.3,
    snd: { pitch: 0.82, vol: 1.3, cabin: 1100 },
    build(K) {
      return window.SkyfallAddons.kits.airliner({
        code: 'b744', L: 70.66, cg: 32.5, R: 3.25, H: 3.4, noseL: 7.2, tailStart: 47, tailUp: 1.4,
        hump: { d0: 2.2, rise: 6, d1: 26.5, fall: 7.5, h: 2.0 },
        wing: { y0: 3.3, d0: 25.5, c0: 14.5, y1: 11.5, c1: 9.0, y2: 31.3, c2: 3.5, sweep: 40, dihedral: 7, z: -2.4, tip: 'canted', tipH: 1.9, flex: 0.6 },
        engines: [{ y: 12.4, z: -2.9, d: 28.6, r: 1.35, len: 5.2, pylonH: 0.9 }, { y: 21.0, z: -1.8, d: 36.5, r: 1.35, len: 5.2, pylonH: 0.9 }],
        tail: { hs: { y0: 1.5, d0: 61.0, c0: 7.5, y1: 11.0, c1: 2.6, sweep: 37, z: 1.4 }, vf: { y0: 3.0, d0: 55.5, c0: 11.5, h: 10.0, sweep: 45, c1: 3.6 } },
        gear: { nose: { d: 7.4, r: 0.62, top: -3.0 }, mains: [{ y: 5.5, d: 34.0, axles: 2, r: 0.62, top: -2.6 }, { y: 1.9, d: 36.2, axles: 2, r: 0.62, top: -3.0, body: true }] }, gearHeight: 5.9,
        windows: [{ from: 9, to: 64, pitch: 0.51, v: 0.215 }, { from: 7.5, to: 25, pitch: 0.51, v: 0.115, rx: 6, ry: 10 }], doors: [6.0, 15.5, 26.5, 42.5, 58.5],
        fairing: { w: 3.2, h: 1.2, l: 14, y: -3.05, d: 33 }, cockpitWin: [3.2, 4.9, 0.03, 0.08],
        sub: 'QUEEN OF THE SKIES', subD: 13, subV: 0.3, titleD: 37, titleV: 0.165, titleSize: 150
      }).call(this, K);
    }
  };
  const reg = window.SkyfallAddons = window.SkyfallAddons || {}; (reg.aircraft = reg.aircraft || []).push(A);
})();
