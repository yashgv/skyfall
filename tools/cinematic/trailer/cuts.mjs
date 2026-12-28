// SKYFALL trailer: the edit. Every clip is a slice of a captured shot (in = seconds into the shot); clips play
// back to back with hard cuts. Cards are timeline items with no footage (black, title, end card).
// Music arrangements are placed on the edit with T.at(clip) (edit time a clip starts) and T.ev(shot, shotT) (edit time
// of a moment inside a shot, e.g. lift-off, a lightning strike, touchdown), so hits land on real events.
import { Score, note } from '../score.mjs';

// moments inside shots, measured in the dry runs (scene times converted to shot times)
export const EVENTS = {
  levers: ['b2_levers', 0.25],     // thrust levers start forward (scene 4.5 s)
  rotate: ['b5_rotate', 1.8],      // VR (scene ~39 s)
  liftoff: ['b5_rotate', 3.8],     // main gear off (scene ~41 s)
  strike1: ['s1_cell', 1.2], strike2: ['s2_deck', 1.0], strike3: ['s3_wing', 1.0],
  beach: ['m2_beach', 3.0],        // over Maho Beach (scene ~36.6 s)
  touchdown: ['m4_touch', 2.5]     // main gear contact (scene 42.7 s)
};

const C = (shot, inn, dur, o = {}) => Object.assign({ shot, in: inn, dur }, o);
const card = (kind, dur, o = {}) => Object.assign({ card: kind, dur }, o);

export const cuts = {
  // ------------------------------------------------------------------ flagship, ~90 s
  master: {
    w: 3840, h: 2160, letterbox: 2.39,
    clips: [
      card('black', 1.0),
      // I — blue hour, cold and dark
      C('a1_deck', 0.6, 4.6), C('a3_fan', 1.0, 2.8), C('a4_stand', 1.2, 2.6),
      // II — line-up and take-off
      C('b1_lineup', 0.6, 2.8), C('b2_levers', 0.0, 2.0), C('b2b_n1', 0.6, 2.0), C('b3_roll_pov', 1.0, 2.6), C('b4_gear', 0.6, 2.2),
      C('b5_rotate', 1.2, 3.4), C('b6_overhead', 0.4, 3.0), C('b7_wing', 0.8, 2.4), C('b8_valley', 0.8, 3.0),
      // III — the world
      C('c1_cumulus', 1.0, 2.8), C('c2_alps', 1.5, 2.8), C('h1_everest', 1.0, 3.4), C('h2_topdown', 1.0, 2.2),
      C('k1_pass', 'pass-1.7', 2.6), C('k2_turn', 0.8, 3.2), C('k3_pov', 0.6, 2.4), C('r1_sugarloaf', 1.5, 2.8),
      // gameplay: one uninterrupted take, full frame (no letterbox) with the real HUD
      C('g1_play', 1.0, 4.6, { full: true, caption: 'GAMEPLAY  ·  in-game chase camera and HUD' }),
      // IV — weather
      C('s1_cell', 0.6, 3.0), C('s2_deck', 0.4, 2.8), C('s3_wing', 0.3, 2.4),
      // V — Maho Beach
      C('m1_tele', 1.8, 3.4), C('m2_beach', 1.4, 3.2), C('m3_flare_pov', 0.6, 3.6), C('m4_touch', 1.6, 3.0),
      card('title', 4.5), card('end', 2.8)
    ],
    music: masterScore
  },
  // ------------------------------------------------------------------ 30 s promo
  promo30: {
    w: 3840, h: 2160, letterbox: 2.39,
    clips: [
      C('a1_deck', 1.2, 2.0), C('b2_levers', 0.0, 1.4), C('b5_rotate', 2.2, 2.4), C('b6_overhead', 0.6, 1.8),
      C('h1_everest', 1.4, 2.2), C('k1_pass', 'pass-1.2', 1.8), C('k2_turn', 1.2, 2.0), C('r1_sugarloaf', 2.0, 1.8),
      C('g1_play', 1.5, 3.0, { full: true, caption: 'GAMEPLAY  ·  in-game chase camera and HUD' }),
      C('s2_deck', 0.6, 1.8), C('m2_beach', 2.0, 2.2), C('m4_touch', 1.8, 2.2),
      card('title', 3.0), card('end', 2.0)
    ],
    music: promoScore
  },
  // ------------------------------------------------------------------ 15 s teaser
  teaser15: {
    w: 3840, h: 2160, letterbox: 2.39,
    clips: [
      C('a1_deck', 1.6, 1.6), C('b5_rotate', 2.6, 2.0), C('k1_pass', 'pass-0.9', 1.4), C('h1_everest', 1.8, 1.6),
      C('s2_deck', 0.6, 1.4), C('m2_beach', 2.2, 2.0), card('title', 3.0), card('end', 1.6)
    ],
    music: teaserScore
  }
};
// vertical 9:16: the promo edit, reframed per frame on the tracked aircraft (cockpit shots stay centred, the gameplay
// take is shown whole over a blurred fill so its HUD is not cropped)
cuts.vertical = Object.assign({}, cuts.promo30, { w: 1080, h: 1920, letterbox: 0, vertical: true });

