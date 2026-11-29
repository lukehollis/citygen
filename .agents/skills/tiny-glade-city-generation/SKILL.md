---
name: tiny-glade-city-generation
description: Generate complete, historically researched Tiny Glade-style procedural cities with dense connected districts, varied vernacular buildings, typed ground surfaces, streamed masonry relief, and ecological countryside. Use when creating or modifying procedural towns, cities, districts, streets, urban buildings, terrain, fields, or city props.
---

# Tiny Glade Procedural City Generation

Build a connected inhabited place, not isolated asset previews. Apply the other Tiny Glade Studio skills for architecture, shaders, foliage, fauna, and historical research.

## Hard visual rules

- Buildings form contiguous blocks, shared frontages, courts, alleys, and squares. Do not place repeated standalone boxes on universal green ground.
- Vary massing before surface detail: interlocking wings, stepped attics, courtyards, lightwells, terraces, and supported roof-height changes.
- Ground is constructed differently by use: packed earth, gravel, basalt, cobbles, flagstones, planted soil, cultivated ground, and riverbanks must not be interchangeable tints. Packed earth is the urban default; reserve continuous paving for plazas, markets, thresholds, drains, and heavily trafficked streets.
- Add irregular raised masonry, edge wear, drains, curbs, and planted seams where people walk. Avoid checkerboards, unmodulated black road ribbons, rectangular yard pads, and uniform high-frequency noise. Use irregular compacted-earth courts and feathered transitions unless a physical curb justifies a hard edge.
- Concentrate vegetation in broken wall-foot, curb, corner, and tree-base clusters. Suppress planting in door approaches, plaza centers, and traffic desire lines; never distribute isolated tufts uniformly.
- Concentrate detail at paths, entrances, masonry bases, roof edges, markets, and intersections. Preserve quiet areas around focal monuments.
- Outside the walls, mix terrain-following farms, woods, scrub, groves, tracks, and settlements by slope, water, access, and soil suitability. Never use a uniform farm grid as the whole landscape.

## Shared implementation contracts

- Use `CityPlan`, `DistrictCtx`, `Ground`, `StreetLine`, `Solid`, and the Central Art DB registries as the source of truth. Do not create a parallel placement coordinate system.
- `src/art-db/quality/romanVernacularQuality.ts` validates actual emitted Roman/Byzantine geometry. Call `assertRomanVernacularQuality` on complete matched outputs and fix the generator when it fails; never weaken the gate to make a case pass.
- `GroundSurface` and `GroundCover` in `src/worlds/cities/engine/land.ts` carry surface types and lifetimes independently of palette. Preserve both lifetime layers.
- `groundReliefForChunk` in `src/worlds/cities/engine/groundRelief.ts` creates clipped, irregular raised stones only inside a bounded focus-centered patch of the chunk being meshed. Keep large-area relief out of the initial citywide allocation, use the typed `GroundMesh` cover and current year, and deduplicate street quads against typed surfaces.
- `placeProps` in `src/worlds/cities/engine/props.ts` places historical assets with terrain, obstacle, date, and spacing checks. Reuse Art DB dimensions and date spans; do not substitute modern props or unrelated research hits.

## Detail streaming

- Structural near geometry and simplified far geometry remain separate.
- Store raw `detailSolids` by chunk and build their GPU mesh only when the camera enters the close-detail range. Filter both architectural solids and paving to the immediate focus area rather than meshing an entire 360 m chunk.
- Build at most one architectural and one ground detail chunk per frame. Cache by a quantized focus key, rebuild when the focus or historical surface year changes, and hide distant detail.
- Include the city material and depth material, dispose replaced geometry immediately, and dispose every remaining geometry on era teardown. Never allocate every close-up façade, shutter, or paving stone across the entire city at startup.
- Cull buildings and trees using camera-to-focus distance as well as camera altitude; low oblique cameras must not cut off the city.

## Landscape ecology

Generate in nested scales: regional relief and watersheds, coherent woodland/cultivation regions, catchments and roads, irregular parcels, then verges and individual plants. Do not choose each holding independently or give adjacent parcels contrasting colors; that creates a checkerboard. Use broad smooth landforms with terrain-following foundations. Put woods and dense riparian growth on suitable slopes, wet hollows, and banks; put worked fields on accessible gentle land; interleave scrub and groves instead of assigning every parcel the same visual weight. Warp boundaries at low frequency, vary holding sizes, and leave gates and usable tracks through enclosures.

## Verification loop

1. Run historical autoresearch before adding new period assets or placement rules. Inspect the dossier and comparanda images, and reject irrelevant results explicitly.
2. Run `pnpm exec tsc --noEmit` and `pnpm exec eslint . --max-warnings=0`.
3. Generate the real city twice and check deterministic output, finite geometry, grounded structures, and populated active districts.
4. Inspect a clear whole-city overview, an oblique horizon view, and ordinary streets at close range. Compare with `docs/screenshot.png`, official Tiny Glade screenshots, and the user's city references.
5. Confirm all buildings remain visible from above, no terrain seam or cloud layer hides the city, and ordinary ground/façades retain actual physical detail up close.
6. Run `pnpm build` after the final changes. Do not accept a scene merely because it compiles or loads.
