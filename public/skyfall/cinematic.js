// Skyfall cinematic mode — an optional add-on for trailers, screenshots and replays. Nothing here changes the
// simulation: the aircraft is always flown by the flight model, through the same input path, autopilot and systems a
// player uses. This file only adds
//   · manual, fixed-step frame advance (deterministic capture at any resolution, independent of real time),
//   · a camera director (rigid mounts, camera-ship chase, ground and telephoto tracking, splines, cockpit framing)
//     with operator-style aim lag and deterministic handheld motion,
//   · a scripted pilot that writes the stick / pedals / brakes the input layer hands to the flight model,
//   · clean-frame (no UI) and authentic-HUD presentation, a raised internal-resolution cap and a seeded RNG,
//   · a recorder for the game's own audio commands and an offline renderer that replays them sample-accurately.
// Load it with /fs?cine (or inject it), then: const C = SkyfallCine.attach(window.__skyfall)
(function () {
  'use strict';
  if (window.SkyfallCine) return;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const ease = t => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }; // cubic in-out
  const DEG = Math.PI / 180, KT = 0.514444, FT = 0.3048;
  // ISA density (kg/m3) up to 20 km
  const isaRho = h => { const T = h < 11000 ? 288.15 - 0.0065 * h : 216.65, p = h < 11000 ? 101325 * Math.pow(T / 288.15, 5.2559) : 22632 * Math.exp(-(h - 11000) / 6341.6); return p / (287.05 * T); };

  // deterministic smooth noise (sum of incommensurate sines): handheld / drone motion that is identical on every render
  const wob = (t, s) => Math.sin(t * 1.37 + s) * 0.5 + Math.sin(t * 2.71 + s * 1.9) * 0.3 + Math.sin(t * 5.13 + s * 3.7) * 0.2;

  function attach(g) {
    if (g.__cine) return g.__cine;
    const T3 = window.THREE, V3 = T3.Vector3;
    const C = g.__cine = {
      g, manual: false, fps: 60, frameN: 0, t: 0, shotT: 0, sceneT: 0, rig: null, pilot: null, clean: false, hudOn: false,
      pixelCap: 4.2e6, handheld: 0, rec: null, onFrame: null, aimRate: 0,
      _aim: new T3.Quaternion(), _aimOk: false, _m: new T3.Matrix4(), _v: [0, 1, 2, 3, 4, 5, 6].map(() => new V3()), _q: new T3.Quaternion(), _e: new T3.Euler()
    };

    // ------------------------------------------------------------------ deterministic randomness
    const nativeRandom = Math.random;
    C.seed = s => {
      let a = (s >>> 0) || 1;
      Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    };
    C.unseed = () => { Math.random = nativeRandom; };

    // ------------------------------------------------------------------ manual frame advance
    // The game's loop keeps its requestAnimationFrame chain; in manual mode it only stamps the clock, and frames are
    // produced by step() at exactly 1/fps of simulated time each, however long the capture of a frame takes.
    const origLoop = g.loop;
    g.loop = function (t) {
      if (C.manual) { requestAnimationFrame(tt => this.loop(tt)); this.last = t; return; }
      return origLoop.call(this, t);
    };
    C.setManual = on => { C.manual = !!on; g.last = performance.now(); if (on) { g.settings.autoQ = false; } };
    C.step = (n = 1, dt) => {
      dt = dt || 1 / C.fps;
      for (let i = 0; i < n; i++) {
        C.t += dt; C.shotT += dt; C.sceneT += dt; C.frameN++;
        if (C.rec) C.rec.f++;
        // the scene's timed actions (cockpit switches, engine start, gear, flaps), at the moment a pilot would act
        const A = C.acts; while (A && C.actI < A.length && A[C.actI][0] <= C.sceneT + 1e-6) { try { A[C.actI][1](C); } catch (e) { console.error('cine action', e); } C.actI++; }
        g.frame(dt);
        if (C.rec) { // where the aircraft is on screen (for reframing the vertical cut) and how far
          const p = C._v[6].copy(g.renderPos).project(cam.camera);
          C.rec.track.push([+p.x.toFixed(4), +p.y.toFixed(4), p.z < 1 ? 1 : 0, Math.round(cam.camera.position.distanceTo(g.renderPos))]);
        }
        if (C.onFrame) C.onFrame(C);
      }
      return C.status();
    };
    // a scene: one continuous flight, its scripted pilot and timed actions; shots are time slices of it
    C.runScene = def => {
      C.sceneDef = def; C.acts = (def.actions || []).slice().sort((a, b) => a[0] - b[0]); C.actI = 0;
      C.setPilot(def.pilot ? (ctx, dt) => def.pilot(ctx, dt, C) : null);
    };
    // advance the scene without capturing, to a scene time (fixed step, the same in preview and final runs)
    C.advance = (to, dt = 1 / 30) => { let n = 0; while (C.sceneT < to - 1e-6) { C.step(1, Math.min(dt, to - C.sceneT)); n++; } return n; };
    C.status = () => {
      const f = g.fm;
      return { t: +C.shotT.toFixed(3), scene: +C.sceneT.toFixed(3), st: g.state, ias: Math.round(f.ias / KT), gs: Math.round(f.gs / KT), agl: Math.round(f.agl / FT), alt: Math.round(f.pos.y / FT), hdg: Math.round(f.heading), pitch: +f.pitch.toFixed(1), bank: +f.bank.toFixed(1),
        vs: Math.round(f.vs / FT * 60), N: +f.N.toFixed(2), wow: f.wow, gear: +f.gear.toFixed(2), flap: f.flapIdx, thr: +f.throttle.toFixed(2), crashed: !!f.crashed, ap: g.ap.on ? (g.ap.lat + '/' + g.ap.vert) : 'off' };
    };
    C.cut = () => { g.core.post.temporal.valid = false; C._aimOk = false; C._ship = null; };

    // ------------------------------------------------------------------ presentation
    const css = document.createElement('style');
    css.textContent = `
      body.cine-clean #hud, body.cine-clean #flightui, body.cine-clean #attrib, body.cine-clean #netState, body.cine-clean #touch,
      body.cine-clean #rotateHint, body.cine-clean #errBar, body.cine-clean #report, body.cine-clean #pause, body.cine-clean #loading { display: none !important; }
      body.cine-hud #toast, body.cine-hud #radio, body.cine-hud #attrib, body.cine-hud #loading, body.cine-hud #netState, body.cine-hud #report, body.cine-hud #errBar { display: none !important; }
      body.cine-clean, body.cine-hud { cursor: none; }`;
    document.head.appendChild(css);
    // clean: the 3D frame only. hud: the authentic in-flight interface (instruments, minimap, autopilot strip) without
    // transient prompts. Neither changes what the simulation does.
    C.present = mode => {
      document.body.classList.toggle('cine-clean', mode === 'clean'); document.body.classList.toggle('cine-hud', mode === 'hud');
      g.settings.hud = mode === 'hud' ? 'on' : (mode === 'clean' ? 'off' : g.settings.hud); C.clean = mode === 'clean'; C.hudOn = mode === 'hud';
    };

    // ------------------------------------------------------------------ resolution: the temporal path caps the internal
    // render at ~4.2 Mpx for frame rate; offline capture can afford native 4K (8.3 Mpx) or more
    const core = g.core;
    core.resize = function (force) {
      const w = window.innerWidth, h = window.innerHeight, r = this.renderer;
      this.dpr = Math.min(window.devicePixelRatio || 1, this.dprCap);
      r.setPixelRatio(this.dpr); r.setSize(w, h, false);
      const cap = this.temporal ? Math.sqrt(C.pixelCap / Math.max(w * h, 1)) : Infinity;
      const s = Math.min(this.dpr * this.resScale, cap) * this.dynScale;
      const rw = Math.max(64, Math.floor(w * s)), rh = Math.max(64, Math.floor(h * s));
      this.post.u.uSharp.value = 0.35 + 0.5 * clamp((1 - s / this.dpr) / 0.6, 0, 1);
      if (!force && this.rt && this.rt.width === rw && this.rt.height === rh) return;
      if (this.rt) this.rt.dispose();
      const opts = { type: this.halfFloat ? T3.HalfFloatType : T3.UnsignedByteType, minFilter: T3.LinearFilter, magFilter: T3.LinearFilter, depthBuffer: true, stencilBuffer: true };
      if (this.msaa > 0 && T3.WebGLMultisampleRenderTarget) { this.rt = new T3.WebGLMultisampleRenderTarget(rw, rh, opts); this.rt.samples = this.msaa; }
      else this.rt = new T3.WebGLRenderTarget(rw, rh, opts);
      if (this.temporal) { this.rt.stencilBuffer = false; this.rt.depthTexture = new T3.DepthTexture(rw, rh, T3.UnsignedIntType); }
      this.post.setSize(rw, rh); this.post.temporal.resize(this.temporal, rw, rh);
    };
    C.setPixelCap = px => { C.pixelCap = px; core.resize(true); return [core.rt.width, core.rt.height]; };

    // the highest preset, optionally extended (longer shadow and tree ranges); the frame-rate governor stays off
    C.quality = (extra = {}) => {
      g.settings.autoQ = false; g.settings.quality = 'ultra'; g.applyQuality();
      if (Object.keys(extra).length) { Object.assign(g.q, extra); g.applyQuality(); }
      core.dynScale = 1; core.resize(true);
      return Object.assign({}, g.q);
    };

    // ------------------------------------------------------------------ exposure: an offset in stops on the game's
    // auto-exposure target (the iris still adapts as in play), the way a camera operator rides exposure per shot
    C.ev = 0;
    const sky = g.sky, origSky = sky.update.bind(sky);
    sky.update = function (...a) { const r = origSky(...a); if (C.ev) this.exposure *= Math.pow(2, C.ev); return r; };
    C.setEV = (ev, snap) => { C.ev = ev || 0; if (snap) g._irisReady = false; };

    // ------------------------------------------------------------------ camera director
    const cam = g.cam, origCamUpdate = cam.update.bind(cam);
    C.ctx = () => {
      const f = g.fm, V = C._v, q = g.renderQuat, p = g.renderPos;
      return {
        t: C.shotT, st: C.sceneT, g, f, T: f.T, pos: p, quat: q,
        vel: V[0].set(f.vel.x, f.vel.y, f.vel.z),
        fwd: new V3(0, 0, -1).applyQuaternion(q), up: new V3(0, 1, 0).applyQuaternion(q), right: new V3(1, 0, 0).applyQuaternion(q),
        local: (x, y, z) => new V3(x, y, z).applyQuaternion(q).add(p), // model frame: +x right, +y up, -z forward
        ground: (x, z) => g.env.groundHeight(x, z), size: cam.size
      };
    };
    // the game's camera runs first (its clamps, field-of-view damping and cockpit eye), then the active rig takes over
    cam.update = function (dt, pos, quat, f, env) {
      const shake = this.shake; this.shake = 0; // its shake reads the wall clock: replaced by a deterministic one below
      if (C.rig && C.rig.type === 'cockpit') { this.mode = 'cockpit'; this.dragging = true; }
      origCamUpdate(dt, pos, quat, f, env);
      this.shake = shake;
      if (C.rig && C.rig.type !== 'game') applyRig(dt, env, shake); // 'game': the player's own camera, untouched
      else if (shake > 0.0005) shakeCam(this.camera, shake, this.mode === 'cockpit' ? this.ckCam : null);
    };
    function shakeCam(c, s, ck) {
      const t = C.t; c.rotateX(wob(t * 9, 1) * s * 0.012); c.rotateY(wob(t * 8, 7) * s * 0.012); c.rotateZ(wob(t * 7, 13) * s * 0.006); c.updateMatrixWorld();
      if (ck) { ck.rotateX(wob(t * 9, 1) * s * 0.012); ck.rotateZ(wob(t * 7, 13) * s * 0.006); }
    }
    const val = (x, ctx) => (typeof x === 'function' ? x(ctx) : x);
    const vec = (a, ctx) => { a = val(a, ctx); return a && a.isVector3 ? a.clone() : new V3(a[0], a[1], a[2]); };

    function applyRig(dt, env, shake) {
      const R = C.rig, c = cam.camera, ctx = C.ctx(), t = C.shotT;
      if (R.type === 'cockpit') {
        // pilot's eye: the game's own cockpit camera, aimed and zoomed by the shot
        cam.headYaw = (val(R.yaw, ctx) || 0) * DEG; cam.headPitch = (val(R.pitch, ctx) || 0) * DEG;
        const fov = val(R.fov, ctx) || 62; cam.ckFov = fov;
        c.fov = fov; c.updateProjectionMatrix();
        cam._e.set(cam.headPitch - 0.05, cam.headYaw, 0, 'YXZ'); cam.ckCam.quaternion.setFromEuler(cam._e); cam.ckCam.fov = fov; cam.ckCam.updateProjectionMatrix();
        // the outside view follows the eye too
        c.quaternion.copy(ctx.quat).multiply(C._q.setFromEuler(cam._e)); c.updateMatrixWorld();
        const hs = (R.handheld || 0) + shake * (R.shakeK !== undefined ? R.shakeK : 1);
        if (hs > 0.0005) shakeCam(c, hs, cam.ckCam);
        return;
      }
      let P, L, up = new V3(0, 1, 0), fov = val(R.fov, ctx) || 50;
      if (R.type === 'mount') {
        // rigid on the airframe: wing, engine, tail, gear or nose camera
        P = vec(R.at, ctx); P = ctx.local(P.x, P.y, P.z);
        const lk = vec(R.look, ctx); L = ctx.local(lk.x, lk.y, lk.z); up.copy(ctx.up);
      } else if (R.type === 'ship') {
        // camera ship flying formation: offset in a level, velocity-aligned frame, eased toward its station
        // The ship matches the aircraft's speed exactly; springs only smooth its heading frame and changes of station,
        // so it never falls behind, and a turn swings it around smoothly like a real camera aircraft.
        const sp = ctx.vel.length(), hNow = sp > 3 ? new V3(ctx.vel.x, 0, ctx.vel.z).normalize() : new V3(ctx.fwd.x, 0, ctx.fwd.z).normalize();
        const o = vec(R.offset, ctx); // [right, up, ahead] in that frame
        if (!C._ship || R._fresh) { C._ship = { h: hNow.clone(), o: o.clone() }; R._fresh = false; }
        C._ship.h.lerp(hNow, 1 - Math.exp(-(R.turn || 2) * dt)).normalize(); C._ship.o.lerp(o, 1 - Math.exp(-(R.stiff || 3) * dt));
        const h = C._ship.h, so = C._ship.o, side = new V3().crossVectors(h, up).normalize();
        P = ctx.pos.clone().addScaledVector(side, so.x).addScaledVector(up, so.y).addScaledVector(h, so.z);
        const lo = R.lookOff ? vec(R.lookOff, ctx) : new V3(0, 0, 0); L = ctx.local(lo.x, lo.y, lo.z);
      } else if (R.type === 'fixed') {
        // tripod or drone at a world point, aiming at the aircraft (or a fixed look point)
        P = vec(R.at, ctx);
        if (R.look) L = vec(R.look, ctx); else { const lo = R.lookOff ? vec(R.lookOff, ctx) : new V3(); L = ctx.local(lo.x, lo.y, lo.z); }
        if (R.frame) { const d = P.distanceTo(ctx.pos); fov = clamp(2 * Math.atan(val(R.frame, ctx) / 2 / Math.max(d, 1)) / DEG, R.minFov || 1.2, R.maxFov || 60); }
      } else if (R.type === 'spline') {
        // Catmull-Rom path through control points (world, or aircraft-relative with rel), eased along its length
        const u = (R.ease || ease)(clamp((t - (R.t0 || 0)) / R.dur, 0, 1));
        const pts = R.pts.map(p => { const v = vec(p, ctx); return R.rel ? ctx.local(v.x, v.y, v.z) : v; });
        P = catmull(pts, u);
        if (R.lookPts) { const lp = R.lookPts.map(p => { const v = vec(p, ctx); return R.relLook ? ctx.local(v.x, v.y, v.z) : v; }); L = catmull(lp, u); }
        else { const lo = R.lookOff ? vec(R.lookOff, ctx) : new V3(); L = ctx.local(lo.x, lo.y, lo.z); }
        if (R.fovPts) fov = catmull1(R.fovPts, u);
        if (R.frame) { const d = P.distanceTo(ctx.pos); fov = clamp(2 * Math.atan(val(R.frame, ctx) / 2 / Math.max(d, 1)) / DEG, R.minFov || 1.2, R.maxFov || 70); }
      } else if (R.type === 'orbit') {
        const yaw = val(R.yaw, ctx) * DEG, pit = val(R.pitch, ctx) * DEG, d = val(R.dist, ctx);
        const hdg = Math.atan2(-ctx.fwd.x, -ctx.fwd.z);
        P = new V3(Math.sin(yaw + hdg) * Math.cos(pit), Math.sin(pit), Math.cos(yaw + hdg) * Math.cos(pit)).multiplyScalar(d).add(ctx.pos);
        const lo = R.lookOff ? vec(R.lookOff, ctx) : new V3(); L = ctx.local(lo.x, lo.y, lo.z);
      } else if (R.type === 'func') {
        const o = R.fn(ctx); P = o.pos; L = o.look; if (o.up) up.copy(o.up); if (o.fov) fov = o.fov;
      }
      // never below the surface (a runway camera can sit at wheel height)
      if (!R.noClamp) { const gh = Math.max(env.groundHeight(P.x, P.z), env.isWater(P.x, P.z) ? 0 : -1e9); if (P.y < gh + (R.minAgl || 0.6)) P.y = gh + (R.minAgl || 0.6); }
      c.position.copy(P); c.up.copy(up); c.lookAt(L);
      if (R.roll) c.rotateZ(val(R.roll, ctx) * DEG);
      // operator aim lag: the head of the tripod follows the subject through a spring instead of locking on it
      const rate = R.aim !== undefined ? R.aim : 0;
      if (rate > 0) {
        if (!C._aimOk) { C._aim.copy(c.quaternion); C._aimOk = true; }
        C._aim.slerp(c.quaternion, 1 - Math.exp(-rate * dt)); c.quaternion.copy(C._aim);
      } else { C._aim.copy(c.quaternion); C._aimOk = true; }
      const hh = (R.handheld || 0) * 0.004;
      if (hh > 0) { c.rotateX(wob(t * 1.1, 3) * hh); c.rotateY(wob(t * 0.9, 11) * hh); c.rotateZ(wob(t * 0.7, 17) * hh * 0.5); }
      const sk = shake * (R.shakeK || 0); if (sk > 0.0005) shakeCam(c, sk, null);
      c.fov = fov; c.updateProjectionMatrix(); c.updateMatrixWorld();
      cam.ckCam.fov = fov; cam.ckCam.updateProjectionMatrix();
    }
    function catmull(P, u) {
      if (P.length === 1) return P[0].clone();
      const n = P.length - 1, x = u * n, i = Math.min(n - 1, Math.floor(x)), s = x - i;
      const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(n, i + 2)];
      const s2 = s * s, s3 = s2 * s;
      return new V3().addScaledVector(p0, -0.5 * s3 + s2 - 0.5 * s).addScaledVector(p1, 1.5 * s3 - 2.5 * s2 + 1).addScaledVector(p2, -1.5 * s3 + 2 * s2 + 0.5 * s).addScaledVector(p3, 0.5 * s3 - 0.5 * s2);
    }
    function catmull1(P, u) { return catmull(P.map(v => new V3(v, 0, 0)), u).x; }
    C.setRig = rig => {
      if (rig && rig.type !== 'cockpit') { cam.mode = rig.mode || 'chase'; cam.dragging = false; cam.headYaw = cam.headPitch = 0; }
      if (!rig) cam.dragging = false;
      if (rig) rig._fresh = true;
      C.rig = rig; C._aimOk = false; C._ship = null;
    };

    // ------------------------------------------------------------------ world helpers
    // the selected runway in world coordinates: threshold, direction, width, elevation and points along/beside it
    C.runway = () => {
      const g2 = window.__skyfallDebug.runwayGeom(g.selRunway);
      const at = (along, side = 0, agl = 0) => { const x = g2.x + g2.ux * along - g2.uz * side, z = g2.z + g2.uz * along + g2.ux * side; return new V3(x, g.env.groundHeight(x, z) + agl, z); };
      return Object.assign({}, g2, { at });
    };
    C.groundAt = (x, z) => g.env.groundHeight(x, z);
    C.toLocal = (lat, lon, agl = 0) => { const p = window.__skyfallDebug.Geo.toLocal(lat, lon); return new V3(p.x, C.groundAt(p.x, p.z) + agl, p.z); };

    // ------------------------------------------------------------------ scripted pilot (inputs only)
    const inp = g.input, origIn = inp.update.bind(inp);
    inp.update = dt => {
      const c = origIn(dt);
      if (C.pilot) {
        const o = C.pilot(C.ctx(), dt) || {};
        for (const k of ['pitch', 'roll', 'yaw', 'brake']) if (o[k] !== undefined) c[k] = clamp(o[k], -1, 1);
        if (o.reverse !== undefined) c.reverse = !!o.reverse;
        if (o.throttle !== undefined) g.fm.throttle = clamp(o.throttle, 0, 1);
      }
      return c;
    };
    C.setPilot = fn => { C.pilot = fn; };
    // PD helpers for scripted manoeuvres on top of the type's own control law
    C.law = {
      bank: (f, target, k = 0.05, kd = 0.02) => clamp((target - f.bank) * k - (f.w ? f.w.x * (180 / Math.PI) : 0) * kd, -1, 1),
      // stick + is a pull (nose up): attitude error minus a little pitch-rate damping
      pitch: (f, target, k = 0.12, kd = 0.05) => clamp((target - f.pitch) * k - (f.w ? f.w.y * (180 / Math.PI) : 0) * kd, -1, 1)
    };

    // ------------------------------------------------------------------ scenario setup (the player's own setup choices)
    C.setup = async o => {
      C.setManual(false); C.setRig(null); C.setPilot(null); C.unseed();
      const D = window.__skyfallDebug;
      if (g.state !== 'hangar') g.toHangar();
      await waitFor(() => g.state === 'hangar' && !g.gate, 120000);
      const s = g.sel;
      Object.assign(s, { start: o.start || 'runway', tod: o.tod !== undefined ? o.tod : s.tod, season: o.season !== undefined ? String(o.season) : s.season, wx: o.wx || s.wx, flow: o.flow !== undefined ? o.flow : 1 });
      if (o.wind) { s.wd = o.wind[0]; s.ws = o.wind[1]; s.tb = o.wind[2] !== undefined ? o.wind[2] : s.tb; }
      g.settings.traffic = o.traffic || 'off'; g.settings.buildings = o.buildings !== false; g.settings.trees = o.trees !== false;
      if (o.ac && g.fm.T.id !== o.ac) g.setAircraft(o.ac, true);
      if (o.fuel !== undefined) { s.fuel = o.fuel; g.fuelFrac = o.fuel; } // fraction of full tanks: the take-off weight
      const apt = D.AIRPORTS.find(a => a.id === o.apt);
      if (!apt) throw new Error('unknown airport ' + o.apt);
      if (!g.airport || g.airport.id !== apt.id || (o.rwy && g.sel.rwy !== o.rwy)) { g.setAirport(apt, o.rwy); await waitFor(() => !g.gate, 180000); }
      g.applySky();
      if (o.seed !== undefined) C.seed(o.seed);
      g.ui.fly();
      await waitFor(() => g.state === 'flight' && !g.gate, 240000);
      C.sceneT = 0; C.shotT = 0;
      return C.status();
    };
    // put the aircraft in trimmed flight anywhere near the airport (what the map's teleport and type swap do)
    C.placeAir = o => {
      const f = g.fm, T = f.T, D = window.__skyfallDebug;
      const y = o.alt !== undefined ? o.alt : (C.groundAt(o.x, o.z) + (o.agl || 600));
      // speed as indicated (ias) or true (tas) airspeed in knots; the trim solution wants true airspeed
      const sp = (o.tas || (o.ias || T.vcruise * 0.6) * Math.sqrt(1.225 / isaRho(y))) * KT;
      const flap = o.flap || 0, gear = o.gear ? 1 : 0, gam = o.gamma || 0;
      const tr = g.trimSolve(T, sp, y, flap, gear || T.gearFixed, gam);
      f.place({ x: o.x, y, z: o.z, heading: o.hdg, pitch: tr.alpha / DEG + gam, alpha: tr.alpha / DEG, speed: sp, onGround: false, gear, flapIdx: flap, throttle: tr.thr, fuel: g.fuelFrac });
      f.N = tr.N; if (T.engine.type === 'piston') f.rpm = tr.rpm;
      if (T.law === 'direct') f.trim = clamp(-tr.de / T.trimRange, -1, 1); else { const c = f.ctl; c.ths = clamp(tr.de, -0.2, 0.07); c.gref = gam * DEG; c.mode = 'flt'; c.blend = 1; }
      f.derive(g.env); g.spawnNeedsGround = false; g.waitGround = null;
      g.renderPos.set(f.pos.x, f.pos.y, f.pos.z); g._pp.copy(g.renderPos); g.renderQuat.set(f.quat.x, f.quat.y, f.quat.z, f.quat.w); g._pq.copy(g.renderQuat); g.acc = 0;
      g.cam.snap(g.renderQuat); g.effects.clear(); g.calls.clear();
      const ias = sp * Math.sqrt(isaRho(y) / 1.225) / KT;
      Object.assign(g.ap, { on: false, athr: false, appr: false, lat: 'HDG', vert: 'ALT', fpa: null, vs: null, hdg: Math.round(o.hdg), alt: y, spd: Math.round(ias) }); f.ap = g.ap;
      C.cut();
      return C.status();
    };
    // stream the world around the current camera until it is complete (simulation frozen meanwhile)
    C.settle = async (maxMs = 60000, minMs = 1500) => {
      const t0 = performance.now(), ts = g.timeScale; g.timeScale = 0; const wasManual = C.manual; C.manual = true;
      let quiet = 0;
      try {
        while (performance.now() - t0 < maxMs) {
          g.frame(1 / C.fps); C.shotT -= 0; // frozen sim: the world streams and builds
          await new Promise(r => setTimeout(r, 16));
          const pend = g.store.pendingOf(g.terrain.nightOn ? ['img', 'dem', 'night'] : ['img', 'dem']) + g.terrain.pending();
          quiet = pend === 0 ? quiet + 1 : 0;
          if (quiet > 30 && performance.now() - t0 > minMs) break;
        }
      } finally { g.timeScale = ts; C.manual = wasManual; }
      return performance.now() - t0;
    };
    function waitFor(fn, ms) {
      return new Promise((ok, bad) => { const t0 = performance.now(); (function poll() { let v = false; try { v = fn(); } catch (e) { } if (v) return ok(true); if (performance.now() - t0 > ms) return bad(new Error('cine: timeout')); setTimeout(poll, 100); })(); });
    }
    C.waitFor = waitFor;

    // ------------------------------------------------------------------ audio command recording
    // Every call the game makes into its sound engine is logged with the frame it happened on; renderAudio() replays the
    // log into an OfflineAudioContext with the same engine code, so the soundtrack is the game's own, frame-accurate.
    const A = g.audio;
    for (const m of ['update', 'play', 'tone', 'noise', 'speak', 'pa', 'silence', 'setType', 'start']) {
      const orig = A[m].bind(A);
      A[m] = function (...args) {
        if (C.rec && !A.__replay) {
          let a = args;
          if (m === 'update') a = [args[0], Object.assign({}, args[1])];
          else if (m === 'setType') a = [args[0] && args[0].id ? args[0].id : args[0]];
          C.rec.log.push([C.rec.f, m, a]);
        }
        if (C.rec && (m === 'speak' || m === 'pa')) return; // spoken lines are rendered offline from the log
        return orig(...args);
      };
    }
    C.record = on => { C.rec = on ? { f: 0, log: [[0, 'setType', [g.fm.T.id]]], track: [] } : null; return on; };
    C.takeTrack = () => (C.rec ? C.rec.track : []);
    C.takeLog = () => { const r = C.rec; C.rec = null; return r ? r.log : []; };
    return C;
  }

  // Offline replay of a recorded audio log. Runs the simulator's own AudioEngine against an OfflineAudioContext,
  // applying each frame's update at exactly its time. Returns interleaved 16-bit PCM WAV as base64.
  async function renderAudio(g, log, o = {}) {
    const fps = o.fps || 60, sr = o.sampleRate || 48000, frames = o.frames || (log.length ? log[log.length - 1][0] + 1 : 1);
    const dur = frames / fps + (o.tail || 1.5);
    const ctx = new OfflineAudioContext(2, Math.ceil(dur * sr), sr);
    const Engine = g.audio.constructor, E = new Engine();
    const RealAC = window.AudioContext; window.AudioContext = function () { return ctx; };
    try { E.start(); } finally { window.AudioContext = RealAC; }
    if (!E.ok) throw new Error('offline audio engine did not start');
    E.__replay = true; E.speak = () => { }; E.pa = () => { };
    const byFrame = new Map(); for (const e of log) { if (!byFrame.has(e[0])) byFrame.set(e[0], []); byFrame.get(e[0]).push(e); }
    const D = window.__skyfallDebug;
    const apply = list => { for (const [, m, a] of list) { if (m === 'setType') { E.typeKey = ''; E.setType(D.AIRCRAFT_DB[a[0]] || a[0]); } else if (m !== 'start' && E[m]) E[m](...a); } };
    if (byFrame.has(0)) apply(byFrame.get(0));
    const keys = [...byFrame.keys()].filter(k => k > 0).sort((a, b) => a - b);
    // step k produces captured frame k-1 (shown at (k-1)/fps): its sound starts with that picture
    for (const k of keys) ctx.suspend((k - 1) / fps + (k === 1 ? 1 / sr * 128 : 0)).then(() => { apply(byFrame.get(k)); ctx.resume(); });
    const buf = await ctx.startRendering();
    return wav(buf);
  }
  function wav(buf) {
    const n = buf.length, ch = buf.numberOfChannels, sr = buf.sampleRate, data = new DataView(new ArrayBuffer(44 + n * ch * 2));
    const S = (o, s) => { for (let i = 0; i < s.length; i++) data.setUint8(o + i, s.charCodeAt(i)); };
    S(0, 'RIFF'); data.setUint32(4, 36 + n * ch * 2, true); S(8, 'WAVE'); S(12, 'fmt '); data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, ch, true);
    data.setUint32(24, sr, true); data.setUint32(28, sr * ch * 2, true); data.setUint16(32, ch * 2, true); data.setUint16(34, 16, true); S(36, 'data'); data.setUint32(40, n * ch * 2, true);
    const cs = []; for (let c = 0; c < ch; c++) cs.push(buf.getChannelData(c));
    let off = 44; for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { data.setInt16(off, clamp(cs[c][i], -1, 1) * 32767, true); off += 2; }
    const u8 = new Uint8Array(data.buffer); let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(s);
  }

  window.SkyfallCine = { attach, renderAudio, ease, smooth, lerp, clamp, wob };
  // /fs?cine attaches as soon as the game exists (for live use of the camera director from the console)
  if (/[?&]cine\b/.test(location.search)) (function wait() { if (window.__skyfall && window.__skyfall.cam && window.__skyfall.input) attach(window.__skyfall); else setTimeout(wait, 200); })();
})();
