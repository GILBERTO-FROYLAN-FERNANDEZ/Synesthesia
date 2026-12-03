# Library and presets

Library has two views. **My Projects** searches saved compositions, movement signatures
(the Motion Clips filter), and albums. Album tracks stay inside their album. **Presets**
searches reusable settings, with Built-in and My Presets filters. New Project opens the
movement source chooser. Library actions contains project import, full backup/restore,
getting started, and the Guide. Existing project actions remain on each card.

The seven built-in presets originate from the `preset-library` branch at `4797fe3`.
They appear in Library and the preset pickers in Perform and Studio. Built-ins are read
only; Save a copy to My Presets creates an independently editable record. Signature Study
is a motion diagnostic, rather than an expressive material.

Preset cards support `.sppreset.json` export; Import preset file adds a new personal
preset after validating its format, version, material properties and control values.
Files use `sp-motion-preset`, version 1. Current material audio, movement strength,
volume and sensitivity are retained, as are Katie's original sound-grid settings.

The redesigned Perform and Studio use material audio. Katie's grid presets apply visual
settings and sensitivity, and retain the grid in storage, exports and backups. They do
not play grid audio in these screens; the interface states this limitation. Importing
a preset does not include a movement recording or create a composition.

Validation: `npm run lint`; `npx vitest run tests/unit/preset-files-integration.test.ts`;
`npx playwright test tests/e2e/library-workspace.spec.ts tests/e2e/presets-integration.spec.ts`.
Browser tests cover real saved projects, search/filter, reopening, built-in copy, preset
file exchange, applying settings, backup/restore and a narrow screen overflow check.
