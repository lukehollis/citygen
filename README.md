# CityGen — Villa Rustica in Silva

![Villa Rustica in Silva](./docs/screenshot.png)

A sunlit 3D Roman woodland *villa rustica* diorama crafted with **Blender 5.0 procedural BMesh masonry** and a custom **Three.js + Next.js** painterly shader and post-processing engine inspired by *Tiny Glade*.

## Highlights

- **Procedural 3D Masonry & Terracotta (`blender/`, `public/models/`):** Individual beveled stone quoins, radial *porta* arch voussoirs, Voronoi courtyard cobblestones, *tegulae et imbrices* clay roof tiles, Tuscan *porticus* columns, sunken *dolia*, and tapered conical *turris* wedges exported with custom `_tg_detail` vertex attributes for seamless per-block quarry variation and bevel edge wear.
- **Painterly Multi-Scale Shaders (`src/scene/`):** Procedural multi-rock mineral grain and limewash plaster surfaces, spherical-normal gouache tree crowns, 3D surface-hugging climbing ivy rosettes, traveling FBM wind-swept meadow grass and lavender spikes, and calm cerulean-jade meniscus water.
- **Diorama Post-Processing & Dynamic Sky (`src/scene/postprocessing.ts`, `src/scene/skyAndLighting.ts`):** Dedicated `RGBA16F` render pipeline with foliage-safe warm-plum screen-space contact AO, miniature tilt-shift depth-of-field, subtle bloom, and interactive **Morning**, **Midday**, **Sunset**, and **Dusk** atmosphere presets with twinkling stars and warm lantern point lights.
- **Interactive & Accessible HUD (`src/components/RomanGladeApp.tsx`):** Curated camera viewpoints (*Clearing*, *Porta*, *Portico*, *Turris*, *Diorama*), native HTML Popover panels for sun compass, woodland breeze, and tilt-shift focus, historical Campanian comparanda notes, animation freeze, and instant JPEG snapshot capture.

## Getting Started

Install dependencies and launch the development server with `pnpm`:

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser to explore the glade.

### Production Build

```bash
pnpm build
pnpm start
```

## Project Structure

```text
├── .agents/skills/tiny-glade-environments/  # Reusable Blender MCP + Three.js diorama skill & mesh kit
├── blender/roman_villa.blend                # Source Blender 5.0 procedural Roman villa scene
├── docs/screenshot.png                      # Rendered WebGL viewport screenshot
├── public/models/                           # Exported roman_villa.glb & villa_anchors.json
└── src/
    ├── app/                                 # Next.js App Router entry & styling
    ├── components/RomanGladeApp.tsx         # Interactive WebGL viewport, camera/time presets & HUD
    └── scene/                               # Custom GLSL surface, foliage, sky, water & post-FX modules
```
