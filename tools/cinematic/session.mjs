// Opens the real game (served by server.mjs) in headless Edge with the cinematic add-on attached.
import { launch, sleep } from './cdp.mjs';

export const OUT = process.env.CINE_OUT || 'D:/skyfall-trailer';
export const URL = process.env.CINE_URL || 'http://localhost:8765/?cine';

export async function session({ width = 1920, height = 1080, port = 9340, profile = OUT + '/edge-cine', pixelCap, quality = {}, log = true } = {}) {
  const page = await launch({ port, width, height, profile });
  const errors = [];
  page.on('Runtime.consoleAPICalled', p => {
    if (p.type !== 'error') return;
    const s = p.args.map(a => a.value || a.description).join(' ');
    errors.push(s); if (log) console.log('[page error]', s.split('\n').filter(l => !/^\d+: /.test(l)).join(' ').slice(0, 400));
  });
  page.on('Runtime.exceptionThrown', p => { const s = JSON.stringify(p.exceptionDetails).slice(0, 600); errors.push(s); if (log) console.log('[page exception]', s); });
  page.errors = errors;
  // A shader program that fails to link (it happens when the machine is short of memory while the game compiles its
  // materials at boot) stays cached as broken for the whole page: start over with a fresh page when that happens.
  for (let attempt = 0; ; attempt++) {
    errors.length = 0;
    await page.send('Page.navigate', { url: URL });
    await page.waitFor('window.__skyfall && __skyfall.state === "hangar" && !__skyfall.gate && window.SkyfallCine', 240000, 500);
    const bad = errors.filter(e => /shader error|CONTEXT_LOST|context lost/i.test(e)).length;
    if (!bad) break;
    if (attempt >= 3) throw new Error(`game boot had ${bad} shader errors on ${attempt + 1} attempts`);
    if (log) console.log(`[session] ${bad} shader errors during boot: reloading`);
    await sleep(4000);
  }
  await page.eval(`(() => { window.C = SkyfallCine.attach(__skyfall); C.quality(${JSON.stringify(quality)}); ${pixelCap ? `C.setPixelCap(${pixelCap});` : ''} return 1; })()`);
  page.C = (expr) => page.eval(expr);
  return page;
}
export { sleep };
