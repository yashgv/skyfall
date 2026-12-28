# Skyfall Flight Simulator

A real-world flight simulator in the browser: satellite imagery on real terrain, real runways with ILS and a 6-DOF
flight model for ten aircraft. No API keys are needed.

```sh
npm install
npm run dev      # http://localhost:3000 (also at /fs)
npm run build && npm start
```

| Path | What it is |
|---|---|
| `flight.html` | The simulator: page, renderer, flight model, UI. |
| `public/skyfall/` | Add-ons loaded at start-up (aircraft, airliner kit, Clipper), the elevation worker, and `cinematic.js` (only with `?cine`). |
| `src/app/fs/route.ts` | Serves `flight.html` compressed, minified and with an ETag. |
| `src/app/api/sky/route.ts` | Live traffic, weather and runway list (`?k=traffic`, `wx`, `rwy`). |
| `tools/cinematic/` | Trailer capture and editing tools; see its README. Needs `ffmpeg` on the PATH. |
| `drafts/` | Earlier versions of the simulator. |
