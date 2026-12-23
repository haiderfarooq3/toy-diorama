---
name: "toy-diorama"
description: "Make a narrated true-story Short in a crisp toon-shaded 3D toy diorama look: a small outlined toy world (islands, villages, buildings, trees, round big-headed people with drawn faces, birds), pastel skies, soft depth of field, gentle bloom, a place/date pill at the top, label pills over people and things, chart cards with bars that grow, counters and word-by-word captions. Supersampled three.js renderer with G-buffer outlines, voiced with Phonon or Kokoro, timed with whisper.cpp, rendered 9:16 and 16:9 (plus a 2160x3840 master) with ffmpeg. Free and local, no paid APIs or keys. Also a what-if mode for funny 15-30 s fact Shorts: a 'what if' question over a cute 3D farm scene, a deadpan 3D infographic with a real, sourced fact, then an absurd but harmless twist (farm animals, cutaway fill-up infographics, comedy sound effects). Use when the user wants a cute 3D story video, a heartwarming or surprising true story told with toy-like characters, a 'crisp 3D' Short, a funny plot-twist or 'what if' fact Short, or this toy diorama style."
argument-hint: "[story] [9:16 | 16:9 | 4k]"
---

# toy-diorama

You make 45-90 s videos that tell one true story in a little toy world. Every shot is a small 3D set built in code, outlined like a cartoon and lit like a miniature: sharp subject, soft blurred background, pastel sky. A dark pill at the top says where and when. Label pills name people and things, a chart card shows the one number the story turns on, and captions pop in word by word. The voice is the clock: one shot per spoken line, more if you split a line on a word.

Everything runs through `bin/toy-diorama.mjs` in this skill folder. Call it `TD="node <this skill dir>/bin/toy-diorama.mjs"`. Pieces live in the user's project, e.g. `<project>/pieces/<name>/`. Read `references/breakdown.md` once (the look and the grammar) and `examples/wisdom/story.js` before writing a story.

## 0. Setup check
`$TD doctor` checks Node, ffmpeg, Playwright + Chromium, three.js, the bundled font, whisper-cli + model, the narrator, and which GPU WebGL gets (float render targets are required). On Windows it asks Chromium for the high-performance GPU, so a laptop with a discrete card renders on it; `--igpu` keeps the default one. No Phonon yet? `$TD voice --setup` installs it once (free, Python 3.9 or newer). The older Kokoro voices are optional: set `KOKORO_PY` to a Python that has `kokoro-onnx` and `soundfile` if `python` on PATH doesn't.

