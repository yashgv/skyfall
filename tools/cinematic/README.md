# Skyfall cinematic tooling

Offline, deterministic trailer production for `flight.html`. The game is never forked: the add-on loads only with
`?cine`, and every frame comes from the real renderer flying the real flight model.

## Pieces

| File | Role |
|---|---|
| `public/skyfall/cinematic.js` | In-game add-on (`SkyfallCine.attach(window.__skyfall)`). Fixed-step frame advance, camera director (cockpit, rigid mount, camera ship, fixed/telephoto, spline, orbit, `game` = the player's own camera), scripted pilot that writes the normal stick/pedal/brake inputs, clean-frame or HUD presentation, exposure trim, pixel cap, seeded RNG, audio-command recorder and an offline audio renderer. |
| `tools/cinematic/server.mjs` | Serves the game exactly as the site does (`node tools/cinematic/server.mjs 8765`). |
| `tools/cinematic/cdp.mjs`, `session.mjs` | Headless Edge over CDP on a private profile under `D:/skyfall-trailer`; retries screenshots and reloads on boot shader-link errors. Only kills processes that use that profile. |
| `tools/cinematic/capture.mjs` | Runs a shot plan. Writes `<out>/<tag>/<shot>/f00000.jpg` plus `meta.json` (game audio log, aircraft screen track, flight state). `--keep` writes only the frames an edit uses; `--stills id@t` writes converged PNG stills; `--dry scene:secs` logs a flight without capturing. |
| `tools/cinematic/trailer/project.js` | The shot plan: scenes (airport, aircraft, time of day, weather, storm cells, lightning), pilots (centreline, takeoff, 3° hand-flown landing) and 33 shots. |
| `tools/cinematic/trailer/cuts.mjs` | Edit decisions for `master` (89.9 s), `promo30`, `teaser15` and `vertical` (promo reframed to 9:16), plus their score arrangements. |
| `tools/cinematic/keep.mjs` | Frame ranges needed by all cuts, for `--keep`. |
| `tools/cinematic/audio.mjs` | Renders each shot's `sfx.wav` by replaying the game's own AudioEngine calls offline, and lists its spoken callouts in `speech.json`. |
| `tools/cinematic/tts.mjs` | Renders callouts with the Windows default voice (what the game's speechSynthesis uses), with the game's rate/pitch and a radio band-pass. |
| `tools/cinematic/score.mjs` | Original synthesised score instruments (pads, drones, ostinato, taiko, braams, risers, Freeverb). No samples, no third-party music. |
| `tools/cinematic/assemble.mjs` | Frame-accurate edit, grade, letterbox, 9:16 tracking crop, cards, then sfx + callouts + ducked score, two-pass loudnorm to −14 LUFS / −1.2 dBTP, x264 + AAC. |
| `tools/cinematic/review.mjs`, `sheet.mjs` | Contact sheets for review. |

## Pipeline

```sh
node tools/cinematic/server.mjs 8765                 # keep running
node tools/cinematic/capture.mjs --tag preview --w 960 --h 540 --every 3        # look-dev pass
node tools/cinematic/keep.mjs > D:/skyfall-trailer/keep.json   # frames the cuts need
node tools/cinematic/capture.mjs --tag final --w 3840 --h 2160 --cap 8.4e6 --q 95 --keep D:/skyfall-trailer/keep.json
node tools/cinematic/audio.mjs D:/skyfall-trailer/final
node tools/cinematic/assemble.mjs --cut master   --src D:/skyfall-trailer/final --out D:/skyfall-trailer/deliver
node tools/cinematic/assemble.mjs --cut vertical --src D:/skyfall-trailer/final --out D:/skyfall-trailer/deliver
node tools/cinematic/capture.mjs --tag stills --w 3840 --h 2160 --cap 8.4e6 --stills c1_cumulus@3.0,h2_topdown@2.5
```

Run one browser capture at a time: a 4K WebGL context plus TAA history needs several GB.

## Adding a shot

Add an entry to `SHOTS` in `project.js` with a `scene`, `t0`, `dur` and `rig`, then preview it with
`--only <id>` and add a clip to a cut in `cuts.mjs` (`C(id, in, dur)`, or `'pass-1.2'` to cut relative to the
moment the aircraft passes the camera). Cameras may move freely; the aircraft may not: it is always flown by the
flight model through player inputs.
