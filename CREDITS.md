# Credits

Every asset this skill ships or downloads, with its licence.

## Fonts (bundled)

| File | What | Licence | Source |
|-|-|-|-|
| `engine/fonts/Fredoka-Variable.ttf` | Fredoka (variable, 300-700), used for captions, pills, labels, charts and signs | SIL Open Font License 1.1, text in `engine/fonts/Fredoka-OFL.txt` | https://github.com/google/fonts/tree/main/ofl/fredoka (Copyright 2016 The Fredoka Project Authors) |

## 3D models, textures, music and sound

- None downloaded. Every model (people, birds, trees, islands, houses, props), every texture (grass, sand, planks, faces, signs) and every sound (score and effects) is made in code at render time.
- If you add a downloaded model, it must be CC0 (for example from Kenney, Quaternius, or Poly Pizza items marked CC0). List it here with its source URL and licence.

## Code

| Package / file | Licence | Use |
|-|-|-|
| three.js 0.171 (npm `three`), including `UnrealBloomPass`, `FullScreenQuad`, `RoundedBoxGeometry` from its examples | MIT | 3D rendering, bloom |
| Playwright 1.58 (npm `playwright`) | Apache-2.0 | headless Chromium for rendering |
| Phonon: phonon-31m-en and its voices by Gradium, https://huggingface.co/gradium/phonon-31m-en and https://huggingface.co/gradium/phonon-voices (installed separately) | Apache-2.0 (model and voices), MIT or Apache-2.0 (the ptts package, https://github.com/gradium-ai/xn-ptts) | voice (only this English 31m model; Gradium's other sizes are CC BY-NC) |
| Kokoro (kokoro-onnx, installed separately) | MIT (code), Apache-2.0 (model weights) | the older voices, optional |
| whisper.cpp (installed separately) | MIT | word timing |
| ffmpeg (installed separately) | LGPL/GPL | audio mix and video encode |
| `tools/voice.mjs`, `tools/align.mjs`, `tools/kokoro_lines.py`, `tools/server.mjs` | MIT | vendored from event-reel / paper-reel (Haider Farooq); `voice.mjs` was adapted from the animate skill by cth9191 (MIT) |
| `engine/runtime.js`, `tools/render.mjs`, `engine/kit/core.js`, `engine/kit/audio.js` | MIT | built on event-reel and maker-bench (Haider Farooq) |
| `engine/kit/people.js` | MIT | pose and action ideas from cel-story's `human.js` (Haider Farooq) |
| Khronos PBR Neutral tone mapping curve (in `engine/kit/post.js`) | Apache-2.0 | tone mapping |
| Golden-angle bokeh gather (in `engine/kit/post.js`) | idea from Dennis Gustafsson's "Bokeh depth of field in a single pass" (blog post), written fresh here | depth of field |

## Example facts

`examples/wisdom/facts.md` lists the sources for every claim in the example script (U.S. Fish and Wildlife Service, U.S. Geological Survey, Friends of Midway Atoll, NPR, Audubon, EarthSky and others). The example uses no photos or footage.
