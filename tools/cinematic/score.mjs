// An original trailer score, synthesised offline (no samples, no third-party music): a small instrument library
// rendered sample by sample into a stereo float buffer with a Freeverb-style reverb send, then written as a 32-bit
// float WAV. Arrangements live with the edit (trailer/cuts.mjs): each calls the instruments at the cut points.
//   import { Score } from './score.mjs'; const S = new Score(92); S.pad(...); S.hit(...); S.write('music.wav');
import fs from 'node:fs';

const SR = 48000, TAU = Math.PI * 2;
export const note = n => { // 'D2', 'F#3', 'Bb1' -> Hz
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(n); if (!m) return +n;
  const pc = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return 440 * Math.pow(2, (pc + (+m[3] + 1) * 12 - 69) / 12);
};
const hz = f => (typeof f === 'string' ? note(f) : f);
// deterministic noise
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 * 2 - 1; }; }
// band-limited saw (polyBLEP)
function blep(t, dt) { if (t < dt) { t /= dt; return t + t - t * t - 1; } if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; } return 0; }
// Chamberlin state-variable filter, cutoff can move per sample
class SVF { constructor() { this.l = 0; this.b = 0; } run(x, fc, q = 0.7) { const f = 2 * Math.sin(Math.PI * Math.min(fc, SR / 6) / SR), d = 1 / q; const h = x - this.l - d * this.b; this.b += f * h; this.l += f * this.b; return this; } }
const env = (t, a, d, len, r) => (t < 0 ? 0 : t < a ? t / a : t < len ? Math.exp(-(t - a) / d) : Math.exp(-(len - a) / d) * Math.max(0, 1 - (t - len) / r));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

