// SKYFALL — reveal trailer. Page-side shot plan, evaluated in the game page by capture.mjs.
// A scene is one continuous, real flight (setup choices a player can make, a scripted pilot on the normal inputs, and
// timed actions such as switches, engine start, gear and flaps). A shot is a time slice of a scene seen through one
// camera rig, so several shots of one scene are like a multi-camera shoot of the same take-off or landing.
(function () {
  const S = window.SkyfallCine, { ease, smooth, lerp, clamp } = S;
  const g = window.__skyfall, KT = 0.514444, FT = 0.3048, DEG = Math.PI / 180;
  const u = (t, a, b) => clamp((t - a) / (b - a), 0, 1);          // 0..1 over [a, b]
  const ramp = (t, a, b, v0, v1) => lerp(v0, v1, ease(u(t, a, b))); // eased value over [a, b]

  // ---------------------------------------------------------------- pilots (inputs only; the flight model flies)
  // Runway centreline tracking with the rudder / nosewheel, the way a pilot keeps straight on the roll.
  function centreline(C, ctx, k = 0.06) {
    const R = C._rw || (C._rw = C.runway()), f = ctx.f;
    const dx = f.pos.x - R.x, dz = f.pos.z - R.z, cross = -dx * R.uz + dz * R.ux;           // + right of the centreline
    const vc = -f.vel.x * R.uz + f.vel.z * R.ux;                                              // cross-track rate
    const he = ((f.heading - R.hdg + 540) % 360) - 180;                                       // heading error, degrees
    return clamp(-cross * k - vc * 0.25 - he * 0.08, -1, 1);
  }
  // Take-off: brakes, power, roll on the centreline, rotate at VR to the climb attitude, gear up, then the autopilot.
  function takeoffPilot(o = {}) {
    const st0 = o.power || 3.0, rotRate = o.rotRate || 2.6, climbPitch = o.pitch || 13;
    return (ctx, dt, C) => {
      const f = ctx.f, T = f.T, t = ctx.st, out = {};
      const s = C._to || (C._to = { rot: null, lift: null, gearUp: false, ap: false, flaps: false, pitchT: 0 });
      if (t < st0) { out.brake = 1; out.throttle = ramp(t, st0 - 2.2, st0 - 0.4, 0, 0.42); }
      else { out.brake = 0; out.throttle = ramp(t, st0, st0 + 2.0, 0.42, 1); }
      if (f.wow && s.lift === null) out.yaw = centreline(C, ctx);
      if (s.rot === null && f.ias / KT >= T.vr) { s.rot = t; s.pitchT = f.pitch; }
      if (s.rot !== null && !s.ap) {
        s.pitchT = Math.min(climbPitch, s.pitchT + rotRate * dt);
        out.pitch = C.law.pitch(f, s.pitchT, 0.16, 0.07);
        out.roll = C.law.bank(f, 0, 0.05, 0.03);
        if (!f.wow && s.lift === null) s.lift = t;
        if (f.wow) out.yaw = centreline(C, ctx);
        else out.yaw = 0;
      }
      if (s.lift !== null && !s.gearUp && t > s.lift + 2.2 && f.vs > 1) { s.gearUp = true; g.toggleGear(); }
      if (s.lift !== null && !s.ap && f.agl / FT > (o.apFt || 600)) {
        s.ap = true; out.pitch = 0; out.roll = 0;
        g.setAP(true); g.ap.hdg = o.hdg !== undefined ? o.hdg : Math.round(f.heading); g.ap.alt = (o.altFt || 9000) * FT; g.ap.vs = (o.vsFpm || 2000) * FT / 60;
        g.setATHR(true); g.ap.spd = o.spd || 210;
      }
      if (s.ap) { out.pitch = 0; out.roll = 0; out.yaw = 0; delete out.throttle; if (o.after) Object.assign(out, o.after(ctx, dt, C, s) || {}); }
      if (s.ap && !s.flaps && f.agl / FT > (o.flapFt || 1500)) { s.flaps = true; g.setFlaps(0); }
      return out;
    };
  }

  // Landing, hand-flown: a 3° glide path to the touchdown zone and the centreline by bank, A/THR on the speed, flare
  // at ~33 ft (to an attitude), thrust to idle at ~20 ft (ground spoilers then deploy on contact by the
  // game's own logic), nose lowered, reversers and autobrake-like braking, rudder on the centreline.
  function landingPilot(o = {}) {
    return (ctx, dt, C) => {
      const f = ctx.f, R = C._rw || (C._rw = C.runway()), out = {};
      const s = C._ld || (C._ld = { flare: false, td: null, retard: false, thY: R.at(R.disp, 0, 0).y });
      const dx = f.pos.x - R.x, dz = f.pos.z - R.z, along = dx * R.ux + dz * R.uz, cross = -dx * R.uz + dz * R.ux;
      const vc = -f.vel.x * R.uz + f.vel.z * R.ux, he = ((f.heading - R.hdg + 540) % 360) - 180;
      const q = f.w ? f.w.y / DEG : 0, agl = f.agl; s.along = along;
      if (s.td === null) {
        const heT = clamp(-cross * 0.15 - vc * 1.5, -10, 10);
        out.roll = C.law.bank(f, clamp((heT - he) * 1.5, -12, 12), 0.045, 0.02); out.yaw = 0;
        if (!s.flare && agl < (o.flareM || 10)) s.flare = true;
        let vsT;
        if (!s.flare) { const hT = s.thY + (o.tch || 0) + Math.tan(3 * DEG) * (R.disp + (o.aim || 300) - along); vsT = -f.gs * Math.tan(3 * DEG) + clamp((hT - f.pos.y) * 0.25, -2, 2); }
        else vsT = -((o.tdSink || 0.65) + agl * 0.16);
        if (s.flare) { // flare to an attitude: raise the nose ~3.5° progressively from 33 ft to 7 ft, trimmed by the sink rate
          if (s.p0 === undefined) s.p0 = f.pitch;
          const pitchT = s.p0 + smooth(clamp((10 - agl) / 8, 0, 1)) * (o.flarePitch || 3.6) + clamp((vsT - f.vs) * 0.8, -1.5, 1.5);
          out.pitch = C.law.pitch(f, pitchT, 0.16, 0.07);
        } else out.pitch = clamp((vsT - f.vs) * 0.035 - q * 0.06, -1, 1);
        if (!s.retard && agl < (o.retardM || 6)) { s.retard = true; g.setATHR(false); }
        if (s.retard) out.throttle = 0;
        if (f.wow) s.td = ctx.st;
      } else {
        const k = ctx.st - s.td;
        out.throttle = 0; out.roll = C.law.bank(f, 0, 0.05, 0.03);
        out.pitch = k < 2.5 ? -0.06 : 0;
        out.yaw = centreline(C, ctx);
        out.reverse = k > 1.0 && f.ias / KT > 65;
        out.brake = k > 1.8 ? clamp((k - 1.8) * 0.4, 0, o.brake || 0.55) : 0;
      }
      return out;
    };
  }

  // ---------------------------------------------------------------- scenes
  const scenes = {
    // Innsbruck, blue hour before sunrise: cold aircraft at the stand, engines started from the flight deck
    gate: {
      setup: { apt: 'LOWI', ac: 'b789', start: 'gate', tod: 5.55, season: 266, wx: 'few', wind: [250, 3, 0.05], seed: 11 },
      init: C => { g.lights.strobes = false; g.lights.landing = false; },
      actions: [
        [1.0, C => g.audio.play('click')],
        [1.6, C => { g.fm.startEngines(); g.audio.play('click'); }],
        [9.0, C => g.audio.play('click')]
      ]
    },
    // Innsbruck runway 26 after sunrise: line-up, take-off and the climb west up the Inn valley
    takeoff: {
      setup: { apt: 'LOWI', ac: 'b789', start: 'runway', tod: 6.95, season: 266, wx: 'few', wind: [250, 5, 0.08], seed: 12, fuel: 0.3 },
      init: C => { g.lights.landing = false; g.lights.strobes = false; C._to = null; C._rw = null; },
      actions: [
        [0.9, C => { g.lights.landing = true; g.audio.play('click'); }],
        [1.4, C => { g.lights.strobes = true; g.audio.play('click'); }]
      ],
      pilot: takeoffPilot({ power: 4.5, hdg: 255, altFt: 11000, vsFpm: 2200, spd: 220, apFt: 700, flapFt: 1800 })
    },
    // climbing through fair-weather cumulus over the Swiss plateau, the Alps on the horizon
    clouds: {
      setup: { apt: 'LSZH', ac: 'b789', start: 'cruise', tod: 8.4, season: 266, wx: 'scattered', wind: [250, 8, 0.1], seed: 13, fuel: 0.3 },
      init: C => {
        const p = C.toLocal(47.36, 8.70); const base = g.weather.p.base;
        C.placeAir({ x: p.x, z: p.z, alt: base + 260, hdg: 150, ias: 250 });
        Object.assign(g.ap, { on: true, athr: true, hdg: 150, alt: base + 1500, vs: 1200 * FT / 60, spd: 250 });
      }
    },
    // above the Himalaya at FL370, Everest off the left side
    himalaya: {
      setup: { apt: 'VNLK', ac: 'b789', start: 'cruise', tod: 8.9, season: 300, wx: 'few', wind: [270, 25, 0.03], seed: 21, fuel: 0.5 },
      init: C => {
        const p = C.toLocal(27.952, 86.69);
        C.placeAir({ x: p.x, z: p.z, alt: 11280, hdg: 92, ias: 258 });
        Object.assign(g.ap, { on: true, athr: true, hdg: 92, alt: 11280, spd: 258 });
      }
    },
    // F-22 low over the Grand Canyon in late light: a pass, then a hard turn (vortices off the wingtips)
    canyon: {
      setup: { apt: 'KGCN', ac: 'f22', start: 'cruise', tod: 17.15, season: 266, wx: 'few', wind: [230, 6, 0.08], seed: 31 },
      init: C => {
        const p = C.toLocal(36.092, -112.06); C._alt = 2480;
        C.placeAir({ x: p.x, z: p.z, alt: C._alt, hdg: 282, ias: 430 });
      },
      pilot: manual({ alt: C => C._alt, bank: t => (t < 6.5 ? 0 : t < 7.4 ? -78 * u(t, 6.5, 7.4) : t < 11.5 ? -78 : -78 * (1 - u(t, 11.5, 12.6))),
        pull: t => (t > 7.3 && t < 11.6 ? 0.62 : null), throttle: 0.88 })
    },
    // P-51 at golden hour beside Sugarloaf Mountain, Rio de Janeiro
    rio: {
      setup: { apt: 'SBRJ', ac: 'p51', start: 'cruise', tod: 16.85, season: 172, wx: 'few', wind: [150, 8, 0.06], seed: 41 },
      init: C => {
        const p = C.toLocal(-22.968, -43.138); C._alt = 330;
        C.placeAir({ x: p.x, z: p.z, alt: C._alt, hdg: 318, ias: 250 });
      },
      pilot: manual({ alt: C => C._alt, bank: t => -14 * smooth(u(t, 2, 6)), throttle: 0.78 })
    },
    // a Caribbean thunderstorm: a cell on the flight path (the game's own storm and lightning, timed to the edit)
    storm: {
      setup: { apt: 'TNCM', ac: 'b789', start: 'cruise', tod: 14.6, season: 266, wx: 'storm', wind: [100, 18, 0.35], seed: 51, fuel: 0.3 },
      init: C => {
        const p = C.toLocal(17.93, -63.62); C._alt = 600; // below the cloud base (~1000 m): the cell's dark base, rain shafts, bolts to the sea
        C.placeAir({ x: p.x, z: p.z, alt: C._alt, hdg: 75, ias: 250 });
        Object.assign(g.ap, { on: true, athr: true, hdg: 75, alt: C._alt, spd: 250 });
        const W = g.weather; W.storms.length = 0; W.rebuildStorms();
        const h = { x: Math.sin(75 * DEG), z: -Math.cos(75 * DEG) };
        W.addStorm(p.x + h.x * 5600, p.z + h.z * 5600, 4200, 1); for (const s of W.storms) s.grow = 1; W.lightTimer = 99;
        C._storm = W.storms[W.storms.length - 1];
      },
      actions: [3.2, 6.9, 9.4, 13.1, 16.0, 19.6].map(t => [t, C => g.weather.strike(C._storm, g.cam.camera.position)])
    },
    // St Maarten at sunset: short final over the sea and Maho Beach to runway 10, hand-flown (TNCM has no ILS in the
    // game's nav data, so the coupled APPR mode is not available here)
    maho: {
      setup: { apt: 'TNCM', ac: 'b789', start: 'final5', tod: 17.5, season: 266, wx: 'few', wind: [95, 9, 0.12], seed: 61, fuel: 0.25 },
      init: C => {
        C._rw = null; C._ld = null; const R = C.runway(), T = g.fm.T, d = 1.6 * 1852, th = R.at(R.disp, 0, 0);
        C.placeAir({ x: th.x - R.ux * d, z: th.z - R.uz * d, alt: th.y + (d + 300) * Math.tan(3 * DEG), hdg: R.hdg, ias: T.vref + 5, flap: T.flaps.length - 1, gear: 1, gamma: -3 });
        g.lights.landing = true; g.lights.strobes = true;
        Object.assign(g.ap, { athr: true, spd: T.vref + 5 });
      },
      pilot: landingPilot({ aim: 300 })
    }
  };
  // Hand flying for aircraft without a coupled mode: bank by the roll law, height by a vertical-speed loop on the stick.
  function manual(o) {
    return (ctx, dt, C) => {
      const f = ctx.f, t = ctx.st, bank = o.bank ? o.bank(t) : 0;
      const altT = typeof o.alt === 'function' ? o.alt(C) : o.alt, vsT = clamp((altT - f.pos.y) * 0.12, -12, 12);
      const pull = o.pull ? o.pull(t) : null;
      let pitch = pull !== null && pull !== undefined ? pull : clamp((vsT - f.vs) * 0.025 + (1 / Math.max(0.3, Math.cos(f.bank * DEG)) - 1) * 0.35, -1, 1);
      return { roll: C.law.bank(f, bank, 0.045, 0.02), pitch, yaw: 0, throttle: o.throttle };
    };
  }

  // ---------------------------------------------------------------- shots
  // rig(C, ctx) is evaluated once at the start of the shot; functions inside it run every frame with ctx.t = shot time.
  const shots = [
    // ACT I — blue hour, a cold flight deck
    { id: 'a1_deck', scene: 'gate', t0: 2.0, dur: 6.0, ev: -0.9,
      rig: () => ({ type: 'cockpit', yaw: c => ramp(c.t, 0, 6, 9, -6), pitch: c => ramp(c.t, 0, 6, -1, -8), fov: 50 }) },
    { id: 'a3_fan', scene: 'gate', t0: 27.0, dur: 5.0, ev: -0.5,
      rig: () => ({ type: 'spline', rel: true, dur: 5, pts: [[-14.5, -1.7, -19.5], [-13.2, -1.9, -18.0]], lookOff: [-9.8, -2.5, -10.8], fov: 36 }) },
    { id: 'a4_stand', scene: 'gate', t0: 36.0, dur: 5.0, ev: -0.4,
      rig: () => ({ type: 'spline', rel: true, dur: 5, pts: [[-52, 3.6, -64], [-45, 3.1, -56]], lookOff: [0, 0.5, -6], fov: 36 }) },

    // ACT II — line-up and take-off
    { id: 'b1_lineup', scene: 'takeoff', t0: 0.3, dur: 4.2,
      // behind-left and low, the sun behind the camera: the lit airframe, the runway ahead and the Inn valley
      rig: (C, x) => { const R = C.runway(); const along = (x.pos.x - R.x) * R.ux + (x.pos.z - R.z) * R.uz; return { type: 'fixed', at: R.at(along - 95, -42, 1.6), lookOff: [0, 1.5, -12], frame: 58, aim: 0 }; } },
    // brake release and spool-up seen low from behind the left engine (scene: N1 0.12 -> 1.0 over 3.5-7.5 s)
    // thrust levers forward: the pedestal from the captain's seat while the engines spool up
    { id: 'b2_levers', scene: 'takeoff', t0: 4.4, dur: 4.0,
      rig: () => ({ type: 'cockpit', yaw: -36, pitch: -48, fov: 38 }) },
    // N1 racing from idle to take-off thrust (scene: 3.5-7.5 s), the engine display from the captain's seat
    { id: 'b2b_n1', scene: 'takeoff', t0: 4.8, dur: 3.4,
      rig: () => ({ type: 'cockpit', yaw: c => ramp(c.t, 0, 3.4, -37, -38.5), pitch: -16, fov: c => ramp(c.t, 0, 3.4, 17, 14) }) },
    // roll from the flight deck at 100-125 kt
    { id: 'b3_roll_pov', scene: 'takeoff', t0: 25.5, dur: 5.0,
      rig: () => ({ type: 'cockpit', yaw: 0, pitch: -6, fov: 58, shakeK: 0.8 }) },
    // wheel-height tracking beside the left main bogie at 125-140 kt
    { id: 'b4_gear', scene: 'takeoff', t0: 30.5, dur: 3.8,
      rig: () => ({ type: 'ship', offset: [-16, -3.4, -1.5], lookOff: [-5, -3.3, 1], fov: 44, stiff: 6, minAgl: 1.1 }) },
    // rotation and lift-off from the south side of the runway, a long lens panning (VR ~39 s, 1,500 m)
    { id: 'b5_rotate', scene: 'takeoff', t0: 37.2, dur: 5.0,
      rig: C => { const R = C.runway(); return { type: 'fixed', at: R.at(1500, -165, 2.6), lookOff: [0, 1, -4], frame: 62, aim: 7 }; } },
    // passing low right over a camera at the runway end, gear folding away
    { id: 'b6_overhead', scene: 'takeoff', t0: 42.4, dur: 4.6,
      rig: C => { const R = C.runway(); return { type: 'fixed', at: R.at(1990, 34, 1.4), lookOff: [0, 0, -6], fov: 58, aim: 5 }; } },
    // over the wing, climbing west up the Inn valley under the autopilot
    { id: 'b7_wing', scene: 'takeoff', t0: 60.0, dur: 5.0,
      rig: () => ({ type: 'mount', at: [-21, 3.6, 13], look: [-7, -3.5, -32], fov: 54 }) },
    // establishing: the aircraft small between the Alps
    { id: 'b8_valley', scene: 'takeoff', t0: 66.0, dur: 5.5,
      rig: (C, x) => {
        const h = new THREE.Vector3(x.fwd.x, 0, x.fwd.z).normalize(), side = new THREE.Vector3(-h.z, 0, h.x); // side: right of track
        // a long lens from across the valley at the aircraft's own height: the mountains stacked up behind it
        const p0 = x.pos.clone().addScaledVector(h, 1700).addScaledVector(side, -420); p0.y = x.pos.y + 25;
        const p1 = p0.clone().addScaledVector(h, -120).addScaledVector(side, 30);
        return { type: 'spline', pts: [p0, p1], dur: 5.5, lookOff: [0, 0, -8], frame: 190, aim: 2.5 };
      } },

    // ACT III — the world
    // climbing between fair-weather cumulus: a camera ship ahead-right looking back, cloud tops sliding past
    { id: 'c1_cumulus', scene: 'clouds', t0: 4.0, dur: 6.0,
      rig: () => ({ type: 'ship', offset: c => [ramp(c.t, 0, 6, 46, 38), ramp(c.t, 0, 6, 9, 5), ramp(c.t, 0, 6, 34, 18)], lookOff: [0, 0, -4], fov: 40, stiff: 2 }) },
    // high and behind, the Alps on the horizon past the tail
    { id: 'c2_alps', scene: 'clouds', t0: 13.0, dur: 6.0,
      rig: () => ({ type: 'ship', offset: c => [ramp(c.t, 0, 6, -34, -22), ramp(c.t, 0, 6, 16, 11), -78], lookOff: [0, 0, -30], fov: 38, stiff: 2 }) },
    // FL370 over the Himalaya: from the right side, the aircraft against the snow peaks to the north
    { id: 'h1_everest', scene: 'himalaya', t0: 3.0, dur: 6.0,
      rig: () => ({ type: 'ship', offset: c => [ramp(c.t, 0, 6, 78, 66), ramp(c.t, 0, 6, 4, 9), ramp(c.t, 0, 6, 40, 8)], lookOff: [0, 0, -3], fov: 34, stiff: 2 }) },
    // straight down on the aircraft over the glaciers
    { id: 'h2_topdown', scene: 'himalaya', t0: 11.0, dur: 5.0,
      rig: () => ({ type: 'ship', offset: c => [0, ramp(c.t, 0, 5, 150, 120), -40], lookOff: [0, 0, -22], fov: 44, stiff: 2 }) },
    // F-22 over the Grand Canyon: a camera on the rim ahead of the flight path, the jet passing close by
    { id: 'k1_pass', scene: 'canyon', t0: 2.5, dur: 4.5,
      rig: (C, x) => {
        const h = new THREE.Vector3(x.fwd.x, 0, x.fwd.z).normalize(), side = new THREE.Vector3(-h.z, 0, h.x);
        // above the flight path, looking down across it: the canyon is the background as the jet passes
        const p = x.pos.clone().addScaledVector(h, 900).addScaledVector(side, 130); p.y = x.pos.y + 48;
        return { type: 'fixed', at: p, lookOff: [0, 0, -2], frame: 34, maxFov: 70, aim: 6 };
      } },
    // the hard turn from a chase ship behind and outside: the canyon wheeling under the jet
    { id: 'k2_turn', scene: 'canyon', t0: 6.2, dur: 6.5,
      rig: () => ({ type: 'ship', offset: [-14, 7, -46], lookOff: [0, 0, -4], fov: 46, turn: 3, stiff: 3 }) },
    // the same turn from the F-22 pilot's seat
    { id: 'k3_pov', scene: 'canyon', t0: 7.6, dur: 4.5,
      rig: () => ({ type: 'cockpit', yaw: c => ramp(c.t, 0, 4.5, 8, 22), pitch: 3, fov: 72, shakeK: 1 }) },
    // P-51 at golden hour toward Sugarloaf: over the right shoulder of the Mustang, the mountain ahead
    { id: 'r1_sugarloaf', scene: 'rio', t0: 2.5, dur: 6.0,
      rig: () => ({ type: 'ship', offset: c => [ramp(c.t, 0, 6, 16, 11), ramp(c.t, 0, 6, 3.5, 2.2), ramp(c.t, 0, 6, -26, -14)], lookOff: [0, 0, -45], fov: 42, stiff: 2 }) },
    // GAMEPLAY — one uninterrupted take through the player's own chase camera with the real HUD, nothing scripted
    // on the camera: what someone playing Skyfall sees
    { id: 'g1_play', scene: 'rio', t0: 3.0, dur: 9.0, present: 'hud',
      rig: () => ({ type: 'game', mode: 'chase' }) },

    // ACT IV — weather
    // the cell ahead: a far camera ship abeam, the 787 small against the storm
    { id: 's1_cell', scene: 'storm', t0: 2.0, dur: 6.0, ev: -1.0,
      rig: () => ({ type: 'ship', offset: c => [ramp(c.t, 0, 6, -46, -36), ramp(c.t, 0, 6, 14, 10), ramp(c.t, 0, 6, -160, -120)], lookOff: [0, 0, -320], fov: 42, stiff: 2 }) },
    // into the storm from the flight deck: rain on the windscreen, lightning ahead
    { id: 's2_deck', scene: 'storm', t0: 8.4, dur: 6.0, ev: -1.0,
      rig: () => ({ type: 'cockpit', yaw: c => ramp(c.t, 0, 6, 4, -3), pitch: -2, fov: 60, shakeK: 1.2 }) },
    // over the left wing into the cell, the wing riding the turbulence
    { id: 's3_wing', scene: 'storm', t0: 15.0, dur: 6.0, ev: -0.9,
      rig: () => ({ type: 'mount', at: [-6, 3.4, 14], look: [-26, 0.5, -12], fov: 62, shakeK: 0.5 }) },

    // ACT V — Maho Beach. Timeline from the dry run: runway start 37.9 s, flare 41 s, touchdown 42.7 s (~365 m), nose
    // down 45.5 s, 52 kt at 62 s.
    // low over the water beside the approach path (passes it at ~28.6 s), side-lit by the low sun, the island behind
    { id: 'm1_tele', scene: 'maho', t0: 25.0, dur: 6.0,
      rig: C => { const R = C.runway(); return { type: 'fixed', at: R.at(-700, 140, 6), lookOff: [0, 0, -6], frame: 74, maxFov: 55, aim: 4 }; } },
    // from the beach as it passes low overhead
    { id: 'm2_beach', scene: 'maho', t0: 33.6, dur: 5.0,
      rig: C => { const R = C.runway(); return { type: 'fixed', at: R.at(-95, -14, 1.7), lookOff: [0, 0, -10], fov: 66, aim: 5 }; } },
    // the flare from the flight deck, callouts and all
    { id: 'm3_flare_pov', scene: 'maho', t0: 37.2, dur: 6.0,
      rig: () => ({ type: 'cockpit', yaw: 0, pitch: -7, fov: 56, shakeK: 1 }) },
    // main gear onto the runway: low beside the touchdown zone
    { id: 'm4_touch', scene: 'maho', t0: 40.2, dur: 5.5,
      rig: C => { const R = C.runway(); return { type: 'fixed', at: R.at(390, -62, 1.0), lookOff: [0, -2, 0], frame: 72, aim: 6 }; } },
    // reversers and spoilers on the rollout, a low tracking car ahead-left looking back
    { id: 'm5_rollout', scene: 'maho', t0: 44.5, dur: 6.0,
      rig: () => ({ type: 'ship', offset: [-24, -3.2, 42], lookOff: [0, -1.5, 0], fov: 40, stiff: 4, minAgl: 1.2 }) },
  ];

  // ---------------------------------------------------------------- runner hooks
  const P = window.CINE_PROJECT = {
    scenes, shots,
    list: () => JSON.stringify(shots.map(s => ({ id: s.id, scene: s.scene, t0: s.t0, dur: s.dur }))),
    async loadScene(name) {
      const C = window.C, def = scenes[name];
      const st = await C.setup(def.setup);
      C.present('clean'); C.setManual(true);
      if (def.init) def.init(C);
      C.runScene(def); C.sceneName = name;
      C.step(1, 1 / 60); C.sceneT = 0; C.actI = 0;
      return JSON.stringify(st);
    },
    startShot(id) {
      const C = window.C, s = shots.find(x => x.id === id);
      C.setEV(s.ev || 0, true); C.present(s.present || 'clean');
      const rig = s.rig ? s.rig(C, C.ctx()) : null;
      C.setRig(rig); C.shotT = 0; C.cut();
      return JSON.stringify(C.status());
    }
  };
})();
