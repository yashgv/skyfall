// Assemble a deliverable from captured shots: picture (frame-accurate edit, grade, letterbox, titles; vertical
// versions reframed per frame on the tracked aircraft) and sound (each shot's own game audio, the game's callouts,
// the score), loudness-normalised and muxed.
//   node tools/cinematic/assemble.mjs --cut master --src D:/skyfall-trailer/final --out D:/skyfall-trailer/deliver
//   options: --fast (quick encode for review)  --audio-only  --video-only
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { cuts, timeline } from './trailer/cuts.mjs';
import { tts } from './tts.mjs';

const A = {}; for (let i = 2; i < process.argv.length; i++) { const k = process.argv[i]; if (k.startsWith('--')) { const v = process.argv[i + 1]; if (v === undefined || v.startsWith('--')) A[k.slice(2)] = true; else { A[k.slice(2)] = v; i++; } } }
const name = A.cut || 'master', cut = cuts[name]; if (!cut) throw new Error('no cut ' + name);
const src = A.src || 'D:/skyfall-trailer/final', outDir = A.out || 'D:/skyfall-trailer/deliver', FPS = 60, SR = 48000;
const work = path.join(outDir, '_work', name); fs.mkdirSync(work, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const fpath = p => p.replace(/\\/g, '/').replace(/:/g, '\\:'); // a path inside a filter graph

// ------------------------------------------------------------------ inputs
const metas = {};
for (const c of cut.clips) if (c.shot && !metas[c.shot]) {
  const mf = path.join(src, c.shot, 'meta.json'); if (!fs.existsSync(mf)) throw new Error('missing shot ' + c.shot + ' in ' + src);
  metas[c.shot] = JSON.parse(fs.readFileSync(mf, 'utf8'));
}
const T = timeline(cut, metas), any = Object.values(metas)[0];
const SW = any.w, SH = any.h, k = SH / 2160;                              // source size; previews are smaller
const kv = cut.vertical ? Math.min(1, SH / 1920) : k; // vertical: 1080x1920 from 4K sources, proportionally smaller from previews
const W = Math.round(cut.w * kv / 2) * 2, H = Math.round(cut.h * kv / 2) * 2;
const NF = Math.round(T.len * FPS);
log(name, `${T.items.length} items, ${T.len.toFixed(2)} s, ${NF} frames, source ${SW}x${SH} -> ${W}x${H}`);
for (const it of T.items) if (it.shot) { const m = metas[it.shot]; if (it.in + it.dur > m.dur + 1e-6) throw new Error(`${it.shot}: clip ends at ${(it.in + it.dur).toFixed(2)} s, shot is ${m.dur} s`); if (m.errors && m.errors.length) log('WARNING', it.shot, 'was captured with page errors'); }

// frame file for shot time st
function frameFile(m, id, st) {
  const i = Math.round(st * FPS), first = m.first || 0, j = Math.round((i - first) / (m.every || 1));
  return path.join(src, id, 'f' + String(Math.max(0, Math.min(m.saved - 1, j))).padStart(5, '0') + '.jpg');
}

// ------------------------------------------------------------------ picture
function texts() {
  const files = {}, put = (key, s) => { const f = path.join(work, key + '.txt'); fs.writeFileSync(f, s); files[key] = fpath(f); };
  put('title', 'S K Y F A L L'); put('sub', 'F L I G H T    S I M U L A T O R');
  put('e1', 'SKYFALL FLIGHT SIMULATOR');
  put('e2', 'Captured in-engine: real-time 6-DOF flight model, real-world terrain and satellite imagery.');
  put('e3', 'Cameras and pilot inputs scripted for this trailer. Original score synthesised for this trailer.');
  put('e4', 'Imagery © Esri, Maxar, Earthstar Geographics  ·  Elevation: Mapzen Terrain Tiles (AWS Open Data)');
  put('e5', 'Buildings © OpenStreetMap contributors, OpenFreeMap  ·  Night lights: NASA Black Marble  ·  Airports: OurAirports');
  // 9:16 end card: the same statements broken into short centred lines
  ['Captured in-engine: real-time 6-DOF flight model,', 'real-world terrain and satellite imagery.', 'Cameras and pilot inputs scripted for this trailer.', 'Original score synthesised for this trailer.',
   'Imagery © Esri, Maxar, Earthstar Geographics', 'Elevation: Mapzen Terrain Tiles (AWS Open Data)', 'Buildings © OpenStreetMap contributors, OpenFreeMap', 'Night lights: NASA Black Marble  ·  Airports: OurAirports'
  ].forEach((t, i) => put('v' + i, t));
  for (const it of T.items) if (it.caption) put('cap_' + it.shot, it.caption);
  return files;
}
function videoGraph() {
  const tx = texts(), F = { bold: fpath('C:/Windows/Fonts/bahnschrift.ttf'), light: fpath('C:/Windows/Fonts/segoeuil.ttf') };
  const fade = (a, b, fi = 0.5, fo = 0.5) => `'if(lt(t,${a}),0,if(lt(t,${a + fi}),(t-${a})/${fi},if(lt(t,${b - fo}),1,if(lt(t,${b}),(${b}-t)/${fo},0))))'`;
  const U = cut.vertical ? W : H; // text scale reference
  const g = [];
  // grade: a gentle film curve (lifted blacks, soft shoulder), a touch less saturation, faint warm/cool split
  const grade = `format=gbrp,curves=master='0/0.018 0.18/0.165 0.5/0.5 0.82/0.835 1/0.985',colorbalance=rs=-0.01:bs=0.012:rh=0.012:bh=-0.012,eq=saturation=0.96`;
  const conv = (w, h) => `scale=${w}:${h}:flags=lanczos:in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p`;
  let v;
  if (!cut.vertical) {
    g.push(`[0:v]${grade},${conv(W, H)}[g]`); v = '[g]';
    if (cut.letterbox) {
      const bar = Math.round((H - W / cut.letterbox) / 2), full = T.items.filter(i => i.full || i.card).map(i => `between(t,${i.at.toFixed(4)},${(i.at + i.dur - 0.0001).toFixed(4)})`).join('+') || '0';
      g.push(`${v}drawbox=x=0:y=0:w=iw:h=${bar}:color=black:t=fill:enable='not(${full})',drawbox=x=0:y=ih-${bar}:w=iw:h=${bar}:color=black:t=fill:enable='not(${full})'[lb]`); v = '[lb]';
    }
  } else {
    // vertical: a crop window steered per frame (sendcmd), plus full-frame-over-blur for the gameplay take
    const cw = Math.round(SH * 9 / 16 / 2) * 2;
    g.push(`[0:v]${grade},split=3[c][f][b]`);
    g.push(`[c]sendcmd=f='${fpath(path.join(work, 'crop.cmd'))}',crop@vc=w=${cw}:h=${SH}:x=${(SW - cw) / 2}:y=0,${conv(W, H)}[cr]`);
    g.push(`[b]crop=w=${cw}:h=${SH},scale=${W / 4}:${H / 4},boxblur=8:2,scale=${W}:${H},eq=brightness=-0.08:saturation=0.8,${conv(W, H)}[bg]`);
    g.push(`[f]${conv(W, Math.round(W * SH / SW / 2) * 2)}[fit]`);
    g.push(`[bg][fit]overlay=x=0:y=(H-h)/2[full]`);
    const full = T.items.filter(i => i.full).map(i => `between(t,${i.at.toFixed(4)},${(i.at + i.dur - 0.0001).toFixed(4)})`).join('+') || '0';
    g.push(`[cr][full]overlay=0:0:enable='${full}'[vv]`); v = '[vv]';
  }
  // opening fade from black, captions, title card, end card
  const first = T.items.find(i => i.shot); const dt = [];
  dt.push(`fade=t=in:st=${first.at.toFixed(3)}:d=0.9`);
  for (const it of T.items) if (it.caption) {
    const a = it.at + 0.5, b = it.at + it.dur - 0.4, fs_ = Math.round(U * 0.021);
    dt.push(`drawtext=fontfile='${F.light}':textfile='${tx['cap_' + it.shot]}':fontsize=${fs_}:fontcolor=white:x=${Math.round(W * 0.035)}:y=${cut.vertical ? `(h+${Math.round(W * SH / SW)})/2+${fs_}` : Math.round(H * 0.06)}:box=1:boxcolor=black@0.45:boxborderw=${Math.round(fs_ * 0.5)}:alpha=${fade(a, b, 0.3, 0.3)}`);
  }
  for (const it of T.items) if (it.card === 'title') {
    const a = it.at, b = it.at + it.dur, ts = Math.round(U * (cut.vertical ? 0.11 : 0.085)), ss = Math.round(U * (cut.vertical ? 0.028 : 0.02));
    dt.push(`drawtext=fontfile='${F.bold}':textfile='${tx.title}':fontsize=${ts}:fontcolor=white:x=(w-tw)/2:y=(h-th)/2-${Math.round(ts * 0.25)}:alpha=${fade(a + 0.08, b - 0.1, 0.35, 0.9)}`);
    dt.push(`drawtext=fontfile='${F.light}':textfile='${tx.sub}':fontsize=${ss}:fontcolor=white@0.85:x=(w-tw)/2:y=(h/2)+${Math.round(ts * 0.55)}:alpha=${fade(a + 0.9, b - 0.1, 0.8, 0.9)}`);
  }
  for (const it of T.items) if (it.card === 'end') {
    const a = it.at, b = it.at + it.dur + 0.5, s1 = Math.round(U * (cut.vertical ? 0.034 : 0.026)), s2 = Math.round(U * (cut.vertical ? 0.022 : 0.0168)), s3 = Math.round(U * (cut.vertical ? 0.0175 : 0.0135));
    const y0 = cut.vertical ? 0.40 : 0.36, line = (key, size, y, col = 'white') => dt.push(`drawtext=fontfile='${key === 'e1' ? F.bold : F.light}':textfile='${tx[key]}':fontsize=${size}:fontcolor=${col}:x=(w-tw)/2:y=${Math.round(y * H)}:alpha=${fade(a + 0.1, b, 0.5, 0.6)}`);
    if (!cut.vertical) { line('e1', s1, y0); line('e2', s2, y0 + 0.09); line('e3', s2, y0 + 0.125); line('e4', s3, y0 + 0.22, 'white@0.7'); line('e5', s3, y0 + 0.248, 'white@0.7'); }
    else {
      const sa = Math.round(W * 0.036), sb = Math.round(W * 0.03), gap = k => k * 1.55 / H;
      line('e1', Math.round(W * 0.05), 0.36);
      let y = 0.36 + 0.055; for (let i = 0; i < 4; i++) { line('v' + i, sa, y); y += gap(sa) + (i === 1 ? 0.012 : 0); }
      y += 0.04; for (let i = 4; i < 8; i++) { line('v' + i, sb, y, 'white@0.7'); y += gap(sb); }
    }
  }
  g.push(`${v}${dt.join(',')}[out]`);
  return g.join(';\n');
}
function cropCommands() {
  const cw = Math.round(SH * 9 / 16 / 2) * 2, lines = [];
  for (const it of T.items) {
    const n = Math.round(it.dur * FPS), n0 = Math.round(it.at * FPS); let pos = null;
    const target = j => {
      if (!it.shot) return SW / 2;
      if (it.vx !== undefined) return it.vx * SW;
      const m = metas[it.shot], i = Math.min(m.track.length - 1, Math.round((it.in + j / FPS) * FPS) + 6); // 0.1 s lead, like an operator
      const tr = m.track[Math.max(0, i)]; if (!tr || !tr[2] || tr[3] < 25 || Math.abs(tr[0]) > 1.3) return pos === null ? SW / 2 : pos;
      return (tr[0] + 1) / 2 * SW;
    };
    let s = 0, c = 0; for (let j = 0; j < Math.min(n, 24); j++) { s += target(j); c++; } pos = s / c;
    for (let j = 0; j < n; j++) {
      pos += (target(j) - pos) * (1 - Math.exp(-3.2 / FPS));
      const x = Math.round(Math.max(0, Math.min(SW - cw, pos - cw / 2)) / 2) * 2;
      lines.push(`${((n0 + j) / FPS).toFixed(4)} crop@vc x ${x};`);
    }
  }
  fs.writeFileSync(path.join(work, 'crop.cmd'), lines.join('\n'));
}
function picture(outFile) {
  const list = ['ffconcat version 1.0'], black = path.join(work, 'black.jpg');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=black:s=${SW}x${SH}`, '-frames:v', '1', '-q:v', '2', black]);
  let n = 0;
  for (const it of T.items) {
    const fr = Math.round((it.at + it.dur) * FPS) - Math.round(it.at * FPS);
    for (let j = 0; j < fr; j++, n++) { list.push(`file '${(it.shot ? frameFile(metas[it.shot], it.shot, it.in + j / FPS) : black).replace(/\\/g, '/')}'`, `duration ${1 / FPS}`); }
  }
  list.push(`file '${black.replace(/\\/g, '/')}'`); // the last entry's duration is ignored by the demuxer
  fs.writeFileSync(path.join(work, 'frames.ffconcat'), list.join('\n'));
  if (cut.vertical) cropCommands();
  fs.writeFileSync(path.join(work, 'graph.txt'), videoGraph());
  const enc = A.fast ? ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22'] : ['-c:v', 'libx264', '-preset', 'slow', '-crf', cut.vertical ? '17' : '15', '-profile:v', 'high', '-level:v', cut.vertical ? '4.2' : '5.2', '-x264-params', 'keyint=120:min-keyint=60:aq-mode=3'];
  log('picture:', n, 'frames');
  const r = spawnSync('ffmpeg', ['-v', 'error', '-stats', '-y', '-safe', '0', '-f', 'concat', '-i', path.join(work, 'frames.ffconcat'), '-/filter_complex', path.join(work, 'graph.txt'), '-map', '[out]',
    '-r', String(FPS), '-frames:v', String(NF), ...enc, '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-an', outFile], { stdio: ['ignore', 'inherit', 'inherit'] });
  if (r.status !== 0) throw new Error('picture encode failed');
  // ffmpeg can end a concat input early without an error (a frame it could not read under memory pressure): check
  const got = +execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-count_packets', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', outFile], { encoding: 'utf8' }).trim();
  if (got !== NF) throw new Error(`picture has ${got} of ${NF} frames`);
}

// ------------------------------------------------------------------ sound
function readWav(file) {
  const b = fs.readFileSync(file); let o = 12, fmt = null, data = null;
  while (o + 8 <= b.length) { const id = b.toString('ascii', o, o + 4), sz = b.readUInt32LE(o + 4); if (id === 'fmt ') fmt = { f: b.readUInt16LE(o + 8), ch: b.readUInt16LE(o + 10), sr: b.readUInt32LE(o + 12), bits: b.readUInt16LE(o + 22) }; if (id === 'data') { data = [o + 8, Math.min(sz, b.length - o - 8)]; break; } o += 8 + sz + (sz & 1); }
  if (!fmt || !data) throw new Error('bad wav ' + file); if (fmt.sr !== SR) throw new Error(file + ': ' + fmt.sr + ' Hz');
  const bps = fmt.bits / 8, n = Math.floor(data[1] / (bps * fmt.ch)), L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) {
    const p = data[0] + (i * fmt.ch + Math.min(c, fmt.ch - 1)) * bps, v = fmt.f === 3 ? b.readFloatLE(p) : b.readInt16LE(p) / 32768; (c ? R : L)[i] = v;
  }
  return { L, R, n };
}
function writeWav(file, L, R) {
  const n = L.length, buf = Buffer.alloc(44 + n * 8);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 8, 4); buf.write('WAVE', 8); buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(3, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 8, 28); buf.writeUInt16LE(8, 32); buf.writeUInt16LE(32, 34); buf.write('data', 36); buf.writeUInt32LE(n * 8, 40);
  for (let i = 0; i < n; i++) { buf.writeFloatLE(L[i], 44 + i * 8); buf.writeFloatLE(R[i], 48 + i * 8); }
  fs.writeFileSync(file, buf);
}
const dB = x => Math.pow(10, x / 20);
function sound(outFile) {
  const mix = Object.assign({ sfx: 3, speech: -2, music: -9, duck: -6 }, cut.mix || {});
  const n = Math.ceil((T.len + 0.6) * SR), L = new Float32Array(n), R = new Float32Array(n), duck = new Float32Array(n);
  // the game's own sound for each clip (rendered by audio.mjs from the logged engine calls)
  const lines = [];
  for (const it of T.items) if (it.shot) {
    const wf = path.join(src, it.shot, 'sfx.wav'); if (!fs.existsSync(wf)) throw new Error('no sfx.wav for ' + it.shot + ' (run audio.mjs)');
    const w = readWav(wf), i0 = Math.round(it.in * SR), len = Math.round(it.dur * SR), o = Math.round(it.at * SR), f = Math.round(0.012 * SR), g = dB(mix.sfx + (it.sfx || 0));
    for (let j = 0; j < len && i0 + j < w.n && o + j < n; j++) { const a = g * Math.min(1, j / f, (len - j) / f); L[o + j] += w.L[i0 + j] * a; R[o + j] += w.R[i0 + j] * a; }
    if (it.speech !== false) {
      const sj = path.join(src, it.shot, 'speech.json'); const sp = fs.existsSync(sj) ? JSON.parse(fs.readFileSync(sj, 'utf8')) : [];
      for (const e of sp) if (e.kind === 'speak' && e.t >= it.in && e.t < it.in + it.dur - 0.25 && !(cut.mute || []).includes(e.text)) lines.push({ t: it.at + e.t - it.in, text: e.text, urgent: !!e.args[0], end: it.at + it.dur });
    }
  }
  // callouts: an urgent line cuts off the one before it, as speechSynthesis.cancel() does in the game
  lines.sort((a, b) => a.t - b.t);
  lines.forEach((l, i) => {
    const w = readWav(tts(l.text, { urgent: l.urgent })), o = Math.round(l.t * SR), nxt = lines[i + 1];
    let len = w.n; if (nxt && nxt.urgent) len = Math.min(len, Math.round((nxt.t - l.t) * SR)); len = Math.min(len, Math.round((l.end - l.t) * SR));
    const f = Math.round(0.015 * SR), g = dB(mix.speech);
    for (let j = 0; j < len && o + j < n; j++) { const a = g * Math.min(1, (len - j) / f); L[o + j] += w.L[j] * a; R[o + j] += w.R[j] * a; duck[o + j] = 1; }
  });
  log('sound:', lines.length, 'callouts', lines.map(l => l.text).join(' | '));
  // score, ducked under the callouts
  const S = cut.music(T), gm = dB(mix.music); let d = 0; const at = 1 - Math.exp(-1 / (0.06 * SR)), rl = 1 - Math.exp(-1 / (0.45 * SR)), dd = 1 - dB(mix.duck);
  for (let i = 0; i < n && i < S.n; i++) { d += ((duck[i] ? 1 : 0) - d) * (duck[i] ? at : rl); const a = gm * (1 - dd * d); L[i] += S.L[i] * a; R[i] += S.R[i] * a; }
  writeWav(path.join(work, 'mix.wav'), L, R);
  // two-pass loudness normalisation to -14 LUFS integrated, -1 dBTP
  const r1 = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', path.join(work, 'mix.wav'), '-af', 'loudnorm=I=-14:TP=-1.2:LRA=14:print_format=json', '-f', 'null', '-'], { encoding: 'utf8' });
  const js = JSON.parse(r1.stderr.slice(r1.stderr.lastIndexOf('{'), r1.stderr.lastIndexOf('}') + 1));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(work, 'mix.wav'), '-af',
    `loudnorm=I=-14:TP=-1.2:LRA=14:measured_I=${js.input_i}:measured_TP=${js.input_tp}:measured_LRA=${js.input_lra}:measured_thresh=${js.input_thresh}:offset=${js.target_offset}:linear=true,aresample=48000,asetpts=N/SR/TB`,
    '-t', T.len.toFixed(3), '-c:a', 'pcm_s24le', outFile]);
  log('loudness in', js.input_i, 'LUFS, TP', js.input_tp, '->', '-14 LUFS');
}

// ------------------------------------------------------------------ run
fs.mkdirSync(outDir, { recursive: true });
const vid = path.join(work, 'picture.mp4'), aud = path.join(work, 'sound.wav'), fin = path.join(outDir, `skyfall_${name}.mp4`);
if (!A['audio-only']) picture(vid);
if (!A['video-only']) sound(aud);
if (!A['audio-only'] && !A['video-only']) {
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', vid, '-i', aud, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-bsf:v', 'h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1', '-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-shortest', '-movflags', '+faststart', fin]);
  log('wrote', fin, (fs.statSync(fin).size / 1e6).toFixed(1), 'MB');
}