export class Score {
  constructor(seconds) {
    this.n = Math.ceil(seconds * SR); this.L = new Float32Array(this.n); this.R = new Float32Array(this.n);
    this.vL = new Float32Array(this.n); this.vR = new Float32Array(this.n); // reverb send
    this.duck = []; // [t0, t1, depth] dips for the mix (dialogue, impacts)
  }
  // add a mono-or-stereo generator: fn(i, tLocal) -> [l, r]; send = reverb amount
  _add(t0, dur, fn, gain = 1, send = 0.25) {
    const i0 = Math.max(0, Math.ceil(t0 * SR - 1e-6)), i1 = Math.min(this.n, Math.ceil((t0 + dur) * SR)); // local time never negative
    for (let i = i0; i < i1; i++) {
      const o = fn((i - t0 * SR) / SR); const l = o[0] * gain, r = o[1] * gain;
      this.L[i] += l; this.R[i] += r; this.vL[i] += l * send; this.vR[i] += r * send;
    }
  }
  // sustained ensemble pad (strings / synth): several detuned saws per note through a moving low-pass
  // o: { att, rel, cut: [c0, c1] or fn(t), q, det (cents), voices, gain, send, swell }
  pad(t0, dur, notes, o = {}) {
    const voices = o.voices || 4, det = o.det || 9, att = o.att || 1.5, rel = o.rel || 2.0, R = rng(o.seed || 7);
    const osc = []; for (const n of notes) for (let v = 0; v < voices; v++) for (let c = 0; c < 2; c++) {
      const lowK = Math.min(1, hz(n) / 220); // detuned voices beat slowly in the bass: tighter there
      const cents = ((v - (voices - 1) / 2) / Math.max(1, voices - 1) * det * 2 + (c ? 1.7 : -1.7) + R() * 2) * (0.3 + 0.7 * lowK);
      osc.push({ f: hz(n) * Math.pow(2, cents / 1200), ph: (R() + 1) / 2, c });
    }
    const fl = [new SVF(), new SVF()], f2 = [new SVF(), new SVF()], cut = o.cut || [500, 1400], norm = 1 / Math.sqrt(notes.length * voices);
    this._add(t0, dur + rel, t => {
      let l = 0, r = 0;
      for (const s of osc) { const dt = s.f / SR; s.ph += dt; if (s.ph >= 1) s.ph -= 1; const v = 2 * s.ph - 1 - blep(s.ph, dt); if (s.c) r += v; else l += v; }
      const a = (t < att ? smooth(t / att) : 1) * (t > dur ? Math.max(0, 1 - (t - dur) / rel) : 1) * (o.swell ? o.swell(t) : 1);
      const fc = typeof cut === 'function' ? cut(t) : cut[0] + (cut[1] - cut[0]) * smooth(t / dur);
      l = f2[0].run(fl[0].run(l * norm, fc, o.q || 0.8).l, fc * 1.2, 0.7).l; r = f2[1].run(fl[1].run(r * norm, fc, o.q || 0.8).l, fc * 1.2, 0.7).l;
      return [l * a, r * a];
    }, o.gain || 0.2, o.send !== undefined ? o.send : 0.45);
  }
  // low drone: sine + soft saw an octave up, slow beating
  drone(t0, dur, n, o = {}) {
    const f = hz(n), att = o.att || 3, rel = o.rel || 3; let p1 = 0, p2 = 0, p3 = 0; const fl = new SVF();
    this._add(t0, dur + rel, t => {
      p1 += f / SR; p2 += f * 2.003 / SR; p3 += f * 0.5 / SR;
      const saw = 2 * (p2 % 1) - 1, s = Math.sin(TAU * p1) + 0.35 * Math.sin(TAU * (p3 * 4.0)) + 0.25 * fl.run(saw, 180 + 120 * Math.sin(t * 0.4), 0.9).l;
      const a = smooth(t / att) * (t > dur ? Math.max(0, 1 - (t - dur) / rel) : 1) * (o.swell ? o.swell(t) : 1);
      return [s * a, s * a * 0.97];
    }, o.gain || 0.22, o.send !== undefined ? o.send : 0.2);
  }
  // struck bell / felt piano: inharmonic partials, exponential decay
  bell(t, n, o = {}) {
    const f = hz(n), dec = o.dec || 3.2, parts = [[1, 1], [2.0, 0.5], [3.01, 0.22], [4.17, 0.12], [5.43, 0.06]], ph = parts.map(() => 0);
    const pan = o.pan || 0;
    this._add(t, dec * 2.5, tl => {
      let s = 0; for (let k = 0; k < parts.length; k++) { ph[k] += f * parts[k][0] / SR; s += Math.sin(TAU * ph[k]) * parts[k][1] * Math.exp(-tl / (dec / (1 + k * 0.8))); }
      s *= Math.min(1, tl / 0.004); return [s * (1 - pan) , s * (1 + pan)];
    }, o.gain || 0.12, o.send !== undefined ? o.send : 0.6);
  }
  // staccato string ostinato: short saw notes through a filter that opens with `bright` (0..1 over the phrase)
  ostinato(t0, t1, bpm, pattern, o = {}) {
    const step = 60 / bpm / (o.div || 2); let k = 0;
    for (let t = t0; t < t1 - 1e-6; t += step, k++) {
      const n = pattern[k % pattern.length]; if (!n) continue;
      const u = (t - t0) / Math.max(1e-6, t1 - t0), br = o.bright ? o.bright(u) : u, acc = k % (o.accent || 4) === 0 ? 1.25 : 1;
      const f = hz(n), fl = [new SVF(), new SVF()], len = step * (o.gate || 0.7); let p = [0, 0.37];
      this._add(t, len + 0.25, tl => {
        const a = Math.min(1, tl / 0.006) * Math.exp(-tl / (o.dec || 0.16)) * (tl > len ? Math.max(0, 1 - (tl - len) / 0.25) : 1), out = [0, 0];
        for (let c = 0; c < 2; c++) { const ff = f * (c ? 1.004 : 0.996), dt = ff / SR; p[c] += dt; if (p[c] >= 1) p[c] -= 1; const v = 2 * p[c] - 1 - blep(p[c], dt); out[c] = fl[c].run(v, 300 + 3200 * br * br, 1.1).l * a * acc; }
        return out;
      }, (o.gain || 0.09) * (o.vol ? o.vol(u) : 1), o.send !== undefined ? o.send : 0.3);
    }
  }
  // "braam": a low brass-like chord whose filter opens fast and closes slowly, driven into saturation
  braam(t, notes = ['D1', 'D2', 'A2', 'D3', 'F3'], o = {}) {
    const dur = o.dur || 3.5, osc = []; const R = rng(o.seed || 3);
    for (const n of notes) for (let v = 0; v < 3; v++) for (let c = 0; c < 2; c++) osc.push({ f: hz(n) * Math.pow(2, ((v - 1) * 7 + (c ? 2 : -2) + R() * 3) / 1200), ph: (R() + 1) / 2, c });
    const fl = [new SVF(), new SVF()], norm = 1 / Math.sqrt(osc.length / 2);
    this._add(t, dur + 0.5, tl => {
      let l = 0, r = 0;
      for (const s of osc) { const dt = s.f / SR; s.ph += dt; if (s.ph >= 1) s.ph -= 1; const v = 2 * s.ph - 1 - blep(s.ph, dt); if (s.c) r += v; else l += v; }
      const fc = 120 + (o.open || 1800) * (tl < 0.12 ? tl / 0.12 : Math.exp(-(tl - 0.12) / (o.close || 0.9)));
      const a = Math.min(1, tl / 0.02) * Math.exp(-tl / (o.dec || 1.6)) * (tl > dur ? Math.max(0, 1 - (tl - dur) / 0.5) : 1);
      l = Math.tanh(fl[0].run(l * norm, fc, 1.4).l * 2.2) * a; r = Math.tanh(fl[1].run(r * norm, fc, 1.4).l * 2.2) * a;
      return [l, r];
    }, o.gain || 0.34, o.send !== undefined ? o.send : 0.35);
  }
  // sub boom with a pitch drop, plus a dark noise transient
  boom(t, o = {}) {
    const f0 = o.f0 || 95, f1 = o.f1 || 34, dec = o.dec || 2.2, R = rng(o.seed || 9), fl = new SVF(); let ph = 0;
    this._add(t, dec * 2.2, tl => {
      ph += (f1 + (f0 - f1) * Math.exp(-tl / 0.09)) / SR;
      const n = fl.run(R(), 900, 0.7).l * Math.exp(-tl / 0.05) * 0.9;
      const s = Math.tanh((Math.sin(TAU * ph) * Math.exp(-tl / dec) + n) * 1.6) * Math.min(1, tl / 0.002);
      return [s, s];
    }, o.gain || 0.5, o.send !== undefined ? o.send : 0.15);
  }
  // taiko: pitched membrane plus slap
  taiko(t, o = {}) {
    const f0 = o.f || 82, R = rng(o.seed || Math.floor(t * 1000)), fl = new SVF(); let ph = 0; const pan = o.pan || 0;
    this._add(t, 1.6, tl => {
      ph += f0 * (1 + 0.5 * Math.exp(-tl / 0.03)) / SR;
      const s = (Math.sin(TAU * ph) * Math.exp(-tl / (o.dec || 0.45)) + fl.run(R(), 1600, 0.9).b * Math.exp(-tl / 0.025) * 0.5) * Math.min(1, tl / 0.0015);
      return [s * (1 - pan), s * (1 + pan)];
    }, o.gain || 0.3, o.send !== undefined ? o.send : 0.3);
  }
  // cymbal / shimmer swell or crash: high-passed noise
  wash(t, dur, o = {}) {
    const R = rng(o.seed || 21), fl = [new SVF(), new SVF()], rev = !!o.reverse;
    this._add(t, dur, tl => {
      const u = tl / dur, a = rev ? Math.pow(u, 3) : Math.exp(-tl / (o.dec || 1.2)) * Math.min(1, tl / 0.003);
      const xl = R(), xr = R(), l = fl[0].run(xl, o.fc || 7000, 0.6), r = fl[1].run(xr, o.fc || 7000, 0.6);
      return [(xl - l.l - 0.3 * l.b) * a, (xr - r.l - 0.3 * r.b) * a];
    }, o.gain || 0.06, o.send !== undefined ? o.send : 0.5);
  }
  // riser: band-passed noise sweeping up plus a rising tone, ending exactly at t1
  riser(t0, t1, o = {}) {
    const R = rng(o.seed || 5), fl = [new SVF(), new SVF()], dur = t1 - t0; let ph = 0;
    this._add(t0, dur, tl => {
      const u = tl / dur, fc = (o.f0 || 250) * Math.pow((o.f1 || 7000) / (o.f0 || 250), u * u), a = Math.pow(u, o.curve || 2.2);
      ph += (60 + 340 * u * u) / SR; const tone = Math.sin(TAU * ph) * 0.25 * (o.tone !== undefined ? o.tone : 1);
      return [(fl[0].run(R(), fc, 3).b + tone) * a, (fl[1].run(R(), fc * 1.03, 3).b + tone) * a];
    }, o.gain || 0.08, o.send !== undefined ? o.send : 0.4);
  }
  // heartbeat-like low pulse on the beat
  pulse(t0, t1, bpm, o = {}) {
    for (let t = t0, k = 0; t < t1 - 1e-6; t += 60 / bpm, k++) {
      const u = (t - t0) / Math.max(1e-6, t1 - t0); let ph = 0; const f = o.f || 48;
      this._add(t, 0.7, tl => { ph += f * (1 + 0.8 * Math.exp(-tl / 0.02)) / SR; const s = Math.sin(TAU * ph) * Math.exp(-tl / 0.22) * Math.min(1, tl / 0.003); return [s, s]; },
        (o.gain || 0.3) * (o.vol ? o.vol(u) : 1), 0.05);
    }
  }
  // master: reverb send through a Freeverb network, soft saturation, peak normalise, fades
  render(o = {}) {
    const combs = [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116].map(x => Math.round(x * SR / 44100)), aps = [556, 441, 341, 225].map(x => Math.round(x * SR / 44100));
    const room = o.room || 0.88, damp = o.damp || 0.35, wet = o.wet || 0.38;
    const verb = (inp, spread) => {
      const out = new Float32Array(this.n), cb = combs.map(d => ({ b: new Float32Array(d + spread), i: 0, s: 0 })), ab = aps.map(d => ({ b: new Float32Array(d + spread), i: 0 }));
      for (let i = 0; i < this.n; i++) {
        const x = inp[i] * 0.06; let y = 0;
        for (const c of cb) { const v = c.b[c.i]; c.s = v * (1 - damp) + c.s * damp; c.b[c.i] = x + c.s * room; if (++c.i >= c.b.length) c.i = 0; y += v; }
        for (const a of ab) { const v = a.b[a.i]; const z = -y + v; a.b[a.i] = y + v * 0.5; if (++a.i >= a.b.length) a.i = 0; y = z; }
        out[i] = y;
      }
      return out;
    };
    for (let i = 0; i < this.n; i++) if (!Number.isFinite(this.L[i]) || !Number.isFinite(this.R[i])) throw new Error(`score: non-finite sample at ${(i / SR).toFixed(3)} s`);
    const wl = verb(this.vL, 0), wr = verb(this.vR, 23);
    let peak = 1e-9; for (let i = 0; i < this.n; i++) { this.L[i] = Math.tanh((this.L[i] + wl[i] * wet) * 1.1); this.R[i] = Math.tanh((this.R[i] + wr[i] * wet) * 1.1); peak = Math.max(peak, Math.abs(this.L[i]), Math.abs(this.R[i])); }
    const g = Math.pow(10, (o.peakDb || -1) / 20) / peak, fi = (o.fadeIn || 0) * SR, fo = (o.fadeOut || 0) * SR;
    for (let i = 0; i < this.n; i++) { let a = g; if (fi && i < fi) a *= i / fi; if (fo && i > this.n - fo) a *= (this.n - i) / fo; this.L[i] *= a; this.R[i] *= a; }
    return this;
  }
  write(file) {
    const n = this.n, buf = Buffer.alloc(44 + n * 8);
    buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 8, 4); buf.write('WAVE', 8); buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(3, 20); buf.writeUInt16LE(2, 22);
    buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 8, 28); buf.writeUInt16LE(8, 32); buf.writeUInt16LE(32, 34); buf.write('data', 36); buf.writeUInt32LE(n * 8, 40);
    for (let i = 0; i < n; i++) { buf.writeFloatLE(this.L[i], 44 + i * 8); buf.writeFloatLE(this.R[i], 48 + i * 8); }
    fs.writeFileSync(file, buf);
  }
}
