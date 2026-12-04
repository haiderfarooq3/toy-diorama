# The toy diorama story look, shot by shot

Notes from studying one reference reel frame by frame (a 79.5 s, 1080x1920, 30 fps true story about an animal that saved a small rural business). Only the look and the grammar are described here. Nothing from it is copied into this skill: no characters, logos, text or frames.

## Numbers

| What | Reference | What the skill does |
|-|-|-|
| Length | 79.5 s | 45-90 s Shorts, 16:9 cut from the same piece |
| Narration | 248 words, 3.1 words a second | Kokoro at speed 1.15 lands at 2.8-3.3 words a second |
| Sentences | 31, most of them 5-10 words | one voice line per sentence or two |
| Shot length | 2-4 s, a new picture on almost every sentence | one shot per line, `split()` inside long lines |
| Loudness | -14.1 LUFS, LRA 3.2 | loudnorm to -14 LUFS |
| Music | a light melodic bed (mallets, plucks) under the voice the whole time, about 10-12 dB below it | synthesized score, `musicDb: -12` with sidechain ducking |

## The world

- A small, tidy toy world: one place (a village, a station, an island) built from chunky simple shapes, seen from a little above, like a model railway or a shelf diorama.
- Everything has a dark outline: characters, buildings, trees, props, even far hills. Lines are thick on near things and stay visible on blurred far things.
- Flat toon colour with one soft shadow tone. Shadows are soft and cool, never black.
- Pastel skies: purple-blue at the top into pink and peach at the horizon for sunsets, clean blue for day, deep blue-violet for night. Cartoon clouds with soft edges.
- Strong depth of field: the near ground and the far background are blurred, the subject is sharp. It makes the world look small.
- A gentle bloom: lit windows, lanterns and the sunny side of things glow a little.
- Rich set dressing: posters, signs, plants in pots, benches, crates, poles with sagging wires, fences, tiled paths. The empty frame never happens.
- Characters are round and big-headed (head about a third of the height), with 2D faces: ring eyes with dot pupils, glasses on some, eyebrows, blush, a small mouth. Animals get the same face treatment.

## The camera

- Mostly slow moves: push-ins, short dollies, gentle orbits, a camera that drifts even on a "static" shot.
- Low angles near the subject (toy photography), high angles for establishing shots and maps.
- Cuts land on the start of a sentence. Many cuts are a fast directional blur (a whip) for 3-6 frames.
- Close-ups on the thing the sentence is about (a cap, a shelter, a ticket window), then back out.

## Text on screen

- **Place / date pill** at the top centre (about 12% down): a dark rounded pill with a small round white icon (a clock for dates, a pin for places) and white bold caps. It pops in with a little overshoot and stays for the whole beat.
- **Label pills** float above the person or thing they name: cream with a dark outline (names), yellow with a dark outline (key facts, titles, money), coral with white text (questions and short punchlines). Rounded bold caps.
- **Chart card**: a white rounded card with a thick dark outline, a bold caps title, outlined bars that grow one after another with the value counting up above each bar, year labels under a baseline. A second card type draws a line and pops a big coloured delta ("+17%").
- **Counters**: big numbers in a yellow pill that count up.
- **Captions**: 1-3 words at a time at about 72% of the height (just below the middle), white rounded bold with a dark stroke and a soft shadow. Each word appears as it is spoken.
- Fonts are rounded geometric bold sans; the skill bundles Fredoka (OFL).

## The story shape

1. Hook in the first 4 s: the strange or touching fact, with a year.
2. Place and context, with one number on a chart card.
3. The problem or the moment that started it.
4. The turn: the person or animal at the centre of it.
5. Fun details as short question-answer beats ("Her pay? ...").
6. Growth or proof: a second number, a chart or a counter.
7. Recognition and what happened later, with years in the date pill.
8. Today, and a short warm kicker line.

## What makes it read as crisp

- Clean anti-aliased outlines with no gaps at corners.
- Sharp subject against a soft background (depth of field), so the eye goes to the subject.
- Saturated but soft colour, no banding in the sky gradients.
- Text drawn at full resolution on top of the 3D, never baked into a texture.

## How the skill gets there

- Render the 3D at 2x the output size and downsample (supersampling), or 1.5x for the 4K master.
- Outlines from a G-buffer (normals, depth, object ids) instead of inverted hulls: silhouettes come from the bend in inverse depth, so flat ground at a grazing angle never gets a false line, and boxes never get gaps at their corners.
- Toon ramp with a narrow soft step, plus a fresnel rim light on characters.
- Bokeh depth of field with a focus band, so the subject and its neighbours stay sharp.
- Bloom with a high threshold, neutral tone mapping, a little warmth, triangular dither before 8-bit output.
- High-bitrate H.264 (CRF 15, slow preset, animation tuning, light deblocking) and a 2160x3840 master, so YouTube gives the upload its better codec.
