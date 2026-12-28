// Review sheets for captured shots: one row per shot (start, 1/3, 2/3, end), labelled with the shot id.
//   node tools/cinematic/review.mjs <tag dir> <out.jpg> [shot ids...]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const [dir, out, ...rest] = process.argv.slice(2), ids = rest.flatMap(a => a.split(',')).filter(Boolean);
const shots = (ids.length ? ids : fs.readdirSync(dir).filter(d => fs.existsSync(path.join(dir, d, 'meta.json'))).sort());
const rows = [];
for (const id of shots) {
  const files = fs.readdirSync(path.join(dir, id)).filter(f => f.endsWith('.jpg')).sort();
  if (!files.length) continue;
  const pick = [0, 1 / 3, 2 / 3, 1].map(k => path.join(dir, id, files[Math.min(files.length - 1, Math.round(k * (files.length - 1)))]));
  const row = path.join(dir, `_row_${id}.jpg`);
  const inputs = pick.flatMap(f => ['-i', f]);
  const label = id.replace(/:/g, '\\:');
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex',
    pick.map((_, i) => `[${i}:v]scale=480:270[v${i}]`).join(';') + ';' + pick.map((_, i) => `[v${i}]`).join('') + `hstack=inputs=${pick.length},drawtext=text='${label}':x=8:y=8:fontsize=22:fontcolor=yellow:box=1:boxcolor=black@0.6:fontfile='C\\:/Windows/Fonts/consola.ttf'`,
    '-frames:v', '1', row]);
  rows.push(row);
}
execFileSync('ffmpeg', ['-v', 'error', '-y', ...rows.flatMap(r => ['-i', r]), '-filter_complex', rows.map((_, i) => `[${i}:v]`).join('') + `vstack=inputs=${rows.length}`, '-frames:v', '1', '-q:v', '3', out]);
for (const r of rows) fs.unlinkSync(r);
console.log(out);
