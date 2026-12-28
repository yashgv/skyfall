// Live-world feed for the flight simulator (flight.html, served at /fs): real air traffic and real weather.
//
// The upstream services do not send CORS headers (or limit requests per IP), so the browser cannot call them itself.
// This route fetches, caches and slims the data:
//   GET /api/sky?k=traffic&lat=..&lon=..&r=<nm>  aircraft around a point (ADS-B: adsb.fi, adsb.lol as fallback)
//   GET /api/sky?k=wx&lat=..&lon=..              nearest METAR (aviationweather.gov) + model data (Open-Meteo)
// Requests are snapped to a coarse grid and cached in memory and at the CDN, so any number of players flying in the
// same area share one upstream call. Responses are compact arrays (≈60 bytes per aircraft instead of ≈1 KB).
// Only standard Request/Response are used, so the same file also runs outside Next for local testing.

export const dynamic = 'force-dynamic';
export const maxDuration = 30; // the runway list is a 4 MB download on a cold start

type Json = Record<string, unknown>;
type Entry = { t: number; body: string; status: number; pending?: Promise<Entry> };

const UA = 'Skyfall-flight-sim/1.0 (live traffic and weather for an in-browser simulator)';
const cache = new Map<string, Entry>();
const MAX_CACHE = 400;
const FAIL: Entry = { t: 0, body: '{"error":"upstream unavailable"}', status: 502 };

// one cached fetch per key: concurrent callers share the in-flight request, and stale data is served while it refreshes
async function cached(key: string, ttl: number, staleFor: number, load: () => Promise<{ status: number; body: string }>): Promise<Entry> {
  const now = Date.now();
  let e = cache.get(key);
  if (e && e.body && now - e.t < ttl) return e;
  if (!e) {
    e = { t: 0, body: '', status: 0 }; cache.set(key, e);
    if (cache.size > MAX_CACHE) { const first = cache.keys().next().value; if (first !== undefined && first !== key) cache.delete(first); }
  }
  const h = e;
  if (!h.pending) {
    h.pending = load()
      .then(r => { if (r.status === 200 && r.body) { h.t = Date.now(); h.body = r.body; h.status = 200; } return h; })
      .catch(() => h)
      .finally(() => { h.pending = undefined; });
  }
  if (h.body && now - h.t < staleFor) return h;
  const done = await h.pending;
  if (!done || !done.body) { if (cache.get(key) === h && !h.body) cache.delete(key); return FAIL; }
  return done;
}

async function getJSON(url: string, ms = 8000): Promise<unknown> {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: ctl.signal, cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(timer); }
}

// adsb.fi asks for at most one request per second: serialise our calls to it
let fiNext = 0;
async function fiSlot() { const now = Date.now(), wait = Math.max(0, fiNext - now); fiNext = Math.max(now, fiNext) + 1100; if (wait) await new Promise(r => setTimeout(r, wait)); }

const num = (v: unknown, d = NaN) => (typeof v === 'number' && isFinite(v) ? v : d);
const r1 = (v: number) => Math.round(v * 10) / 10;
const r5 = (v: number) => Math.round(v * 1e5) / 1e5;

// [hex, callsign, icaoType, lat, lon, altFt (geometric MSL when known), onGround, gs kt, track°, vs fpm, roll°, category, reg, age s]
function slimAircraft(list: Json[]) {
  const out: unknown[] = [];
  for (const a of list) {
    const lat = num(a.lat), lon = num(a.lon); if (!isFinite(lat) || !isFinite(lon)) continue;
    const ground = a.alt_baro === 'ground', baro = num(a.alt_baro), geom = num(a.alt_geom);
    const alt = ground ? 0 : isFinite(geom) ? geom : isFinite(baro) ? baro : NaN; if (!isFinite(alt)) continue;
    const age = Math.max(num(a.seen_pos, 0), 0); if (age > 60) continue;
    const trk = num(a.track, num(a.true_heading, num(a.mag_heading, 0)));
    out.push([String(a.hex || ''), String(a.flight || '').trim(), String(a.t || ''), r5(lat), r5(lon), Math.round(alt), ground ? 1 : 0,
      r1(num(a.gs, 0)), r1(trk), Math.round(num(a.geom_rate, num(a.baro_rate, 0))), r1(num(a.roll, NaN)), String(a.category || ''), String(a.r || ''), r1(age)]);
    if (out.length >= 700) break;
  }
  return out;
}