// ------------------------------------------------------------------ timeline helpers
export function timeline(cut, metas) {
  let t = 0; const items = [];
  for (const c of cut.clips) {
    const it = Object.assign({}, c, { at: t });
    if (typeof it.in === 'string') { // 'pass-1.7': relative to the closest approach of the aircraft to the camera
      const m = metas[it.shot]; const [k, off] = it.in.split('-');
      let best = 0; m.track.forEach((tr, i) => { if (tr[3] < m.track[best][3]) best = i; });
      it.in = Math.max(0, best / m.fps - (+off || 0)); it.pass = best / m.fps;
    }
    items.push(it); t += c.dur;
  }
  const T = {
    len: t, items,
    at: id => { const it = items.find(x => (x.shot || x.card) === id); if (!it) throw new Error('no clip ' + id); return it.at; },
    has: id => items.some(x => (x.shot || x.card) === id),
    // edit time of a moment inside a shot (null when that moment is not inside the clip)
    ev: (shot, st) => { const it = items.find(x => x.shot === shot); if (!it || st < it.in || st > it.in + it.dur) return null; return it.at + st - it.in; },
    E: name => (EVENTS[name] ? T.ev(...EVENTS[name]) : null)
  };
  return T;
}

// ------------------------------------------------------------------ score: D minor, original
// i – VI – III – VII (Dm – Bb – F – C), resolving to D major at the title
const CH = { Dm: ['D2', 'A2', 'D3', 'F3', 'A3'], Bb: ['Bb1', 'F2', 'D3', 'F3', 'Bb3'], F: ['F2', 'C3', 'F3', 'A3', 'C4'], C: ['C2', 'G2', 'C3', 'E3', 'G3'], D: ['D2', 'A2', 'D3', 'F#3', 'A3'] };
const OST = ['D3', 'D3', 'A3', 'D3', 'F3', 'D3', 'A3', 'C4'];

