// Skyfall add-on aircraft: Airbus A380-800 — the double-deck superjumbo. 575 t, four Trent 970s, an 80 m wing with
// wingtip fences and a twenty-two-wheel main gear. Flight model in aero body axes (x forward, y right, z down, metres
// from the CG); the model comes from the parametric airliner kit (oval double-deck fuselage).
(function () {
  'use strict';
  const D2R = Math.PI / 180;
  const A = {
    id: 'a388', name: 'A380-800', short: 'A380', klass: 'Double-deck superjumbo', law: 'airbus', kind: 'airliner',
    blurb: 'The largest passenger jet: 80 m wing, 575 t, four 310 kN Trents. Airbus fly-by-wire with protections, autoland included.',
    mEmpty: 277000, mPayload: 60000, fuelMax: 250000, fuelStart: 0.3, S: 845, b: 79.75, c: 12.0,
    Ixx: 58e6, Iyy: 89e6, Izz: 140e6, Ixz: 1.0e6,
    CL0: 0.25, CLa: 5.5, CLq: 5.5, CLde: 0.3, aStall: 14 * D2R, aStallNeg: 11 * D2R, stallM: 26, CLmaxPost: 0.95, stallSlope: 3.4, spin: 0.45,
    CD0: 0.0185, K: 0.04, CDgear: 0.015, CDbeta: 0.25, mcrit: 0.83,
    Cm0: 0.0, Cma: -1.2, Cmq: -27, Cmde: -1.45, CmStall: -0.15,
    CYb: -0.85, CYdr: -0.2, Clb: -0.13, Clp: -0.45, Clr: 0.15, Clda: 0.1, Cldr: -0.01,
    Cnb: 0.12, Cnr: -0.22, Cnp: -0.035, Cndr: 0.1, Cnda: -0.008,
    deMax: 30 * D2R, deMin: -20 * D2R, daMax: 25 * D2R, drMax: 30 * D2R, surfRate: 38 * D2R, trimRange: 0.25,
    flaps: [{ n: '0', dCL: 0, dCD: 0, dA: 0, dCm: 0, vfe: 340 }, { n: '1', dCL: 0.2, dCD: 0.007, dA: 2.8 * D2R, dCm: -0.02, vfe: 263 }, { n: '2', dCL: 0.38, dCD: 0.018, dA: 2.5 * D2R, dCm: -0.045, vfe: 220 }, { n: '3', dCL: 0.55, dCD: 0.03, dA: 2.1 * D2R, dCm: -0.06, vfe: 196 }, { n: 'FULL', dCL: 0.72, dCD: 0.05, dA: 1.6 * D2R, dCm: -0.08, vfe: 182 }],
    flapRate: 0.08, gearTime: 12, CDsp: 0.07, CLsp: 0.45, mmo: 0.89, vmo: 340, vne: 370, gLimit: 2.5, gLimitNeg: -1, crit: 0.68,
    engine: { type: 'turbofan', T: 310000, count: 4, idle: 0.04, spoolUp: 0.17, spoolDn: 0.29, tsfc: 1.4e-5, rev: 0.28, zt: 2.8, lapse: 0.85 },
    gear: [
      { p: [28.5, 0, 6.8], k: 3.2e6, c: 0.6e6, steer: 65 * D2R, brake: false, nose: true },
      { p: [-3.7, -6.1, 6.8], k: 11e6, c: 2.5e6, brake: true },
      { p: [-3.7, 6.1, 6.8], k: 11e6, c: 2.5e6, brake: true }
    ],
    contacts: [[35.5, 0, 2.4, 'nose'], [-15.5, 0, 4.14, 'tail'], [-16.0, 0, 4.12, 'tail'], [-20.7, 0, 2.78, 'tail'], [-26.2, 0, 1.34, 'tail'], [-39.2, 0, -1.35, 'tail'], [-18.0, -39.9, -1.5, 'wingtip'], [-18.0, 39.9, -1.5, 'wingtip'], [2.0, -15.4, 5.15, 'engine'], [2.0, 15.4, 5.15, 'engine'], [-6.1, -25.7, 4.1, 'engine'], [-6.1, 25.7, 4.1, 'engine'], [8.0, 0, 4.0, 'belly'], [-14, 0, 4.0, 'belly'], [-34.0, 0, -19.5, 'fin']],
    eye: [27.0, -0.65, -2.2], gearHeight: 6.8, sound: 'turbofan', vr: 150, vref: 140, vcruise: 290, cruiseAlt: 3500, climbKt: 250,
    autopilot: true, camSize: 72, shadowExt: 58, rwyOffset: 75, pax: 525, boardS: 55, minRwy: 3000, call: 'Super 380', lightK: 2.5,
    snd: { pitch: 0.78, vol: 1.3, cabin: 1050 },
    build(K) {
      return window.SkyfallAddons.kits.airliner({
        code: 'a388', L: 72.72, cg: 33.5, R: 3.57, H: 4.2, noseL: 8.0, tailStart: 49, tailUp: 1.6,
        wing: { y0: 3.6, d0: 27.5, c0: 17.5, y1: 14.5, c1: 10.0, y2: 39.0, c2: 4.0, sweep: 37, dihedral: 5.6, z: -2.9, tip: 'fence', flex: 0.8 },
        engines: [{ y: 15.4, z: -3.6, d: 31.5, r: 1.55, len: 6.0, pylonH: 1.0 }, { y: 25.7, z: -2.55, d: 39.6, r: 1.55, len: 6.0, pylonH: 1.0 }],
        tail: { hs: { y0: 2.0, d0: 60.9, c0: 8.5, y1: 15.3, c1: 3.0, sweep: 33, z: 1.6 }, vf: { y0: 3.6, d0: 57.0, c0: 13.5, h: 13.2, sweep: 40, c1: 4.4 } },
        gear: { nose: { d: 5.0, r: 0.64, top: -3.4 }, mains: [{ y: 6.1, d: 35.8, axles: 2, r: 0.68, top: -3.2 }, { y: 2.0, d: 38.7, axles: 3, r: 0.68, top: -3.8, body: true }] }, gearHeight: 6.8,
        windows: [{ from: 9, to: 66, pitch: 0.53, v: 0.245 }, { from: 9.5, to: 62, pitch: 0.53, v: 0.115, rx: 6, ry: 11 }], doors: [6.5, 18.5, 32.5, 46.5, 59.5], doorV: 0.165,
        fairing: { w: 3.9, h: 1.2, l: 15, y: -3.6, d: 36 }, cockpitWin: [5.4, 7.6, 0.175, 0.235],
        sub: 'SUPERJUMBO', subD: 14, subV: 0.33, titleD: 38, titleV: 0.17, titleSize: 165
      }).call(this, K);
    }
  };
  const reg = window.SkyfallAddons = window.SkyfallAddons || {}; (reg.aircraft = reg.aircraft || []).push(A);
})();
