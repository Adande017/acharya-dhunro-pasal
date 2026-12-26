# Dhungro Pasal — 3D Assets & Blender Workshop Pipeline (`3d/`)

This directory stores the 3D assets, Blender 5.3 production files, procedural build scripts, and preview renders for **Acharya Dhungro Pasal** (corn puff / `dhungro` extruder & authentic Nepali workshop animation).

> **Note:** Website integration (`src/`) is intentionally untouched for now. These 3D scenes and GLB/STEP source assets are organized here so they can be exported to WebGL/Three.js or rendered into hero product videos for the website later.

## Directory Layout

- `3d/corn_puff_extruder/dhungro_extruder_master.blend` — Complete Blender 5.3 Cycles scene (textures packed) with:
  - 3-layer metallic paint extruder (blue frame, green hopper with red-knob metering gate, red flywheel, charcoal motor, CNC machined steel & heat-patina die nozzle) + subtle corn-flour dust
  - Physics-accurate `4.3636:1` motor-pulley → V-belt → flywheel/auger drive ratio
  - Crushed golden maize pouring into the hopper under `9.81 m/s²` gravity
  - Flexible catenary-sagging butter-yellow hollow `dhungro` corn puff pipe extruding continuously + subtle backlit steam
  - Seamless CC0 MakeHuman anatomical operator seated at `1.50 m` wearing draped Nepali kurta, trousers, and orange (left) & black (right) heat gloves, snapping `~48 cm` pipes cleanly into a dark-blue tub (`baata`)
  - Sunlit Nepali workshop room (weathered plaster walls, floral curtained window, concrete floor + woven `gundri` mat, 50 kg woven `bora` maize sacks, blue maize supply tub + scoop, green nozzle scrap tub, glowing LED digital weighing scale, crinkled green polythene packing sack, wall motor starter switchbox & cable)
  - Single clean DSLR camera (`CAM_Hero_3Q`, 40mm f/4.5 DOF, AgX Medium High Contrast, Cycles GPU OptiX)
- `3d/corn_puff_extruder/previews/` — Rendered HD action keyframe previews (`f024` extruding, `f034` snapping, `f041` dropping into tub)
- `3d/corn_puff_extruder/source/` — Original CAD & reference assets (`corn_puff_extruder.glb`, `corn_puff_extruder.step`, `corn_puff_extruder.py`, `makehuman_base.obj`, reference PNGs)
- `3d/scripts/build_dhungro_workshop_master.py` — Deterministic headless Blender 5.3 builder script to rebuild or tweak the entire scene from scratch
- `3d/scripts/restore_blender_env.ps1` — One-command setup script for any new Windows PC to restore all Antigravity global skills (from `.agents/skills/`) and verify Blender 5.3 + MCP addons

## Opening & Playing the Animation in Blender 5.3

1. Open `3d/corn_puff_extruder/dhungro_extruder_master.blend` in **Blender 5.3+**.
2. Press **`Numpad 0`** for `CAM_Hero_3Q` (only 1 camera in scene).
3. Switch viewport shading to **Material Preview** (or **Rendered** for Cycles GPU).
4. Press **`Spacebar`** to play the looping `192`-frame (`8.0 s` @ `24 fps`) production cycle.

## Portable Antigravity Skills (Zero Reinstall on Another PC)

All 30+ Blender & Awesome-Blender Antigravity skills are committed directly inside `.agents/skills/` at the repository root.
- **Automatic:** When you clone this repo and open it as your workspace in Antigravity on any other computer, Antigravity automatically discovers every skill in `.agents/skills/`.
- **Optional Global Sync:** Run `.\3d\scripts\restore_blender_env.ps1` in PowerShell to also copy all skills into `%USERPROFILE%\.gemini\config\skills\` so they are available across all projects on that machine.
