# Mobile rendering optimization — 2026-12-03

## Model simplification

Reduced primitive tessellation according to detail size while retaining flower/petal count, rug tuft count, stair steps, colors, UVs and smooth normals. Mounted torus geometry retains its original bounds so existing window placement saves round-trip exactly. Rebuilt 84 catalog previews.

- Default editable furniture: 454,084 → 139,658 triangles (69% reduction).
- One salon plant: 14,160 → 2,912; tufted rug: 31,936 → 5,408.
- Curved stairs: 26,976 → 8,316; straight stairs: 21,336 → 6,168.
- Mobile-sized first-level main-pass measurement: approximately 647,000 → 338,000 triangles. Draw calls remain about 630–645; this is geometry reduction, not a batching or real-phone FPS claim.

Model budget/UV/normal, editor, building, railing, wall, thumbnail, game-flow and island checks passed. Mobile-sized browser editing/save/screenshot checks passed without console errors; day rendering visually inspected. Existing documented localization/turtle issues are outside this change.

## Follow-up: remove delayed water reflections

Device feedback found throttled scene reflections visibly lagged. The lagoon now allocates no reflection target and performs zero mirror passes. Water uses a soft, daylight-aware sky sheen and broader, weaker highlights, preserving depth color, animated ripples, foam and underwater caustics. The historical reflection budget measurements below describe the previous version, not this follow-up. Island regression checks explicitly prohibit mirror rendering and reflection texture sampling; mobile-sized day/night browser checks and build pass. Actual device smoothness still needs confirmation.

Preserves scene assets, snow, water appearance, editing and gameplay. Changes:

- Reflection capped at 12 Hz while moving / 6 Hz while idle; editing helpers and underwater actors excluded from mirror pass. Shadow update state survives mirror rendering.
- Shared shadow map refreshed at most 12 Hz, immediately after edits; static map size retained.
- Cached caustic texture replaces per-pixel Voronoi search; land skips underwater shading.
- Ray wings animate in vertex shader with matching click geometry; distant marine bodies use lower detail with hysteresis. Navigation decisions are less frequent at distance while movement remains continuous.
- Dog/bird obstacle caches invalidate on edits. Editor helper updates skip unchanged state.
- 84 baked catalog thumbnails, async readback for custom variants, idle scheduling.
- Coarse-pointer adaptive render resolution (DPR 1.3–1.7, bounded by device DPR), hidden-tab pause, no preserved drawing buffer. Screenshot capture still renders on demand.

## Verification

Desktop Edge, mobile viewport 390×844: comparison over 90 main frames showed reflection passes 18→9 idle and 33→17 orbit; renderer CPU time approximately 5.33→4.08 ms idle and 6.77→4.82 ms orbit. This is not real-phone GPU/FPS measurement. Draw calls vary with animal motion and were not reduced by batching in this change.

Browser verification: all 84 PNGs decoded; selected objects update, saves preserved, async variant previews render, screenshot exports, GPU wing buffers remain static; no console/page errors. Portrait, landscape, desktop, day/night captures inspected. Build and performance, editor, building, camera, progression, settings, audio, wall, reflection, marine, island, dog and pigeon checks passed.

Known baseline failures: localization check reports 238 untranslated phrases (mostly bottle messages); randomized turtle travel check can fail slope/contact or movement assertions. Turtle failure was reproduced against the pre-change baseline. Turtle contact-cache experiment was reverted; no turtle behavior change ships here. These checks are not represented as passing. Real-device frame-rate/thermal testing remains required.