## 1. Story and facts
- `$TD new <project>/pieces/<name>` copies the starter (`--from wisdom` copies the full example).
- Pick a true story with people (or animals) and at least one number worth a chart. Check every claim against a primary source (the agency, museum, archive or person's own record) plus two reliable sources. Keep `facts.md` next to the piece: one row per script claim with its three sources. When sources disagree, say less ("over 50", "about 75") or cut the claim. Check whether the story moved on recently.
- Hook first (the surprising fact and a year), then place, the moment it started, the turn, a number on a chart, what happened later, today, and a short warm last line. 45-90 s is 150-250 words.
- Write digits in `text` (they show in captions, pills and counters) and the spoken form in `say`. Reword `say` if the narrator mispronounces a name.
- `voice/script.json`: `{ "lead": 0.35, "tail": 1.6, "lines": [{ "id": "hook", "text": "...", "say": "...", "after": 0.3, "speed": 1.0 }] }`. A line id can't be `voice`.

## 1b. What-if mode (funny plot-twist fact Shorts)
Four lines, 15-30 s: a question over a cute scene, a real fact told deadpan on a studio infographic, then a twist that takes the same logic one step too far, ending right on the gag. Read `references/what-if.md` (beats, writing rules, kit, look) and `examples/whatif-sheep/` first. `$TD new <dir> --from whatif-sheep` copies it.
- Facts in the middle are real and sourced in `facts.md` (the sources go in the description). Twists stay harmless: no weapons, violence, gore, drugs, sex, politics, religion, health advice, or jokes about real people or groups.
- Kit: `S.animal('sheep' | 'hen' | 'pig', o)` (wool that grows and floats, a hen in glasses that teaches, a pig with a mud coat and a spa towel), `S.fill({ shape: 'egg' | 'box', layers })` (a cutaway that fills layer by layer with label pills), `S.rain()`, farm and studio props, `deadpan`/`silly`/`spa`/`silent` moods, comedy effects (boing, rimshot, scratch, chalk, animal sounds), pill icons `q` and `i`.
- `split()` the twist line before the punchline and `S.cut()` to the gag shot.

## 2. Voice and timing
`$TD voice <piece> [--voice Juniper] [--speed 1.1]`: one take per line, joined, then whisper.cpp times every word line by line. Aim for 95%+ words heard. Re-voice a line that reads faster than about 3.5 words a second at `"speed": 1.0` with `--only id1,id2`.
- **The narrator** is Phonon, a small voice model that runs on the CPU and reads English only. The default here is `Juniper` at speed 1.1: warm, for small true stories. Others: `Miles` (drops low and comes back up: stories, twists, how things work), `Preston` (low, steady, clear: facts, numbers, news, documentary), `Sterling` (a showman: old newsreels, ads), `Micah` (bright and quick: light, funny videos). Pick one with `--voice`, or put `"voice": "Preston"` at the top of script.json; a line can have its own `"voice"` and `"speed"`. Phonon reads a year the way people say it (1849 is "eighteen forty-nine"); for a count, write 1,849 with the comma.
- **One line again:** `--only id1` keeps the voice of the lines around it, and `--seed 2` gives another reading. Put `"seed": 2` on that line in script.json to keep that reading when the whole script is read again.
- **Kokoro** still reads when a script or `--voice` names a Kokoro voice (`am_michael`, `af_heart`, `bm_george` ...), with `--engine kokoro`, when a line isn't in English (Kokoro then reads it with English sounds), and when Phonon isn't installed.

## 3. Scenes
Write `story.js` in the piece folder: `scenes.<line id> = (S) => { ... }`. Cut again inside a line with `split(lineId, word, n, newKey)`. Every shot needs a look, a subject that moves, a camera that moves, and a pill, label, chart or counter when the line has a place, a year, a name or a number.

- **Look:** `S.look(name, { area, center, ...overrides })`: `day, golden, sunset, dusk, night, studio, space`. `area`/`center` size the sharp shadow box around the action. Override `top, mid, horizon, sun, sunI, sunDir, hemiSky, hemiGround, fog, exposure`.
- **Lens and finish:** `S.dof(aperture, { focus: point | actor | () => v3, band })` (aperture in px at 1080 wide, 6-12 is the range; the default focus is the camera's look point), `S.lines({ width, k, ink })` (outline width in px, default 3.2), `S.bloom(strength, radius, threshold)`, `S.grade({ sat, contrast, warm, lift, vig })`, `S.cut()` (hard cut instead of the whip blur into this shot).
- **Ground and water:** `S.island({ r, seed, sx, sz, at, grass })` returns `{ inside(x, z, k) }`, `S.ocean({ r0, r1, shallow, deep, waves })`, `S.reef({ r, w })`, `S.ground({ size, kind: grass|sand|paving|dirt|snow })`, `S.hills()`, `S.clouds({ n, dist, y })`, `S.path({ from, to, w })`, `S.pier()`.
- **Plants and things:** `S.tree(kind, { at })` and `S.trees({ kind: round|fruit|pine|ironwood|palm|bush, n, area, keep, avoid })`, `S.rock()`, `S.tufts()`, `S.flowers()`, `S.house({ w, d, h, floors, roofKind: gable|flat, wall, roofColor, windows, planks, lit, sign })`, `S.signpost(text)`, `S.fence()`, `S.wires({ poles })`, `S.lamp({ on })`, `S.dots({ pts, closed, glow, grow })` (dotted routes and orbits), `S.prop(name, { at, face, scale })` with crate, barrel, bench, clipboard, notebook, pen, binoculars, band, nest, egg, flag, bunting, plant, mailbox, buoy, boat, plane, earth, moon, star, lantern, card, frame, and for what-if pieces haybale, bucket, coins, pedestal, scale, fleece, thermometer, sun, mudpool, bathtub, chalkboard, chalk, equals, desk, tray, candle.
- **People:** `S.person({ outfit, skin, hair, hairStyle, glasses, age: 'old', hat, binoculars, mood, at, face })` returns an actor: `.act(name, opts, from)` with idle, walk, run, sit, kneel, crouch, reach, point, wave, cheer, hold, write, binoculars, clap, talk, look, nod, salute, carry, surprised; `.mood(name, at)` with smile, happy, surprised, wow, calm, sad, talk; `.move({ from, to, path, t0, t1, ease })`, `.turn({ to, at })`, `.rig.hold(TD.props.make('clipboard'), 'L')`. Outfits: casual, hoodie, field, ranger, lab, uniform, sailor, dress, granny, kid, suit, volunteer. `S.crowd({ n, area, lookAt, act })`.
- **Birds:** `S.bird('albatross' | 'gull' | 'black-footed' | 'chick', { band, bandText, metal, scale })` with stand, sit, walk, glide, flap, land, dance, call, preen, look (chicks: idle, beg, sleep); `S.flock({ n, area, keep, spacing, sitting })` is a cheap instanced colony.
- **Camera:** `S.cam.frame({ center, radius, dir, dirTo, fill, fov })` keeps a subject the same size in 9:16 and 16:9 (9:16 is narrow: keep two subjects within about 1.5 m); also `set, move, keys, orbit, track, push, pan, path, fn`, `.drift(a)` (handheld float), `.shake(a)`.
- **Overlays:** `S.place('Midway Atoll')`, `S.date('Dec 10, 1956', { row: 1 })` (top pills; the 16:9 cut puts them top-left), `S.label(text, { on: actor | point | () => v3, style: cream|yellow|coral|dark|sky|mint|pink, at, until, dy, size })` (or `{ x, y }` for a fixed spot), `S.chart({ title, bars: [{ label, value, color, text }], kind: 'bars' | 'line', points, delta, suffix, format: 'short' | 'raw', at, y, note })`, `S.counter({ from, to, prefix, suffix, format, at, dur, style, y })`, `S.flash()`, `S.fade()`, `S.fadeIn()`.
- **Farm animals:** `S.animal('sheep' | 'hen' | 'pig', { at, face, scale, wool, glasses, color, mud, spa })` returns an actor. Sheep: idle, graze, walk, look, bleat, float; hen: idle, peck, walk, look, cluck, flap, teach; pig: idle, walk, sniff, roll, lie, happy, relax. `rig.setWool(k)`, `rig.setMud(k)`.
- **Infographics:** `S.fill({ shape: 'egg' | 'box', at, size, layers: [{ label, value, color, style, side }], from, dur })`, `S.rain({ from, r, at, until })`.
- **Sound:** `S.sfx(name, { at, gain, dur, pitch })`: whoosh, swish, pop, tick, ding, chime, sparkle, waves, wind, seabird, clack, click, shutter, thud, boom, cheer, flap, splash, plane, riser, scratch, boing, rimshot, bleat, cluck, oink, squish, bubble, rain, poof, thunder, coin, chalk. Pills, labels and charts add their own pops and swishes. Score moods per line in `piece.json`: `"music": { "sections": [{ "at": "hook", "mood": "wonder" }, { "at": "sad", "mood": "tender" }] }` (playful, bright, tender, wonder, hush, deadpan, silly, spa, silent). A section's `at` can also be a time in seconds, for a cue on a cut inside a line.
- **Time:** `S.at('word')`, `S.end('word')`, `S.dur`, `S.every((t) => ...)`. Deterministic: seeded `TD.core.RNG(...)`, never `Math.random()`.

## 4. Look, compare, fix
- `$TD still <piece> early|mid|late|shots sheet.png --thumb 0.22 --cols 8` and the same with `--format 16:9`. Look at every shot in both formats.
- `$TD compare <piece> <reference.mp4> <our times> <reference times> cmp.png` puts our frames next to a reference video's frames. Fix what reads soft or cheap: subject too small (characters should fill a third to half of the frame height), empty foreground, bushes or birds blocking the lens, flat light, a camera that doesn't move, labels on top of faces.
- `$TD frame <piece> <t> f.png` renders one full-size PNG to check outlines and text at 100%. `--debug normal|depth|id` shows the G-buffer.
- `$TD check <piece>` (and `--format 16:9`) must say `text: PASS` and `deterministic: true`.

## 5. Render
- `$TD render <piece> out.mp4 [--format 16:9]`: 1080x1920 (or 1920x1080), 30 fps, rendered at 2x and downsampled, H.264 CRF 15 slow preset with animation tuning, AAC 256k at -14 LUFS, plus `out.srt`. Deletes the frame cache.
- `$TD render <piece> out-4k.mp4 --4k`: the 2160x3840 master (rendered at 1.5x). YouTube gives 4K uploads its better codec, so the Short stays crisp on phones. Check free memory first: the frames need about 1.5 GB of GPU memory and the encode about 1.5 GB of RAM (medium preset, short lookahead, 4 threads). On the test laptop the 83 s example took 3.5 minutes of frames plus a 6 minute encode.
- The mix ducks the score (music and effects) under the voice with a sidechain compressor, about 9 dB while someone speaks, so a cheer or a busy bar can't cover a word. Change it per piece with `"duck": { "threshold": 0.02, "ratio": 3, "attack": 15, "release": 400 }` (or `"duck": false`) in piece.json, next to `musicDb`.
- After changing `musicDb`, `duck` or an effect's gain, `$TD remix <piece> in.mp4 out.mp4` swaps the audio of a finished MP4 without rendering the frames again (the video stream is copied). `--stems` keeps `renders/score.wav` for a closer look.
- You can't hear the mix. Run whisper on the final MP4 instead. whisper.cpp listens in 30 second windows and can drop a line that crosses a window edge (a line at 28-31 s), even on the clean voice. Before you blame the mix, check that line on its own, or with 4 s of silence added in front. Then say what whisper heard and ask the user to listen once.

## 6. Deliver
The MP4 and SRT paths, the sheet, the check numbers, the weakest shot, `facts.md` (claims and sources) for the description, and an honest line on what is simpler than a hand-made 3D film. Never post anywhere without the user's go-ahead.

## Rules that keep it clean
- Everything is built in code from primitives. If you add a downloaded model, it must be CC0 and listed in CREDITS.md with its source.
- No logos, brand names or real product designs on models; generic uniforms and liveries only.
- Music and sound effects are synthesized at render time. Don't add tracks unless they are CC0 or public domain.
- Say in the description that the scenes are drawn in code, and list the sources.
