import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { SITE_URL } from '@/site';

// The flight simulator is one self-contained page (flight.html, ~1 MB of source). It is prerendered at build time, with
// the comments and indentation stripped from its script, so on Vercel it is a static file at the edge: no function runs,
// the CDN compresses it, and browsers revalidate it with an ETag. In development it is read from disk on every request.
//
// Only whitespace and comments are removed, never names: three.js keys compiled shader programs on the source text of
// onBeforeCompile hooks, and renaming variables could make two different hooks read the same.
export const dynamic = 'force-static';

// terser ships inside Next; it is loaded at run time, outside the bundle. If it is missing or fails, the page is served
// as written.
async function minifyScripts(html: string): Promise<string> {
  try {
    const file = path.join(process.cwd(), 'node_modules', 'next', 'dist', 'compiled', 'terser', 'bundle.min.js');
    const mod = createRequire(path.join(process.cwd(), 'package.json'))(file);
    const minify = (mod.minify || mod.default?.minify) as (code: string, opts: object) => Promise<{ code?: string }>;
    let out = html;
    for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
      if (m[1].length < 20000) continue;
      const r = await minify(m[1], { compress: false, mangle: false, format: { comments: false } });
      if (!r.code || r.code.length < m[1].length * 0.5) return html; // something went wrong: keep the original
      out = out.replace(m[1], () => r.code as string);
    }
    return out;
  } catch (e) {
    console.warn('flight.html is served without minification:', e);
    return html;
  }
}

export async function GET() {
  const html = fs.readFileSync(path.join(process.cwd(), 'flight.html'), 'utf-8').replaceAll('%SITE_URL%', SITE_URL);
  const body = process.env.NODE_ENV === 'production' ? await minifyScripts(html) : html;
  return new Response(body, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
