// Deterministic, fixed-step capture of a shot plan from the running game.
//   node tools/cinematic/capture.mjs --project tools/cinematic/trailer/project.js --tag preview --w 960 --h 540 --every 3
//   node tools/cinematic/capture.mjs --project ... --tag final --w 3840 --h 2160 --cap 8.4e6 --only b1_lineup,b2_roll_pov
//   node tools/cinematic/capture.mjs --project ... --dry takeoff:60      (log the scene's flight every 0.5 s, no capture)
//   node tools/cinematic/capture.mjs --stills c1_cumulus@3.0,h2_topdown@2.5 --w 3840 --h 2160 --cap 8.4e6 --tag stills
//     (fly each shot to that moment, hold the simulation so temporal AA converges, save a lossless PNG)
// Frames go to <out>/<tag>/<shot>/f00000.jpg with meta.json (frame count, the game's audio command log for that shot,
// the aircraft's on-screen track and the flight state at the start and end).
import fs from 'node:fs';
import path from 'node:path';
import { session, OUT } from './session.mjs';

const A = {}; for (let i = 2; i < process.argv.length; i++) { const k = process.argv[i]; if (k.startsWith('--')) { const v = process.argv[i + 1]; if (v === undefined || v.startsWith('--')) A[k.slice(2)] = true; else { A[k.slice(2)] = v; i++; } } }
const W = +(A.w || 1920), H = +(A.h || 1080), every = +(A.every || 1), q = +(A.q || 95), tag = A.tag || 'preview';
const out = path.join(A.out || OUT, tag);
const project = fs.readFileSync(path.resolve(A.project || 'tools/cinematic/trailer/project.js'), 'utf8');
// --keep ranges.json: { shotId: [in, out] } in shot seconds; only frames inside (plus a small handle) are written
const keep = A.keep ? JSON.parse(fs.readFileSync(A.keep, 'utf8')) : null;
const only = A.only ? String(A.only).split(',') : null, onlyScene = A.scene ? String(A.scene).split(',') : null;

const page = await session({ width: W, height: H, port: +(A.port || 9350), pixelCap: A.cap ? +A.cap : undefined, ...(A.profile ? { profile: A.profile } : {}) });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
try {
  await page.eval(project);
  if (A.stills) {
    const want = String(A.stills).split(',').map(x => { const [id, t] = x.split('@'); return { id, t: +t }; });
    const list = JSON.parse(await page.eval('CINE_PROJECT.list()')), order = [...new Set(list.map(s => s.scene))];
    const items = want.map(w => Object.assign({}, list.find(s => s.id === w.id), { at: w.t })).sort((a, b) => order.indexOf(a.scene) - order.indexOf(b.scene) || (a.t0 + a.at) - (b.t0 + b.at));
    fs.mkdirSync(out, { recursive: true }); let cur = null;
    for (const s of items) {
      if (!s.scene) throw new Error('no shot ' + s.id);
      if (cur !== s.scene || (await page.eval('C.sceneT')) > s.t0 + 1e-3) { log('scene', s.scene); await page.eval(`CINE_PROJECT.loadScene('${s.scene}')`); cur = s.scene; }
      await page.eval(`C.advance(${s.t0}, 1 / 60)`); await page.eval(`CINE_PROJECT.startShot('${s.id}')`); await page.eval('C.settle(90000)');
      await page.eval(`(() => { const n = Math.round(${s.at} * 60); for (let i = 0; i < n; i++) C.step(1, 1 / 60); return 1; })()`);
      await page.eval('C.settle(30000, 600)'); // hold: the image converges with the aircraft frozen mid-flight
      const f = path.join(out, `${s.id}_${s.at.toFixed(2)}.png`); fs.writeFileSync(f, await page.shot('png')); log('still', f);
    }
  } else if (A.dry) {
    const [scene, secs] = String(A.dry).split(':');
    log('load', scene, await page.eval(`CINE_PROJECT.loadScene('${scene}')`));
    await page.eval(`C.setRig({ type: 'orbit', yaw: 30, pitch: 8, dist: __skyfall.cam.size * 2.5, fov: 45 }); 1`);
    for (let t = +(A.dstep || 0.5); t <= +(secs || 60) + 1e-6; t = +(t + +(A.dstep || 0.5)).toFixed(4)) {
      const s = await page.eval(`(C.advance(${t}, 1 / 60), JSON.stringify(Object.assign(C.status(), { x: Math.round(__skyfall.fm.pos.x), z: Math.round(__skyfall.fm.pos.z), along: (() => { const R = C.runway(), f = __skyfall.fm; return Math.round((f.pos.x - R.x) * R.ux + (f.pos.z - R.z) * R.uz); })() })))`);
      console.log(s);
    }
  } else {
    let shots = JSON.parse(await page.eval('CINE_PROJECT.list()'));
    if (only) shots = shots.filter(s => only.includes(s.id));
    if (onlyScene) shots = shots.filter(s => onlyScene.includes(s.scene));
    // shooting order: scene by scene (in plan order), time order within a scene, so each scene is flown once
    const order = [...new Set(shots.map(s => s.scene))];
    shots.sort((a, b) => order.indexOf(a.scene) - order.indexOf(b.scene) || a.t0 - b.t0);
    let cur = null;
    for (const s of shots) {
      const t0 = Date.now();
      const sceneT = cur === s.scene ? await page.eval('C.sceneT') : Infinity;
      if (cur !== s.scene || sceneT > s.t0 + 1e-3) { log('scene', s.scene, await page.eval(`CINE_PROJECT.loadScene('${s.scene}')`)); cur = s.scene; }
      const n = await page.eval(`C.advance(${s.t0}, 1 / 60)`);
      const st0 = await page.eval(`CINE_PROJECT.startShot('${s.id}')`);
      const settle = await page.eval(`C.settle(90000)`);
      const dir = path.join(out, s.id); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
      await page.eval('C.record(true)'); const e0 = page.errors.length;
      const N = Math.round(s.dur * 60); let k = 0;
      const kr = keep && keep[s.id], first = kr ? Math.max(0, Math.floor((kr[0] - 0.25) * 60)) : 0, last = kr ? Math.min(N - 1, Math.ceil((kr[1] + 0.25) * 60)) : N - 1;
      for (let i = 0; i < N; i++) {
        await page.eval('C.step(1, 1 / 60), 1');
        if (i >= first && i <= last && (i - first) % every === 0) fs.writeFileSync(path.join(dir, 'f' + String(k++).padStart(5, '0') + '.jpg'), await page.shot('jpeg', q));
      }
      const track = await page.eval('JSON.stringify(C.takeTrack())'), alog = await page.eval('JSON.stringify(C.takeLog())');
      const st1 = await page.eval('JSON.stringify(C.status())');
      fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify({ id: s.id, scene: s.scene, t0: s.t0, dur: s.dur, fps: 60, every, frames: N, saved: k, first, errors: page.errors.slice(e0), w: W, h: H, start: JSON.parse(st0), end: JSON.parse(st1), track: JSON.parse(track), audio: JSON.parse(alog) }));
      if (page.errors.length > e0) log('WARNING', s.id, page.errors.length - e0, 'page errors during the shot');
      log('shot', s.id, `ff ${n} frames, settle ${Math.round(settle)} ms, ${k} saved, ${((Date.now() - t0) / 1000).toFixed(0)} s`, st1);
    }
  }
  log('page errors:', page.errors.length);
} finally { await page.close(); }
