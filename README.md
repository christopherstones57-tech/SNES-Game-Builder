# SNES Game Builder — Zelda-style Adventure Maker

A complete browser-based game maker for top-down 16-bit action adventures. Everything runs in the browser with no build step or server: open `index.html` (or press **Run** in FreeMilk) and start building.

## What's inside

- **Build tab** — a huge 16×8 world map of editable sections (128 areas, each 16×12 blocks of 16×16 pixels, labelled A1–P8). Paint, flood-fill, erase or pick blocks, place the hero start, clue-giving NPCs, sword enemies, shooting enemies and bosses, rename areas, assign music per section and delete or create areas.
- **70 built-in blocks + 32 custom block slots** — ground, water & hazards, nature, structures and objects, rendered procedurally as 16×16 pixel tiles with beveled depth, cast tile shadows, soft sprite shadows and warm lighting/vignette in the playfield. Some animate (water, lava, poison, torches, crystals, campfires).
- **Block Studio** — design your own 16×16 blocks in 32 slots: name, four colours + transparency, brush/fill/eraser/mirror, starter templates, live in-level preview and behaviour switches (Solid, Hazard, Liquid, Animated). Saved blocks appear in the palette under **Custom**.
- **Sprites tab** — 16×16 pixel-grid sprite sheets: the hero (four directions), four enemy types and two bosses each have a hand-made 4-frame animation cycle. Bosses use the same 16×16 grid drawn at 2× size. All enemies fight with swords or projectiles and carry no shield.
- **SFX Studio** — 15 editable sound effects (sword swing/hit, shield block, hurts, shots, enemy/boss defeats, talk blip, pickup, map, menu, locked, boss roar). Each has waveform, pitch sweep, length and volume controls plus a Test button.
- **Music Studio** — a 3-channel tracker (Lead, Bass, Drums) with note ranges, waveforms, volume, tempo, 16/32-step patterns, and as many tunes as you need. Every section of the map can play a different tune.
- **Save Project So Far** — saves the whole project (sections, custom blocks, sprites settings, SFX, tunes, start point) to this device. The Project menu also offers JSON backup download, import, reloading the demo adventure and starting a fresh project. Work is also protected on page hide.
- **Export ROM (.sfc)** — builds a real 128 KB LoROM SNES ROM image with a valid header, checksum and 65816 boot code. It boots in SNES emulators/flash carts to a rendered attract screen of the starting area, and embeds the project JSON in banks 2–3. (The browser **Play Test** is the full interactive game.)
- **Play Test** — top-down action with sword swings, a raised shield that blocks attacks and shots from the front, tile collisions, NPC dialogue clues with pages, sword and shooter enemies with 4-frame animations, bosses with health bars, 3–9 hit settings, two phases and a Heart Container reward, pickups, drifting ambient motes, and an in-game **world map** covering all 128 areas (A–P × 1–8) that shows every area you have visited with averaged map thumbnails and boss/NPC markers.

## Controls

| Action | Keyboard | Touch | Gamepad (standard mapping) |
| --- | --- | --- | --- |
| Move | Arrow keys / WASD | Drag the on-screen D-pad | Left stick (analog) or D-pad |
| Sword / Talk | Z, J, Space or Enter | **A** button | **A** (bottom face button) |
| Shield (hold) | X, K or Shift | **B** button (hold) | **B**, **X**, bumpers or triggers |
| World map | M or Tab | **MAP** button | **Y**, Select or Start |
| Close map | M / Esc | **MAP** or **A** | **B** or **A** |
| Dialogue / retry | Z / A | **A** | **A** advances; **B** cancels dialogue |

Gamepads are detected automatically when a button is pressed in **Play Test**; the connected controller's name appears in the game top bar. The Windows desktop build uses the same WebView2 Gamepad API support as the browser version.

## Files

- `index.html` — app shell and tabs
- `css/style.css` — responsive retro UI
- `js/sprites.js` — 16×16 pixel sprites & 4-frame cycles
- `js/tiles.js` — built-in block library, custom block renderer, tile cache
- `js/data.js` — enemies/bosses/tunes/SFX defaults, demo adventure, project validation
- `js/audio.js` — Web Audio synth, SFX and music scheduler
- `js/rom.js` — SNES ROM builder (palette quantizer, tile packer, 65816 boot code, header/checksum)
- `js/game.js` — playable engine (combat, enemies, bosses, dialogue, map)
- `js/studio.js` — Block Studio, sprite gallery, SFX Studio, Music tracker
- `js/app.js` — level editor, saving, world map grid, inspector, project I/O

## Notes

- The exported `.sfc` is a bootable **static attract-screen cartridge** of the starting area with the full project embedded; gameplay and audio live in the browser Play Test. Everything is validated locally (header, checksum, VRAM/CGRAM upload and boot code logic).
- Saving uses this device's local storage. Use **Project → Download Backup (.json)** to keep an extra copy or move a project to another device.
