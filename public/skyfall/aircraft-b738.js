// Skyfall add-on aircraft: Boeing 737-800 — the world's most-flown airliner. Narrow-body twinjet with CFM56-7B
// engines (flattened nacelles for ground clearance) and blended winglets. Flight model in aero body axes (x forward,
// y right, z down, metres from the CG); the model comes from the parametric airliner kit (kit-airliner.js).
(function () {
  'use strict';
  const D2R = Math.PI / 180;
  const A = {
    id: 'b738', name: '737-800', short: '737-800', klass: 'Narrow-body twinjet airliner', law: 'airbus', kind: 'airliner', ctlLabel: 'Yoke + AP',
    blurb: 'The workhorse of the world\'s airlines. 79 t, two 121 kN CFM56s, blended winglets; autopilot, autothrust and an ILS autoland.',
    mEmpty: 41400, mPayload: 14500, fuelMax: 20800, fuelStart: 0.35, S: 124.6, b: 35.8, c: 3.96,
    Ixx: 1.58e6, Iyy: 3.45e6, Izz: 4.85e6, Ixz: 0.04e6,
    CL0: 0.25, CLa: 5.5, CLq: 5.0, CLde: 0.35, aStall: 14.5 * D2R, aStallNeg: 11 * D2R, stallM: 26, CLmaxPost: 0.95, stallSlope: 3.5, spin: 0.6,
    CD0: 0.0215, K: 0.038, CDgear: 0.018, CDbeta: 0.25, mcrit: 0.76,
    Cm0: 0.0, Cma: -1.2, Cmq: -23, Cmde: -1.5, CmStall: -0.15,
    CYb: -0.74, CYdr: -0.21, Clb: -0.13, Clp: -0.45, Clr: 0.15, Clda: 0.11, Cldr: -0.012,
    Cnb: 0.115, Cnr: -0.21, Cnp: -0.035, Cndr: 0.105, Cnda: -0.008,
    deMax: 30 * D2R, deMin: -17 * D2R, daMax: 25 * D2R, drMax: 30 * D2R, surfRate: 45 * D2R, trimRange: 0.25,
    flaps: [{ n: 'UP', dCL: 0, dCD: 0, dA: 0, dCm: 0, vfe: 340 }, { n: '1', dCL: 0.12, dCD: 0.006, dA: 2.6 * D2R, dCm: -0.02, vfe: 250 }, { n: '5', dCL: 0.28, dCD: 0.016, dA: 2.4 * D2R, dCm: -0.04, vfe: 250 }, { n: '15', dCL: 0.45, dCD: 0.03, dA: 2.0 * D2R, dCm: -0.06, vfe: 200 }, { n: '30', dCL: 0.62, dCD: 0.05, dA: 1.6 * D2R, dCm: -0.075, vfe: 175 }, { n: '40', dCL: 0.72, dCD: 0.068, dA: 1.4 * D2R, dCm: -0.085, vfe: 162 }],
    flapRate: 0.12, gearTime: 9, CDsp: 0.07, CLsp: 0.45, mmo: 0.82, vmo: 340, vne: 370, gLimit: 2.5, gLimitNeg: -1, crit: 0.68,
    engine: { type: 'turbofan', T: 121000, count: 2, idle: 0.045, spoolUp: 0.21, spoolDn: 0.34, tsfc: 1.6e-5, rev: 0.35, zt: 1.5, lapse: 0.83 },
    gear: [
      { p: [15.0, 0, 3.7], k: 0.65e6, c: 0.11e6, steer: 70 * D2R, brake: false, nose: true },
      { p: [-1.0, -2.86, 3.7], k: 1.6e6, c: 0.38e6, brake: true },
      { p: [-1.0, 2.86, 3.7], k: 1.6e6, c: 0.38e6, brake: true }
    ],
    contacts: [[18.4, 0, 1.0, 'nose'], [-9.9, 0, 1.97, 'tail'], [-14.8, 0, 0.58, 'tail'], [-20.9, 0, -0.83, 'tail'], [-6.0, -17.2, -0.1, 'wingtip'], [-6.0, 17.2, -0.1, 'wingtip'], [7.0, -4.9, 2.9, 'engine'], [7.0, 4.9, 2.9, 'engine'], [5.0, 0, 1.95, 'belly'], [-6, 0, 1.95, 'belly'], [-18.4, 0, -8.75, 'fin']],
    eye: [15.4, -0.5, -0.85], gearHeight: 3.7, sound: 'turbofan', vr: 145, vref: 142, vcruise: 280, cruiseAlt: 3000, climbKt: 250, landFlap: 5, apprFlap: 3, toFlap: 2, toFlaps: [1, 2, 3],
    autopilot: true, cockpit: 'boeing', camSize: 36, shadowExt: 26, rwyOffset: 40, pax: 162, boardS: 35, minRwy: 1800, call: '738', lightK: 1.6,
    snd: { pitch: 1.08, vol: 1.0, cabin: 1350 },
    build(K) {
      return window.SkyfallAddons.kits.airliner({
        code: 'b738', L: 39.47, cg: 18.6, R: 1.88, H: 2.0, noseL: 4.6, tailStart: 28.5, tailUp: 0.95,
        wing: { y0: 1.9, d0: 13.3, c0: 7.0, y1: 6.6, c1: 4.4, y2: 17.15, c2: 1.3, sweep: 28, dihedral: 6, z: -1.45, tip: 'blended', tipH: 2.4, flex: 0.2 },
        engines: [{ y: 4.9, z: -2.05, d: 11.8, r: 0.98, len: 4.0, flat: true, pylonH: 0.5 }],
        nacelle: 'navy',
        tail: { hs: { y0: 0.9, d0: 33.0, c0: 3.9, y1: 7.0, c1: 1.2, sweep: 32, z: 0.6 }, vf: { y0: 1.6, d0: 31.0, c0: 5.6, h: 7.25, sweep: 38, c1: 1.75 } },
        gear: { nose: { d: 3.6, r: 0.35, top: -1.8 }, mains: [{ y: 2.86, d: 19.6, axles: 1, r: 0.56, top: -1.55 }] }, gearHeight: 3.7,
        windows: [{ from: 5.4, to: 31.4, pitch: 0.508, v: 0.205 }], doors: [3.4, 31.6], fairing: { w: 1.9, h: 0.6, l: 6.2, y: -1.75, d: 18.4 },
        sub: 'NEXT-GEN 737', titleD: 15, titleSize: 105
      }).call(this, K);
    }
  };
  const reg = window.SkyfallAddons = window.SkyfallAddons || {}; (reg.aircraft = reg.aircraft || []).push(A);
})();
