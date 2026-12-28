// Minimal Chrome DevTools Protocol driver for headless Edge/Chrome (Node 22: global WebSocket and fetch, no puppeteer).
// Launches its own browser process with its own profile and only ever stops that process tree.
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const BROWSERS = [
  process.env.CINE_BROWSER,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].filter(Boolean);

export async function launch({ port = 9333, width = 1920, height = 1080, profile, headless = true, extra = [] } = {}) {
  const exe = BROWSERS.find(b => fs.existsSync(b)); if (!exe) throw new Error('no Edge/Chrome found');
  fs.mkdirSync(profile, { recursive: true });
  // a previous run that died without closing still holds the profile; a second browser started on a profile that is
  // still in use hands its arguments to that process and exits, so wait until the old one is really gone
  for (let i = 0; i < 40 && killProfile(profile); i++) await sleep(250);
  const args = [
    headless ? '--headless=new' : '', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, `--disk-cache-dir=${path.join(profile, 'cache')}`,
    `--window-size=${width},${height}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--mute-audio',
    '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--force_high_performance_gpu', '--use-angle=d3d11',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
    '--disk-cache-size=6000000000', '--autoplay-policy=no-user-gesture-required', '--disable-features=CalculateNativeWinOcclusion',
    ...extra, 'about:blank'].filter(Boolean);
  const proc = spawn(exe, args, { stdio: 'ignore', detached: false });
  let ver;
  for (let i = 0; i < 400; i++) { try { ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); break; } catch { await sleep(150); } }
  if (!ver) { kill(proc.pid); throw new Error('browser did not open its debugging port'); }
  const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const pageT = list.find(t => t.type === 'page');
  const page = await connect(pageT.webSocketDebuggerUrl);
  // close through the protocol first (a clean exit keeps the disk cache consistent), then make sure the tree is gone
  page.proc = proc; page.close = async () => {
    try { await Promise.race([page.send('Browser.close'), sleep(3000)]); } catch { }
    for (let i = 0; i < 20 && proc.exitCode === null; i++) await sleep(250);
    try { page.ws.close(); } catch { } kill(proc.pid);
    for (let i = 0; i < 20 && killProfile(profile); i++) await sleep(250); // children that outlived the launcher
  };
  const bye = () => kill(proc.pid);
  process.once('exit', bye); process.once('SIGINT', () => { bye(); process.exit(130); }); process.once('SIGTERM', () => { bye(); process.exit(143); });
  await page.send('Page.enable'); await page.send('Runtime.enable');
  await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  return page;
}

// stop exactly the process tree we started (never by image name: that would hit the user's own browser)
export function kill(pid) { try { execFileSync('taskkill', ['/T', '/F', '/PID', String(pid)], { stdio: 'ignore' }); } catch { } }

// browser processes whose command line names this profile directory (only ever ours: the profile is private to the tool)
// returns how many were found (0: the profile is free)
export function killProfile(profile) {
  const key = String(profile).replace(/'/g, ''); // matched as passed on the command line: the full profile path
  try {
    const out = execFileSync('powershell', ['-NoProfile', '-Command',
      `$p = @(Get-CimInstance Win32_Process -Filter "Name='msedge.exe' OR Name='chrome.exe'" | Where-Object { $_.CommandLine -like '*--user-data-dir=*${key}*' }); $p | ForEach-Object { try { Stop-Process -Id $_.ProcessId -Force -ErrorAction Stop } catch {} }; $p.Count`], { encoding: 'utf8' });
    return parseInt(out, 10) || 0;
  } catch { return 0; }
}

export function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

export async function connect(url) {
  const ws = new WebSocket(url); ws.binaryType = 'arraybuffer';
  await new Promise((ok, bad) => { ws.onopen = ok; ws.onerror = bad; });
  let id = 0; const wait = new Map(), handlers = new Map();
  ws.onmessage = ev => {
    const m = JSON.parse(typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString());
    if (m.id && wait.has(m.id)) { const w = wait.get(m.id); wait.delete(m.id); m.error ? w.bad(new Error(m.error.message + ' ' + (m.error.data || ''))) : w.ok(m.result); }
    else if (m.method) for (const h of handlers.get(m.method) || []) h(m.params);
  };
  const page = {
    ws,
    send(method, params = {}) { return new Promise((ok, bad) => { const i = ++id; wait.set(i, { ok, bad }); ws.send(JSON.stringify({ id: i, method, params })); }); },
    on(ev, fn) { if (!handlers.has(ev)) handlers.set(ev, []); handlers.get(ev).push(fn); },
    // evaluate an expression in the page (awaits promises); throws page exceptions here
    async eval(expr, timeout = 600000) {
      const r = await page.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, timeout });
      if (r.exceptionDetails) throw new Error('page: ' + (r.exceptionDetails.exception && r.exceptionDetails.exception.description || r.exceptionDetails.text));
      return r.result.value;
    },
    async waitFor(expr, ms = 120000, every = 250) {
      const t0 = Date.now();
      while (Date.now() - t0 < ms) { try { if (await page.eval(expr)) return true; } catch { } await sleep(every); }
      throw new Error('timeout waiting for ' + expr);
    },
    // a capture can fail transiently when the machine is short of memory: retry the same frame (the page is not
    // stepped in between, so the retried image is identical)
    async shot(format = 'jpeg', quality = 95) {
      for (let a = 0; ; a++) {
        try {
          const r = await page.send('Page.captureScreenshot', { format, quality: format === 'jpeg' ? quality : undefined, captureBeyondViewport: false, optimizeForSpeed: format === 'png' });
          return Buffer.from(r.data, 'base64');
        } catch (e) { if (a >= 8) throw e; console.warn('screenshot failed, retrying:', e.message); await sleep(1500 * (a + 1)); }
      }
    },
  };
  return page;
}
