// Local server for cinematic capture: serves flight.html at / (and /fs), the add-ons at /skyfall/ and the live-data
// route at /api/sky, exactly as the site does, so the capture runs the real game.
//   node tools/cinematic/server.mjs [port]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = +(process.argv[2] || process.env.CINE_PORT || 8765);
const CACHE = process.env.CINE_CACHE || path.join(ROOT, 'node_modules/.cache/cinematic');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };

// the route only uses the standard Request/Response: transpile it once and call its GET
async function loadRoute() {
  const require = createRequire(path.join(ROOT, 'package.json'));
  const ts = require('typescript');
  const src = fs.readFileSync(path.join(ROOT, 'src/app/api/sky/route.ts'), 'utf8');
  const out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  fs.mkdirSync(CACHE, { recursive: true });
  const file = path.join(CACHE, 'sky-route.mjs'); fs.writeFileSync(file, out);
  return import(pathToFileURL(file).href + '?t=' + Date.now());
}
const route = await loadRoute().catch(e => { console.warn('api/sky unavailable:', e.message); return null; });

function send(res, code, type, body) { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'access-control-allow-origin': '*' }); res.end(body); }

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  let p = decodeURIComponent(url.pathname);
  try {
    if (p.startsWith('/api/sky')) {
      if (!route) return send(res, 502, 'application/json', '{"error":"no route"}');
      const r = await route.GET(new Request('http://localhost' + req.url));
      res.writeHead(r.status, { 'content-type': r.headers.get('content-type') || 'application/json', 'access-control-allow-origin': '*' });
      return res.end(Buffer.from(await r.arrayBuffer()));
    }
    if (p === '/' || p === '/fs') p = '/flight.html';
    let file = /^\/(skyfall|brand|vendor)\//.test(p) ? path.join(ROOT, 'public', p) : path.join(ROOT, p);
    file = path.normalize(file);
    if (!file.startsWith(ROOT)) return send(res, 403, 'text/plain', 'forbidden');
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) return send(res, 404, 'text/plain', 'not found');
    send(res, 200, MIME[path.extname(file)] || 'application/octet-stream', fs.readFileSync(file));
  } catch (e) { send(res, 500, 'text/plain', String(e && e.stack || e)); }
}).listen(PORT, () => console.log('cinematic server on http://localhost:' + PORT));
