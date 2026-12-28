// Render each captured shot's sound with the game's own AudioEngine, offline and sample-accurate to its frames.
//   node tools/cinematic/audio.mjs <tagdir> [id,id,...]
// For every <tagdir>/<shot>/meta.json the logged engine calls (one 'update' per frame plus clicks, chimes, gear and
// so on) are replayed into an OfflineAudioContext; the result is <shot>/sfx.wav (48 kHz stereo, the shot's length).
// Spoken callouts are not synthesised in the page (speechSynthesis cannot be recorded); they are listed in
// <shot>/speech.json with their times so the mix can place recorded lines.
import fs from 'node:fs';
import path from 'node:path';
import { session, OUT } from './session.mjs';

const dir = process.argv[2], only = process.argv[3] ? process.argv[3].split(',') : null;
if (!dir) { console.error('usage: node tools/cinematic/audio.mjs <tagdir> [ids]'); process.exit(1); }
const ids = fs.readdirSync(dir).filter(d => fs.existsSync(path.join(dir, d, 'meta.json')) && (!only || only.includes(d)));
const page = await session({ width: 320, height: 180, port: 9353, profile: OUT + '/edge-audio', log: false });
try {
  for (const id of ids) {
    const m = JSON.parse(fs.readFileSync(path.join(dir, id, 'meta.json'), 'utf8')), t0 = Date.now();
    const b64 = await page.eval(`SkyfallCine.renderAudio(__skyfall, ${JSON.stringify(m.audio)}, { fps: ${m.fps}, frames: ${m.frames}, tail: 0 })`);
    fs.writeFileSync(path.join(dir, id, 'sfx.wav'), Buffer.from(b64, 'base64'));
    const speech = m.audio.filter(e => e[1] === 'speak' || e[1] === 'pa').map(e => ({ t: Math.max(0, (e[0] - 1) / m.fps), kind: e[1], text: e[2][0], args: e[2].slice(1) }));
    fs.writeFileSync(path.join(dir, id, 'speech.json'), JSON.stringify(speech, null, 1));
    console.log(id, ((Date.now() - t0) / 1000).toFixed(1) + 's', speech.length ? speech.map(s => s.t.toFixed(2) + ' ' + s.text).join(' | ') : '');
  }
} finally { await page.close(); }