async function traffic(lat: number, lon: number, rNm: number) {
  // snap to a grid sized to the radius so neighbours share the cache entry; the client filters by distance anyway
  const rB = rNm <= 45 ? 45 : rNm <= 110 ? 110 : 250, step = rB === 45 ? 0.25 : rB === 110 ? 0.75 : 2;
  const qa = Math.round(lat / step) * step, qo = Math.round(lon / step) * step, key = `tr:${rB}:${qa.toFixed(2)}:${qo.toFixed(2)}`;
  return cached(key, rB === 45 ? 4000 : 12000, 30000, async () => {
    let src = 'adsb.fi', ac: Json[] = [];
    try {
      await fiSlot();
      const j = (await getJSON(`https://opendata.adsb.fi/api/v2/lat/${qa.toFixed(3)}/lon/${qo.toFixed(3)}/dist/${rB}`)) as Json;
      ac = (j.aircraft || j.ac || []) as Json[];
    } catch {
      src = 'adsb.lol';
      const j = (await getJSON(`https://api.adsb.lol/v2/point/${qa.toFixed(3)}/${qo.toFixed(3)}/${rB}`)) as Json;
      ac = (j.ac || j.aircraft || []) as Json[];
    }
    return { status: 200, body: JSON.stringify({ t: Date.now(), src, lat: qa, lon: qo, r: rB, ac: slimAircraft(ac) }) };
  });
}

function dist2(a: number, b: number, c: number, d: number) { const x = (d - b) * Math.cos(((a + c) / 2) * Math.PI / 180); return (c - a) ** 2 + x * x; }

async function weather(lat: number, lon: number) {
  const qa = Math.round(lat * 2) / 2, qo = Math.round(lon * 2) / 2, key = `wx:${qa}:${qo}`;
  return cached(key, 5 * 60000, 30 * 60000, async () => {
    const [metars, model] = await Promise.allSettled([
      (async () => {
        for (const span of [1.2, 3.5]) {
          const bbox = [qa - span, qo - span * 1.4, qa + span, qo + span * 1.4].map(v => v.toFixed(2)).join(',');
          const j = await getJSON(`https://aviationweather.gov/api/data/metar?bbox=${bbox}&format=json`);
          if (Array.isArray(j) && j.length) return j as Json[];
        }
        return [] as Json[];
      })(),
      getJSON('https://api.open-meteo.com/v1/forecast?latitude=' + qa + '&longitude=' + qo
        + '&current=temperature_2m,relative_humidity_2m,pressure_msl,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,wind_speed_10m,wind_direction_10m,wind_gusts_10m,weather_code,visibility,precipitation'
        + '&hourly=wind_speed_850hPa,wind_direction_850hPa,wind_speed_700hPa,wind_direction_700hPa,wind_speed_500hPa,wind_direction_500hPa,wind_speed_300hPa,wind_direction_300hPa,wind_speed_250hPa,wind_direction_250hPa,temperature_850hPa,temperature_500hPa,temperature_250hPa,cape,freezing_level_height,snow_depth'
        + '&forecast_hours=1&wind_speed_unit=ms&timezone=GMT')
    ]);
    // the three nearest stations with a recent report; the client picks by distance as it flies
    let stations: Json[] = [];
    if (metars.status === 'fulfilled') {
      const now = Date.now() / 1000;
      stations = metars.value.filter(m => isFinite(num(m.lat)) && isFinite(num(m.lon)) && now - num(m.obsTime, now) < 3 * 3600)
        .sort((a, b) => dist2(lat, lon, num(a.lat), num(a.lon)) - dist2(lat, lon, num(b.lat), num(b.lon))).slice(0, 3)
        .map(m => ({ id: m.icaoId, name: m.name, lat: m.lat, lon: m.lon, elev: m.elev, obs: m.obsTime, raw: m.rawOb, wdir: m.wdir, wspd: m.wspd, wgst: m.wgst ?? null,
          visib: m.visib, temp: m.temp, dewp: m.dewp, altim: m.altim, wx: m.wxString ?? null, clouds: m.clouds || [], cat: m.fltCat ?? null }));
    }
    const mdl = model.status === 'fulfilled' ? model.value as Json : null;
    if (!stations.length && !mdl) throw new Error('no weather');
    return { status: 200, body: JSON.stringify({ t: Date.now(), lat: qa, lon: qo, metar: stations, model: mdl ? { current: mdl.current, hourly: mdl.hourly, elevation: mdl.elevation } : null }) };
  });
}

