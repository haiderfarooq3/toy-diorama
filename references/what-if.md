# What-if mode: a question, a real fact, a silly twist

A 15-30 s Short in four lines. The joke works because the middle is a real, checkable fact told with a straight face,
and the last line applies the same logic one step too far.

| Beat | Line (example) | Picture | Sound |
|---|---|---|---|
| 1. Question | "If a sheep never got a haircut, how big could it get?" | A cute toy scene that shows the premise: the animal, its stuff, a farm. A `What if?` pill (`icon: 'q'`). | `playful` score, one animal sound on a key word |
| 2. Fact | "You see, most sheep don't shed. Their fleece just keeps growing." | Cut to the studio set: the subject on a pedestal, one 3D infographic (a cutaway that fills in layers, a scale with a needle, a thermometer, an equals sign), label pills and a `Real fact` pill (`icon: 'i'`). | `deadpan` score, a pop per step |
| 3. Fact, part two (optional) | "In 2015, a runaway sheep named Chris was found carrying 41 kilos of it." | Still the studio. A counter or chart with the one number. | a ding when the number lands |
| 4. Twist | "So if you never shear a sheep, it eventually becomes a cloud." | Back in the toy world. `split()` the line on the word before the punchline and hard cut (`S.cut()`) to the gag: the sheep floats up and rains, the hen teaches at a chalkboard, the pig wears cucumbers in a mud spa. | the score keeps going (or switches to `spa`/`silly` on the cut), then a gag effect (`boing`, `chalk`, `chime`) and `rimshot`; end 1-1.5 s after the last word |

## Writing it
- The question is a fair "would X happen?" that people half-wonder about. The fact answers it for real. The twist
  copies the shape of the fact ("you are what you eat", "it never stops growing") and takes it somewhere absurd.
- Same calm narrator from start to end. No "plot twist!" announcement, no scratch before the punchline: the
  surprise is the picture.
- Facts: every claim in lines 2-3 needs a solid source (extension service, welfare body, encyclopedia, record body)
  in `facts.md`, and the sources go in the description. Round only the way the sources do ("about 95 percent").
- Twists stay harmless: animals, food, weather, school, spas, hats. No weapons, violence, gore, drugs, sex,
  politics, religion, health advice, or jokes about real people or groups.
- 40-55 words in all. Write digits in `text` and the spoken form in `say`. If whisper mishears a word
  ("wool" came out as "wolf"), swap it ("fleece").

## Kit for this mode
- `S.animal('sheep' | 'hen' | 'pig', { at, face, scale, ... })` returns an actor (`.act`, `.move`, `.turn`).
  Sheep: idle, graze, walk, look, bleat, float (`{ height, rise }`); `rig.setWool(k)` (1 normal, 3-4 huge; the
  face and legs stay visible). Hen: idle, peck, walk, look, cluck, flap, teach (`{ yaw }`); `{ glasses: true }`.
  Pig: idle, walk, sniff, roll (`{ dir }`), lie, happy, relax; `rig.setMud(k)`, `{ mud: 1, spa: true }` (cucumbers
  and a towel).
- `S.fill({ shape: 'egg' | 'box', at, size, layers: [{ label, value, color, style, side }], from, dur })`: a cutaway
  egg or a wire box that fills from the bottom, one layer at a time, each with a label pill (`side: 0` centres it,
  which keeps long labels inside a 9:16 frame).
- `S.rain({ from: point | (t) => Vector3, r, at, until, ground })`: a little shower under anything.
- Props: haybale, bucket, coins, pedestal, scale (`post`, `dialScale`, `userData.set(k)`), fleece, thermometer
  (`userData.set(k)`), sun, mudpool, bathtub, chalkboard (`text`, `write: [t0, t1]` in absolute seconds), chalk,
  equals, desk, tray, candle.
- Score moods `deadpan`, `silly`, `spa`, `silent`; effects scratch, boing, rimshot, bleat, cluck, oink, squish,
  bubble, rain, poof, thunder, coin, chalk. Pill icons `q`, `i`, `!` next to pin, clock and star.
- Music cue on a cut inside a line: put a number in `music.sections` (`{ "at": 13.82, "mood": "spa" }`), read
  from `voice.json` after voicing.

## Look
- Farm shots use the `day` look with a pastel sky and `S.bloom(0.16, 0.5, 0.96)`. The studio uses the `studio`
  look recoloured blue (top `#4b86b8`, horizon `#a8d2ef`, floor `#cfe5f3`), `S.bloom(0.1, 0.4, 0.98)` and
  `S.grade({ contrast: 1.08 })`. Default bloom on a white subject in a pale studio washes the whole frame out.
- Captions sit in the lower third: `"captions": { "maxWords": 3, "maxChars": 16, "y": 0.74 }`.
- Keep two subjects within about 1.2 m in 9:16 and check labels with `$TD check` (it flags labels outside the
  safe zone).

See `examples/whatif-sheep/` for a full piece.
