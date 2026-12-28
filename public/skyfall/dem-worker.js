// Skyfall elevation worker: fetches a Terrarium tile, decodes it to metres, removes read-back spikes and bakes its
// relief normal map, all off the main thread (on a slow laptop that is ~5 ms of main-thread work per tile otherwise).
// The page falls back to doing the same on the main thread if this file or OffscreenCanvas is unavailable.
'use strict';
let ctx = null;
const N8 = new Float32Array(8), O8 = [-257, -256, -255, -1, 1, 255, 256, 257];
// Terrarium packs height as R·256 + G + B/256 metres, so a red channel that is off by one is a 256 m spike or pit
// (canvas anti-fingerprinting perturbs read-back pixels exactly like that). Same filter as the page's despikeDEM.
function despike(h) {
  const W = 256;
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const c = j * W + i, v = h[c];
    if (j > 0 && i > 0 && j < W - 1 && i < W - 1) {
      let near = 0;
      for (let q = 0; q < 8 && near < 4; q++) { const u = h[c + O8[q]] - v; if (u < 90 && u > -90) near++; }
      if (near >= 4) continue;
    }
    let n = 0;
    for (let b = -1; b <= 1; b++) { const y = j + b; if (y < 0 || y >= W) continue; for (let a = -1; a <= 1; a++) { const x = i + a; if ((a || b) && x >= 0 && x < W) N8[n++] = h[y * W + x]; } }
    const s = N8.subarray(0, n).sort(), med = n & 1 ? s[n >> 1] : (s[(n >> 1) - 1] + s[n >> 1]) / 2, d = v - med;
    if (d < 90 && d > -90) continue;
    const k = Math.round(d / 256);
    h[c] = k && Math.abs(d - k * 256) < 45 ? v - k * 256 : (d > 220 || d < -220 ? med : v);
  }
}
// Sobel normal map with the tile's own edge pixels repeated; the page redoes the one-pixel border from the neighbours
function normals(h, s) {
  const W = 256, px = new Uint8Array(W * W * 4), ny = 8 * s, ny2 = ny * ny;
  const H = (i, j) => h[(j < 0 ? 0 : j > W - 1 ? W - 1 : j) * W + (i < 0 ? 0 : i > W - 1 ? W - 1 : i)];
  for (let j = 0, q = 0; j < W; j++) for (let i = 0; i < W; i++, q += 4) {
    let a, b, c, d, f, g, k, m;
    if (i > 0 && j > 0 && i < W - 1 && j < W - 1) { const r = j * W + i; a = h[r - W - 1]; b = h[r - W]; c = h[r - W + 1]; d = h[r - 1]; f = h[r + 1]; g = h[r + W - 1]; k = h[r + W]; m = h[r + W + 1]; }
    else { a = H(i - 1, j - 1); b = H(i, j - 1); c = H(i + 1, j - 1); d = H(i - 1, j); f = H(i + 1, j); g = H(i - 1, j + 1); k = H(i, j + 1); m = H(i + 1, j + 1); }
    const nx = (a + 2 * d + g) - (c + 2 * f + m), nz = (a + 2 * b + c) - (g + 2 * k + m), il = 127.5 / Math.sqrt(nx * nx + ny2 + nz * nz);
    px[q] = 127.5 + nx * il; px[q + 1] = 127.5 + ny * il; px[q + 2] = 127.5 + nz * il; px[q + 3] = 255;
  }
  return px;
}
self.onmessage = async e => {
  const { id, url, s } = e.data;
  try {
    const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
    if (!res.ok) { self.postMessage({ id, status: res.status }); return; }
    const blob = await res.blob();
    const bmp = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    // no 2D canvas in workers here (older Safari): tell the page to decode on its own thread from now on
    if (!ctx) { try { ctx = new OffscreenCanvas(256, 256).getContext('2d', { willReadFrequently: true }); } catch (x) { ctx = null; } if (!ctx) { bmp.close && bmp.close(); self.postMessage({ id, fatal: true }); return; } }
    ctx.clearRect(0, 0, 256, 256); ctx.drawImage(bmp, 0, 0, 256, 256); bmp.close && bmp.close();
    const p = ctx.getImageData(0, 0, 256, 256).data, h = new Float32Array(65536);
    for (let i = 0; i < 65536; i++) h[i] = p[i * 4] * 256 + p[i * 4 + 1] + p[i * 4 + 2] / 256 - 32768;
    despike(h);
    let min = 1e9, max = -1e9;
    for (let i = 0; i < 65536; i++) { const v = h[i]; if (v < min) min = v; if (v > max) max = v; }
    const nrm = s > 0 ? normals(h, s) : null;
    self.postMessage({ id, h, min, max, nrm, size: blob.size }, nrm ? [h.buffer, nrm.buffer] : [h.buffer]);
  } catch (err) { self.postMessage({ id, error: String((err && err.message) || err) }); }
};
