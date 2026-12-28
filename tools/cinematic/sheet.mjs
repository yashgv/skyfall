// Contact sheet: tiles images (or every Nth frame of a frame folder) into one JPEG for review.
//   node tools/cinematic/sheet.mjs out.jpg cols tileWidth img1 img2 ...
//   node tools/cinematic/sheet.mjs out.jpg cols tileWidth --dir <frames dir> --every 30
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export function sheet(out, files, cols = 3, w = 640) {
  if (!files.length) throw new Error('no images');
  const list = out + '.txt';
  fs.writeFileSync(list, files.map(f => `file '${path.resolve(f).replace(/\\/g, '/')}'\nduration 1`).join('\n') + `\nfile '${path.resolve(files[files.length - 1]).replace(/\\/g, '/')}'\n`);
  const rows = Math.ceil(files.length / cols), h = Math.round(w * 9 / 16);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-vf', `scale=${w}:${h},tile=${cols}x${rows}:padding=4:color=black`, '-frames:v', '1', '-q:v', '3', out]);
  fs.unlinkSync(list);
  return out;
}

if (import.meta.url === 'file:///' + process.argv[1].replace(/\\/g, '/').replace(/^\//, '') || process.argv[1].endsWith('sheet.mjs')) {
  const [out, cols, w, ...rest] = process.argv.slice(2);
  let files = rest;
  const di = rest.indexOf('--dir');
  if (di >= 0) {
    const dir = rest[di + 1], every = +(rest[rest.indexOf('--every') + 1] || 30);
    files = fs.readdirSync(dir).filter(f => /\.(jpe?g|png)$/i.test(f)).sort().filter((f, i) => i % every === 0).map(f => path.join(dir, f));
  }
  console.log(sheet(out, files, +cols || 3, +w || 640));
}