function masterScore(T) {
  const S = new Score(T.len + 3), title = T.at('title'), end = T.at('end');
  const tLine = T.at('b1_lineup'), tLev = T.E('levers') ?? T.at('b2_levers'), tLift = T.E('liftoff'), tWorld = T.at('c1_cumulus');
  const tPlay = T.at('g1_play'), tStorm = T.at('s1_cell'), tLand = T.at('m1_tele'), tTD = T.E('touchdown') ?? T.at('m4_touch') + 0.9;
  // I: cold drone and a sparse felt-bell motif in the dark
  S.drone(0, tLift - 0.2, 'D1', { att: 4, gain: 0.2, swell: t => 0.7 + 0.3 * Math.min(1, t / 12) });
  S.pad(0.6, tLine - 0.6, ['D3', 'A3', 'E4'], { cut: [260, 700], gain: 0.13, att: 4, rel: 3 });
  [[1.4, 'A4'], [3.2, 'F4'], [4.9, 'E4'], [6.6, 'D4'], [9.6, 'A4'], [11.3, 'C5'], [13.0, 'D5']].forEach(([t, n], i) => S.bell(t, n, { gain: 0.1, pan: i % 2 ? 0.25 : -0.25 }));
  // II: the line-up opens the pad; brake release starts the pulse and ostinato; a riser into lift-off
  S.pad(tLine, tLift - tLine, CH.Dm, { cut: t => 400 + 900 * Math.min(1, t / (tLift - tLine)), gain: 0.16, att: 1.2, rel: 0.4 });
  S.pulse(tLev, tLift - 0.05, 100, { gain: 0.32, vol: u => 0.45 + 0.55 * u });
  S.ostinato(tLev, tLift - 0.05, 100, OST, { gain: 0.085, bright: u => 0.15 + 0.75 * u, vol: u => 0.5 + 0.5 * u });
  S.riser(tLift - 4.5, tLift, { gain: 0.09 });
  S.wash(tLift - 2.6, 2.6, { reverse: true, gain: 0.05 });
  // lift-off: the hit, then the theme through the world section
  S.braam(tLift, ['D1', 'D2', 'A2', 'D3', 'F3'], { gain: 0.36, dur: 3.2 }); S.boom(tLift, { gain: 0.55 }); S.wash(tLift, 3.5, { gain: 0.045, dec: 1.4 });
  const prog = ['Dm', 'Bb', 'F', 'C'], bar = 60 / 100 * 4; let t = tLift + 0.02, k = 0;
  while (t < tStorm - 0.1) {
    const len = Math.min(bar * 2, tStorm - t), ch = CH[prog[k % 4]];
    const quiet = t >= tPlay - 0.5 ? 0.55 : 1; // sits back under the gameplay take so its own sound reads
    S.pad(t, len, ch, { cut: [1300, 1900], gain: 0.2 * quiet, att: 0.25, rel: 0.6, send: 0.5 });
    S.pad(t, len, ch.slice(2).map(n => n.replace(/\d$/, d => +d + 1)), { cut: [2200, 3000], gain: 0.07 * quiet, att: 0.6, rel: 0.8, voices: 3 });
    S.ostinato(t, t + len, 100, OST.map(n => ({ D3: ch[2], A3: ch[4], F3: ch[3] })[n] || n), { gain: 0.07 * quiet, bright: () => 0.85 });
    for (let b = 0; b < 8 && t + b * bar / 4 < t + len; b++) if (b % 2 === 0) S.taiko(t + b * bar / 4, { gain: (b % 4 === 0 ? 0.32 : 0.2) * quiet, pan: b % 4 ? 0.2 : -0.1 });
    t += len; k++;
  }
  S.braam(tWorld, ['Bb0', 'Bb1', 'F2', 'D3'], { gain: 0.2, dur: 2.2 });
  // IV: the theme stops dead; storm tension (D against Eb), hits on the lightning
  S.drone(tStorm, tLand - tStorm, 'D1', { att: 0.4, rel: 1.2, gain: 0.22 });
  S.pad(tStorm, tLand - tStorm, ['D3', 'Eb3', 'A3', 'Bb3'], { cut: [500, 1500], gain: 0.17, att: 0.3, rel: 1.5, det: 14 });
  S.ostinato(tStorm, tLand - 0.3, 100, ['D2', 'D2', 'Eb2', 'D2'], { div: 4, gain: 0.06, bright: () => 0.35, dec: 0.1 });
  for (const e of ['strike1', 'strike2', 'strike3']) { const te = T.E(e); if (te !== null) { S.taiko(te, { f: 62, gain: 0.5, dec: 0.9 }); S.boom(te + 0.02, { gain: 0.48, f0: 70, dec: 1.6 }); S.wash(te + 0.03, 1.8, { gain: 0.04, fc: 3500, dec: 0.9 }); } }
  // V: near silence before touchdown — one high held note; touchdown impact; resolve to D major into the title
  S.pad(tLand, tTD - tLand, ['A4'], { cut: [1500, 2500], gain: 0.07, att: 1.5, rel: 0.4, voices: 3 });
  S.drone(tLand, tTD - tLand, 'D1', { att: 2, rel: 0.3, gain: 0.08 });
  S.boom(tTD, { gain: 0.45, f0: 80, dec: 1.6 }); S.braam(tTD, ['D1', 'D2', 'A2'], { gain: 0.16, dur: 1.5, open: 900 });
  S.pad(tTD + 0.4, title - tTD + 0.6, CH.D, { cut: [600, 1600], gain: 0.13, att: 1.6, rel: 0.4 });
  // title sting
  S.braam(title, ['D1', 'D2', 'A2', 'D3', 'F#3', 'A3'], { gain: 0.36, dur: 3.6, dec: 2.2 }); S.boom(title, { gain: 0.55, dec: 3 }); S.wash(title, 4, { gain: 0.05, dec: 2 });
  S.pad(title, end - title + 1.5, CH.D.concat(['D4', 'F#4']), { cut: [1600, 900], gain: 0.18, att: 0.3, rel: 2.5, send: 0.7 });
  S.bell(title + 0.9, 'D5', { gain: 0.09 }); S.bell(title + 1.6, 'A5', { gain: 0.06 });
  return S.render({ fadeIn: 0.3, fadeOut: 2.0 });
}

