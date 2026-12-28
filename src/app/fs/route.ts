import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import zlib from 'zlib';
import { promisify } from 'util';
import { createRequire } from 'module';

// The flight simulator is one self-contained page (~0.77 MB of source). It is sent pre-compressed (Brotli, else gzip)
// and, once this server instance has had a moment, with the comments and indentation stripped from its script:
// ~180 KB over the wire instead of ~245 KB gzipped. Browsers keep it and revalidate with an ETag, so a repeat visit
// costs a 304 and a new deploy is picked up at once.
//
// Only whitespace and comments are removed, never names: three.js keys compiled shader programs on the source text of
// onBeforeCompile hooks, and renaming variables could make two different hooks read the same.
type Packed = { raw: Buffer; br: Buffer; gz: Buffer; etag: string };
let cache: { mtime: number; packed: Packed; min: boolean } | null = null;
let upgradingFor = -1;
const brotli = promisify(zlib.brotliCompress), gzip = promisify(zlib.gzip);

function etagOf(b: Buffer) { return '"' + crypto.createHash('sha1').update(b).digest('base64url').slice(0, 20) + '"'; }
function packSync(raw: Buffer): Packed {
  return { raw, br: zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9 } }), gz: zlib.gzipSync(raw, { level: 9 }), etag: etagOf(raw) };
}
async function packBest(raw: Buffer): Promise<Packed> {
  const [br, gz] = await Promise.all([brotli(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: raw.length } }), gzip(raw, { level: 9 })]);
  return { raw, br, gz, etag: etagOf(raw) };
}

// strip the main inline script with the terser that ships inside Next (loaded at run time, outside the bundle); if it
// is not there (a traced deployment without it) the page is simply served as written
async function minifyHtml(html: string): Promise<string | null> {
  try {
    const file = path.join(process.cwd(), 'node_modules', 'next', 'dist', 'compiled', 'terser', 'bundle.min.js');
    if (!fs.existsSync(file)) return null;
    const mod = createRequire(path.join(process.cwd(), 'package.json'))(file);
    const minify = (mod.minify || (mod.default && mod.default.minify)) as (code: string, opts: object) => Promise<{ code?: string }>;
    if (typeof minify !== 'function') return null;
    let out = html;
    for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
      if (m[1].length < 20000) continue;
      const r = await minify(m[1], { compress: false, mangle: false, format: { comments: false } });
      if (!r.code || r.code.length < m[1].length * 0.5) return null; // something went wrong: keep the original
      out = out.replace(m[1], () => r.code as string);
    }
    return out;
  } catch {
    return null;
  }
}

function load() {
  const filePath = path.join(process.cwd(), 'flight.html');
  const mtime = fs.statSync(filePath).mtimeMs;
  if (!cache || cache.mtime !== mtime) {
    const html = fs.readFileSync(filePath, 'utf-8');
    cache = { mtime, packed: packSync(Buffer.from(html, 'utf-8')), min: false };
    if (upgradingFor !== mtime) {
      upgradingFor = mtime;
      // after this response: minify and recompress at full Brotli quality (the compression runs off the event loop)
      setTimeout(async () => {
        try {
          const min = await minifyHtml(html);
          const packed = await packBest(Buffer.from(min || html, 'utf-8'));
          if (cache && cache.mtime === mtime) cache = { mtime, packed, min: !!min };
        } catch { /* keep serving the quick copy */ }
      }, 50);
    }
  }
  return cache.packed;
}

export async function GET(req: Request) {
  try {
    const p = load();
    const headers: Record<string, string> = { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=0, must-revalidate', ETag: p.etag, Vary: 'Accept-Encoding' };
    if (req.headers.get('if-none-match') === p.etag) return new NextResponse(null, { status: 304, headers });
    const ae = req.headers.get('accept-encoding') || '';
    let body: Buffer = p.raw;
    if (/\bbr\b/.test(ae)) { body = p.br; headers['Content-Encoding'] = 'br'; }
    else if (/\bgzip\b/.test(ae)) { body = p.gz; headers['Content-Encoding'] = 'gzip'; }
    headers['Content-Length'] = String(body.length);
    return new NextResponse(new Uint8Array(body), { headers });
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : 'File read error';
    return new NextResponse(`Error loading flight.html: ${errorMessage}`, {
      status: 500,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}
