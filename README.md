<img src="public/brand/icon-192.png" width="96" alt="">

# Skyfall

A real-world flight simulator in the browser: satellite imagery on real terrain, real runways with ILS and a 6-DOF
flight model for ten aircraft. No API keys are needed.
Play with a keyboard, an Xbox, PlayStation or Switch controller, a flight stick, or touch.

```sh
npm install
npm run dev      # http://localhost:3000 (also at /fs)
npm run build && npm start
```

| Path | What it is |
|---|---|
| `flight.html` | The simulator: page, renderer, flight model, UI. |
| `public/skyfall/` | Add-ons loaded at start-up (aircraft, airliner kit, Clipper), the elevation worker, and `cinematic.js` (only with `?cine`). |
| `public/brand/` | Logo, icons, share image, key art and fonts. |
| `public/vendor/` | three.js r128. |
| `src/app/fs/route.ts` | Prerenders `flight.html` (minified) at build time; `/` is a rewrite to it. |
| `src/app/api/sky/route.ts` | Live traffic, weather and runway list (`?k=traffic`, `wx`, `rwy`). |
| `tools/cinematic/` | Trailer capture and editing tools; see its README. Needs `ffmpeg` on the PATH. |
| `drafts/` | Earlier versions of the simulator. |

## Deploy to Vercel

Import the repository at vercel.com/new and press Deploy. Vercel detects Next.js; there is nothing to configure. The page
is static, and `/api/sky` is the only function.

The canonical link and share image use the project's production domain. To use another address, set
`NEXT_PUBLIC_SITE_URL` (for example `https://example.com`) and redeploy.

## Brand

| | |
|---|---|
| Mark | An artificial horizon: sky above, earth below, and the aircraft is the horizon line. |
| Files | `logo.svg` and `mark.svg` on dark, `logo-on-light.svg` and `mark-on-light.svg` on light, `icon.svg` for app icons. |
| Colours | Navy `#16233f`, amber `#ffb547`, ivory `#ece6da`, graphite `#11151a`. |
| Type | Saira Semi Condensed for titles, B612 for text, B612 Mono for data. |
| Line | The whole planet, at full scale. |

Keep clear space of a quarter of the mark's height around the logo. Do not rotate, outline or recolour it.
