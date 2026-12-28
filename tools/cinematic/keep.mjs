// Which part of each shot the edits use: the union of [in, out] over every cut, for capture --keep.
// Clips whose in-point depends on the captured track ('pass-1.7') keep the whole shot.
//   node tools/cinematic/keep.mjs > D:/skyfall-trailer/keep.json
import { cuts } from './trailer/cuts.mjs';

const keep = {}, add = (id, a, b) => { const k = keep[id]; keep[id] = k ? [Math.min(k[0], a), Math.max(k[1], b)] : [a, b]; };
for (const cut of Object.values(cuts)) for (const c of cut.clips) if (c.shot) {
  if (typeof c.in === 'string') add(c.shot, 0, 1e9); else add(c.shot, c.in, c.in + c.dur);
}
let frames = 0; for (const [id, [a, b]] of Object.entries(keep)) frames += Math.min(b, 12) - a; // rough total (shots are <= 9 s)
process.stdout.write(JSON.stringify(keep, null, 1) + '\n');
console.error(Object.keys(keep).length, 'shots, about', Math.round(frames * 60), 'frames to write');
