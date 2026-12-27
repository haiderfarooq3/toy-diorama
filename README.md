# toy-diorama

Give it a true story and it makes a narrated Short in a crisp toy-world look: a small 3D diorama with dark outlines on everything, round big-headed people with drawn faces, birds, pastel skies, a soft blurred background, a gentle glow, a place and date pill at the top, label pills over people and things, a chart card with bars that grow, and captions that pop in word by word.

It's a free Claude Code skill. No paid APIs, no API keys, no stock footage, no AI image models. Everything runs on your own computer: three.js builds and renders the scenes in headless Chromium, Phonon (a small voice model) speaks the script, whisper.cpp times every word, and ffmpeg makes the MP4.

![frames from the example](docs/strip.jpg)

Demo: an 83 s Short about Wisdom, the albatross banded on Midway Atoll in 1956, made from `examples/wisdom`. The first 20 seconds are in [docs/demo.mp4](docs/demo.mp4).

Demo Short: [He banded this bird in 1956. She outlived him](https://youtube.com/shorts/Wj041FJk2Sg) (public from December 10, 2026).

Write-up: https://haiderfarooq.dev/blog/toy-diorama-crisp-3d-story-videos-in-code

## Why it looks crisp

- Every frame is rendered at twice the output size and scaled down, so edges are smooth without blur.
- Outlines come from the depth, normals and object ids of each pixel, so they are even, they never break at corners, and flat ground never gets a stray line.
- Toon shading with one soft step, a cream rim light on characters, soft shadows.
- Depth of field with a sharp band around the subject, so the subject stays crisp and the world looks small.
- Bloom on bright things only, neutral tone mapping, and a fine dither so pastel skies don't band.
- Text is drawn at full resolution on top of the 3D.
- High-bitrate H.264 (CRF 15) and a 2160x3840 master for YouTube, which gives 4K uploads its better codec, so Shorts stay sharp on phones.

## What you get

- Vertical (1080x1920) and wide (1920x1080) video from the same piece, plus a 2160x3840 master, 30 fps, about -14 LUFS, with an SRT
- Looks: day, golden hour, sunset, dusk, night, studio and space, each with its own sky, sun, fill light and fog
- A toy world kit: islands with sand and grass, toon water with drifting wave strokes, reefs, hills, cartoon clouds, round trees, pines, palms, bushes with flowers, grass tufts, houses with planks, windows and signs, fences, signposts, poles with sagging wires, paths, piers, lamps
- People: chunky toy figures with drawn faces (ring eyes, glasses, brows, blush, mouth shapes that change with the mood and blink), hair styles, hats, outfits (field, ranger, lab coat, uniform, granny, kid and more) and 20 actions (walk, sit, kneel, reach, point, wave, write, binoculars, cheer...)
- Birds: an albatross rig with folding wings, glide, flap, landing, a courtship dance, calls, and coloured leg bands with printed text; fluffy chicks; an instanced colony for hundreds of birds
- Props: crates, barrels, benches, clipboards, notebooks, binoculars, nests, eggs, boats, a small plane, a toy Earth and Moon, lanterns, cards and more
- Overlays: place and date pills, label pills in six colours, bar and line chart cards that count up, counters, flashes and fades
- A fast whip-blur transition into each shot, timed to the voice
- An original light score (playful, bright, tender, wonder, hush) and sound effects, all synthesized at render time
- `compare`, which puts your frames next to a reference video's frames, and `check`, which tests the Shorts safe zone, text overlaps and frames that don't render the same twice

## Install

```
git clone https://github.com/haiderfarooq3/toy-diorama ~/.claude/skills/toy-diorama
cd ~/.claude/skills/toy-diorama
npm install
npx playwright install chromium
node bin/toy-diorama.mjs voice --setup
```

The last line installs the narrator, Phonon, once (free, about 100 MB with its model; it needs Python 3.9 or newer). Then get:

- whisper.cpp: `whisper-cli` on your PATH (or `WHISPER_CLI`) and `ggml-base.en.bin` in `~/.cache/whisper/` (or `WHISPER_MODEL`)
- ffmpeg on your PATH
- Optional, for the older Kokoro voices and lines that aren't in English: `pip install kokoro-onnx soundfile`, and `kokoro-v1.0.onnx` and `voices-v1.0.bin` from the [kokoro-onnx releases](https://github.com/thewh1teagle/kokoro-onnx/releases) into `~/.cache/kokoro/models/` and `~/.cache/kokoro/voices/` (or set `KOKORO_DIR`)

Check it all with:

```
node ~/.claude/skills/toy-diorama/bin/toy-diorama.mjs doctor
```

## Use

In Claude Code, ask for it: "make a toy-diorama Short about the first woman to swim the English Channel". Or by hand:

```
TD="node ~/.claude/skills/toy-diorama/bin/toy-diorama.mjs"
$TD new pieces/wisdom --from wisdom           # the full example (or leave out --from for a 3-shot starter)
$TD voice pieces/wisdom                       # Phonon voice + whisper.cpp word times
$TD still pieces/wisdom mid sheet.png --thumb 0.22 --cols 8
$TD compare pieces/wisdom ref.mp4 10,20 4,12 cmp.png   # your frames next to a reference video
$TD check pieces/wisdom
$TD render pieces/wisdom wisdom.mp4           # 9:16
$TD render pieces/wisdom wisdom-wide.mp4 --format 16:9
$TD render pieces/wisdom wisdom-4k.mp4 --4k   # 2160x3840 master
$TD remix pieces/wisdom wisdom-4k.mp4 wisdom-4k-v2.mp4   # new mix only (after a musicDb or duck change), no re-render
```

A scene is a few lines of JavaScript:

```js
scenes.race = (S) => { // "At 97, Robbins joked that he and Wisdom were racing to see who kept coming back."
  S.look('sunset', { area: 8 });
  midway(S); // the island set, written once in the story file
  S.prop('bench', { at: [-0.5, 0.32, 2.0], face: 50, scale: 0.68 });
  const man = S.person({ outfit: 'field', hair: 'white', age: 'old', glasses: true, at: [-0.5, 0.32, 2.07], face: 50 });
  man.act('sit').mood('happy', 0.4);
  const bird = S.bird('albatross', { at: [0.6, 0.32, 1.5], face: -110, band: '#e2403a', bandText: 'Z333' });
  bird.act('sit').act('call', {}, 'Wisdom');
  S.cam.frame({ center: [0.08, 0.55, 1.8], radius: 0.8, dir: [0.35, 0.12, 1], fill: 0.9 });
  S.dof(9);
  S.label('Age 97', { on: man, style: 'cream', at: '97' });
  S.label('At least 65', { on: [0.6, 0.75, 1.5], style: 'yellow', at: 'Wisdom' });
};
```

See [SKILL.md](SKILL.md) for the whole kit, [references/breakdown.md](references/breakdown.md) for the look and the shot grammar, and [examples/wisdom/](examples/wisdom/) for a 23-shot story with its claim-by-claim fact sheet (`facts.md`, every line checked against a primary source and two more).

## What-if mode

![Three what-if Shorts: question, fact, twist](docs/whatif-strip.jpg)

Funny 15-30 s fact Shorts in four lines: a "what if" question over a cute farm scene, a real fact told with a straight face on a 3D infographic in a studio, then a twist that takes the same logic one step too far and ends on the gag. "If a sheep never got a haircut, how big could it get?" leads to Chris, the runaway Merino who carried 41.1 kg of wool in 2015, and then the sheep floats off as a rain cloud.

- Farm animals with their own actions: a sheep whose wool grows and lifts it off the ground, a hen that pecks and teaches in glasses, a pig that rolls in mud and relaxes in a spa towel.
- Infographics in 3D: a cutaway egg or a wire box that fills layer by layer with label pills, a farm scale with a needle, a thermometer, an equals sign.
- Comedy sound made in code: boing, rimshot, record scratch, chalk on a board, animal calls, rain, plus deadpan, silly and spa score moods.
- The facts stay real and sourced (`facts.md`), the twists stay harmless.

Start from `examples/whatif-sheep/` (`node bin/toy-diorama.mjs new pieces/my-what-if --from whatif-sheep`) and read `references/what-if.md` for the beats and rules.

## The voice

The narrator is [Phonon](https://huggingface.co/gradium/phonon-31m-en), a small open voice model that runs on your own CPU. It reads English only. The model and its voices are Apache 2.0, so you can use them in paid work too.

- `Miles`: drops low and comes back up. For stories, twists, how things work
- `Preston`: low, steady, clear. For facts, numbers, news, documentary
- `Juniper` (the default here): a warm woman's voice. For gentle and personal stories
- `Sterling`: a showman. For old newsreels, ads
- `Micah`: bright and quick. For light, funny videos

Pick one with `--voice Preston`, or put `"voice": "Preston"` at the top of `voice/script.json`. The older Kokoro voices still work: name one (`--voice am_michael`) or add `--engine kokoro`. A script that already names a Kokoro voice keeps it. A line that isn't in English goes to Kokoro too, which reads it with English sounds.

## Tested on

- Windows 11 laptop with an Intel Iris Xe and a GeForce GTX 1650, Node 26. The renderer asks Chromium for the high-performance GPU, so it runs on the GTX 1650: about 60 ms a frame for 1080x1920 rendered at 2x with 3 workers, so the 83 s example renders in about 3 minutes including the encode. The 2160x3840 master takes about 3.5 minutes of frames and a 6 minute encode (about 1.5 GB of RAM). `--igpu` keeps Chromium on the integrated GPU (slower, still correct).
- For the Kokoro voices on Windows: if `python` doesn't have kokoro-onnx, point `KOKORO_PY` at one that does. Run the commands from PowerShell; Git Bash is not needed.
- The outline pass needs WebGL2 float render targets. `doctor` tells you which GPU you got and whether it has them.
- macOS and Linux should work the same way (Metal or Vulkan through ANGLE), but they have not been tested yet.

## What it can't do yet

- Everything is built from simple shapes in code. It won't look like a hand-made studio film: characters are toy figures with drawn faces, hands are balls, birds are simplified.
- Faces are 2D drawings on the head, so a face seen from the side reads less well than from the front.
- There is no ambient occlusion yet, so contact shadows come only from the sun.
- Sets are built per story: you write the island, town or room for each new story (the example shows how to wrap one in a function and reuse it in every shot).

## License

MIT. See [CREDITS.md](CREDITS.md) for the font and open source pieces it uses.

Want one made for your product or channel instead? [Pick a style and say what it's for](https://haiderfarooq.dev/content?style=toy-diorama#start). Or ask for [a style of your own](https://haiderfarooq.dev/content?style=own#start), as finished videos or as a skill like this one.