// The worldwide runway list (OurAirports, public domain) parsed once a day into compact rows, so browsers download a
// fraction of the 4 MB CSV and skip parsing it on their main thread:
// [airport, length ft, width ft, surface, lit, end1 ident, lat1, lon1, elev1 ft, end2 ident, lat2, lon2, elev2 ft, displaced1 ft, displaced2 ft]
async function runways() {
  return cached('rwy', 24 * 3600e3, 7 * 24 * 3600e3, async () => {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 20000);
    let txt = '';
    try { const r = await fetch('https://davidmegginson.github.io/ourairports-data/runways.csv', { headers: { 'User-Agent': UA }, signal: ctl.signal, cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); txt = await r.text(); }
    finally { clearTimeout(timer); }
    const parse = (line: string) => { const out: string[] = []; let f = '', q = false; for (let i = 0; i < line.length; i++) { const c = line[i]; if (q) { if (c === '"') { if (line[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; } else if (c === '"') q = true; else if (c === ',') { out.push(f); f = ''; } else if (c !== '\r') f += c; } out.push(f); return out; };
    const n = (v: string) => (v === '' || !isFinite(+v) ? null : +v), c5 = (v: string) => (v === '' || !isFinite(+v) ? null : Math.round(+v * 1e5) / 1e5);
    const rows: unknown[] = [], lines = txt.split('\n');
    for (let i = 1; i < lines.length; i++) {
      if (!lines[i]) continue; const c = parse(lines[i]);
      if (c[7] === '1' || !c[9] || !c[15] || /^H/.test(c[8])) continue; // closed, no coordinates, helipads
      rows.push([c[2], n(c[3]), n(c[4]), c[5], c[6] === '1' ? 1 : 0, c[8], c5(c[9]), c5(c[10]), n(c[11]), c[14], c5(c[15]), c5(c[16]), n(c[17]), n(c[13]), n(c[19])]);
    }
    if (rows.length < 1000) throw new Error('runway list looks truncated');
    return { status: 200, body: JSON.stringify({ t: Date.now(), rows }) };
  });
}

export async function GET(req: Request) {
  const u = new URL(req.url), k = u.searchParams.get('k');
  if (k === 'rwy') {
    const e = await runways().catch(() => FAIL);
    return new Response(e.body, { status: e.status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': e.status === 200 ? 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800' : 'no-store', 'X-Data-Sources': 'OurAirports (public domain)' } });
  }
  const lat = Number(u.searchParams.get('lat')), lon = Number(u.searchParams.get('lon'));
  const bad = (msg: string) => new Response(JSON.stringify({ error: msg }), { status: 400, headers: { 'Content-Type': 'application/json' } });
  if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return bad('lat/lon required');
  let e: Entry, maxAge: number;
  try {
    if (k === 'traffic') { const r = Math.min(250, Math.max(5, Number(u.searchParams.get('r')) || 45)); e = await traffic(lat, lon, r); maxAge = r <= 45 ? 4 : 12; }
    else if (k === 'wx') { e = await weather(lat, lon); maxAge = 300; }
    else return bad('k must be traffic or wx');
  } catch { e = { t: 0, body: '{"error":"upstream unavailable"}', status: 502 }; maxAge = 0; }
  return new Response(e.body, {
    status: e.status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': e.status === 200 ? `public, max-age=${Math.min(maxAge, 5)}, s-maxage=${maxAge}, stale-while-revalidate=${maxAge * 3}` : 'no-store',
      'X-Data-Sources': k === 'traffic' ? 'ADS-B: adsb.fi / adsb.lol (ODbL)' : 'METAR: aviationweather.gov; model: Open-Meteo (CC BY 4.0)'
    }
  });
}
