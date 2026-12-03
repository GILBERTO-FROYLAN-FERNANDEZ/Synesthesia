# Motion presets and the Preset Library

A **motion preset** is everything Live Motion needs to sound and look a certain way: the
visual (medium, mapping, properties), the sound grid (zones, play mode, tone, scale, lowest
note, volume, response) and the sensitivity. It's one JSON object, the same everywhere:

```json
{
  "format": "sp-motion-preset",
  "version": 1,
  "name": "Rain Ripples",
  "settings": {
    "visual": { "mapping": "ripples", "materialId": "water", "materialVersion": 2, "properties": { "hue": 0.55 } },
    "soundGrid": { "size": 3, "mode": "strike", "voice": "glass", "scale": "pentatonic", "root": 60, "volume": 0.7, "response": 0.65 },
    "sensitivity": 0.6
  }
}
```

| Where | What | Code |
|---|---|---|
| **My Presets** (Katie) | Presets a person saves in Live Motion, kept in the browser's library database, one record per preset | `src/library/motionPresets.ts`, `MotionPresetsPanel.tsx`, `MyPresetsSection.tsx` |
| **Preset Library** (built in) | Starter presets bundled with the app, offered in the Library and in Live Motion's picker | `src/library/presetLibrary.json`, `presetLibrary.ts`, `PresetLibrarySection.tsx` |
| **Preset files** | `.sppreset.json`: one preset, exported from My Presets or the Preset Library, imported into My Presets | `src/library/presetFile.ts`, `presetActions.ts` |

`soundGrid` uses the sound grid's own names (`src/live/soundGrid`): `size` indexes 2 × 2,
3 × 3, 4 × 3, 4 × 4; `mode` is `hold` / `strike` / `both`; `voice` is `glass` / `reed` /
`bell`; `root` is a MIDI note (48 = C3).

## What people can do

- **Library → Preset Library:** open a preset in Live Motion (`/studio/preset/library:<id>`),
  **Save to My Presets** (a personal copy to change and rename), **Export file**, and
  **Import preset file** (adds to My Presets).
- **Library → My Presets:** Katie's cards, plus **Export file**.
- **Live Motion → My Presets:** the picker lists *My Presets* and *Preset Library* in two
  groups; Apply loads either.

## Adding a preset to the Preset Library

1. Set it up in Live Motion, save it, and choose **Export file** on its card in the Library.
2. Add an entry to `presets` in `src/library/presetLibrary.json`: a unique `id`
   (kebab-case), a one-sentence `description`, and the file's contents as `preset`.
   Visual `properties` can be left `{}` to use the medium's defaults.
3. Run `npm test`: `tests/unit/preset-library.test.ts` checks every entry loads, uses an
   installed medium, and has a unique id and name.

## Checking untrusted presets

Imported files and bundled entries go through `presetFromJson`: wrong format → "This file
isn't a Synesthesia preset"; a newer `version` is refused; a missing medium is damaged.
Missing or out-of-range sound grid values fall back to the defaults, so presets saved before
a setting existed still open. Bundled entries take the medium's current version and fill in
any property they leave out.