function promoScore(T) {
  const S = new Score(T.len + 2), title = T.at('title'), tLift = T.E('liftoff') ?? T.at('b5_rotate') + 1.6, tPlay = T.at('g1_play'), tStorm = T.at('s2_deck'), tTD = T.E('touchdown') ?? T.at('m4_touch') + 0.7;
  S.drone(0, tLift, 'D1', { att: 1, gain: 0.2 }); S.bell(0.3, 'A4', { gain: 0.1 }); S.bell(1.4, 'D5', { gain: 0.08 });
  S.pulse(T.at('b2_levers'), tLift - 0.05, 100, { gain: 0.3, vol: u => 0.5 + 0.5 * u }); S.ostinato(T.at('b2_levers'), tLift - 0.05, 100, OST, { gain: 0.08, bright: u => 0.3 + 0.6 * u });
  S.riser(tLift - 3, tLift, { gain: 0.09 });
  S.braam(tLift, undefined, { gain: 0.36 }); S.boom(tLift, { gain: 0.55 });
  const prog = ['Dm', 'Bb', 'F', 'C'], bar = 2.4; let t = tLift + 0.02, k = 0;
  while (t < tStorm - 0.05) {
    const len = Math.min(bar, tStorm - t), ch = CH[prog[k % 4]], quiet = t >= tPlay - 0.3 ? 0.55 : 1;
    S.pad(t, len, ch, { cut: [1300, 1900], gain: 0.2 * quiet, att: 0.2, rel: 0.5 });
    S.ostinato(t, t + len, 100, OST, { gain: 0.07 * quiet, bright: () => 0.85 });
    for (let b = 0; b < 4; b++) if (t + b * 0.6 < t + len) S.taiko(t + b * 0.6, { gain: (b % 2 ? 0.2 : 0.3) * quiet });
    t += len; k++;
  }
  const st = T.E('strike2'); S.pad(tStorm, tTD - tStorm, ['D3', 'Eb3', 'A3'], { cut: [500, 1200], gain: 0.12, att: 0.2, rel: 0.3 });
  if (st !== null) { S.taiko(st, { f: 62, gain: 0.4, dec: 0.8 }); S.boom(st, { gain: 0.3, f0: 70 }); }
  S.boom(tTD, { gain: 0.45, f0: 80, dec: 1.4 });
  S.braam(title, ['D1', 'D2', 'A2', 'D3', 'F#3', 'A3'], { gain: 0.36, dur: 3, dec: 2 }); S.boom(title, { gain: 0.55, dec: 2.6 }); S.wash(title, 3, { gain: 0.05 });
  S.pad(title, T.len - title + 1, CH.D, { cut: [1600, 900], gain: 0.16, att: 0.3, rel: 1.5, send: 0.7 });
  return S.render({ fadeIn: 0.05, fadeOut: 1.5 });
}

function teaserScore(T) {
  const S = new Score(T.len + 2), title = T.at('title'), tLift = T.E('liftoff') ?? T.at('b5_rotate') + 1.2;
  S.drone(0, tLift, 'D1', { att: 0.5, gain: 0.2 }); S.riser(0.2, tLift, { gain: 0.09 }); S.pulse(0.2, tLift - 0.05, 100, { gain: 0.28, vol: u => 0.4 + 0.6 * u });
  S.braam(tLift, undefined, { gain: 0.36 }); S.boom(tLift, { gain: 0.55 });
  let t = tLift + 0.02; const prog = ['Dm', 'Bb', 'F', 'C']; let k = 0;
  while (t < title - 0.05) { const len = Math.min(2.4, title - t); S.pad(t, len, CH[prog[k++ % 4]], { cut: [1300, 1900], gain: 0.2, att: 0.15, rel: 0.4 }); for (let b = 0; b < 4; b++) if (t + b * 0.6 < title) S.taiko(t + b * 0.6, { gain: b % 2 ? 0.2 : 0.3 }); S.ostinato(t, t + len, 100, OST, { gain: 0.07, bright: () => 0.85 }); t += len; }
  S.braam(title, ['D1', 'D2', 'A2', 'D3', 'F#3', 'A3'], { gain: 0.36, dur: 3, dec: 2 }); S.boom(title, { gain: 0.55, dec: 2.6 });
  S.pad(title, T.len - title + 1, CH.D, { cut: [1600, 900], gain: 0.16, att: 0.3, rel: 1.5, send: 0.7 });
  return S.render({ fadeIn: 0.05, fadeOut: 1.2 });
}
export { note };
