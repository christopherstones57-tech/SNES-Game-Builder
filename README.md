# SNES Game Builder — Zelda-style Adventure Maker

A complete browser-based game maker for top-down 16-bit action adventures. Everything runs in the browser with no build step or server: open `index.html` (or press **Run** in FreeMilk) and start building.

## What's inside

- **Build tab** — a huge 16×8 world map of editable sections (128 areas, each 16×12 blocks of 16×16 pixels, labelled A1–P8). Paint, flood-fill, erase or pick blocks, place the hero start, clue-giving NPCs, shopkeepers, shop stalls, rupee pickups, sword enemies, shooting enemies, cave bats, armored knights and bosses, rename areas, assign music per section and delete or create areas.
- **81 built-in blocks + 32 custom block slots** — ground, water & hazards, nature, structures and objects, including red, blue, green and yellow locked doors, an ornate Boss Door, matching drawbridge gates, a breakable Cracked Wall and a slippery Slick Ice floor, rendered procedurally as 16×16 pixel tiles with beveled depth, cast tile shadows, soft sprite shadows and warm lighting/vignette in the playfield. Some animate (water, lava, poison, torches, crystals, campfires, glinting ice).
- **Block Studio** — design your own 16×16 blocks in 32 slots: name, four colours + transparency, brush/fill/eraser/mirror, starter templates, live in-level preview and behaviour switches (Solid, Hazard, Liquid, Animated). Saved blocks appear in the palette under **Custom**.
- **Sprites tab** — 16×16 pixel-grid sprite sheets: the hero (four directions), six enemy types and two bosses each have a hand-made 4-frame animation cycle. Bosses use the same 16×16 grid drawn at 2× size. Most enemies fight with swords or projectiles and carry no shield; the armored knight blocks sword hits from the front with a raised shield, and the cave bat flies in erratic zig-zags.
- **SFX Studio** — 38 editable sound effects (sword swing/hit, sword beam, shield block, armor shield clang, hurts, shots, enemy/boss defeats, bat screech, knight armor break, bomb blast, arena gate lock/unlock, boss door unlock, chest open, warp stairs, talk blip, pickup, map, menu, locked, boss roar, fireball cast/hit, mana refill, bow shot, arrow hit, boomerang throw/hit, axe chop, pickaxe break, switch click, rupee pickup, pot smash, shop buy). Each has waveform, pitch sweep, length and volume controls plus a Test button.
- **Music Studio** — a 3-channel tracker (Lead, Bass, Drums) with note ranges, waveforms, volume, tempo, 16/32-step patterns, and as many tunes as you need. Every section of the map can play a different tune.
- **Save Project So Far** — saves the whole project (sections, custom blocks, sprites settings, SFX, tunes, start point) to this device. The Project menu also offers JSON backup download, import, reloading the demo adventure and starting a fresh project. Work is also protected on page hide. The adventure run in **Play Test** also autosaves to this device on room changes, key pickups, door unlocks, boss defeats and when leaving Play Test, so **Continue** on the title screen restores the same room, health, items, keys, switches, cleared tiles, heart pieces and map progress after reloading the page; starting a new adventure or completing the game clears the saved run.
- **Export ROM (.sfc)** — builds a real 128 KB LoROM SNES ROM image with a valid header, checksum and 65816 game code, using all eight SNES background palettes for rich 128-colour graphics. It boots in SNES emulators/flash carts to your starting area as a playable room — walk the hero around with the D-pad or arrow keys, with solid blocks from your project blocking the way, and press Start to return to the starting point — and embeds the project JSON in banks 2–3. The export dialog also offers a direct download link. (The browser **Play Test** is the full interactive game.)
- **Play Test** — top-down action with sword swings that launch a short-range sword beam when the hero is at full health, a raised shield that blocks attacks and shots from the front, tile collisions including slippery Slick Ice floors, NPC dialogue clues with pages, sword, shooter, cave bat and armored knight enemies with 4-frame animations, bosses with health bars, 3–9 hit settings, two phases, a Heart Container reward and sealable boss arenas with gate barriers, dark sections lit by the hero's soft light pool plus glowing torches, campfires and crystals, and a collectible Lantern that widens the hero's light for the run, per-section Rain and Snow weather that falls across the playfield without affecting gameplay, placeable Treasure Chests that open to grant rupee, heart, mana or chosen inventory item rewards and stay open across rooms for the run, placeable Warp Stairs that fade to a chosen built area while respecting visited areas, defeated bosses and arena seals, pickups, collectible coloured keys and matching locked doors, plus a collectible Boss Key for an ornate Boss Door (keys are shown on the HUD keyring), a collectible Magic Fireball spell with a HUD mana bar and Mana Potion refills (F / gamepad Y / FIRE button), a four-slot inventory (1–4 / Q E / LB RB, use with C / ITEM / X) carrying a watering can, apples and puzzle items — fill the can at a water spring, water an apple sapling to grow an apple tree, collect its apple and eat it to restore a heart — plus collectible Bow & Arrow and Boomerang weapons that occupy inventory slots and are used with the selected-item action, and an Axe for chopping tree or pine tiles down to grass and a Pickaxe for breaking boulder tiles into ground, plus a Bomb that bursts to damage enemies and bosses, smash pots and shatter Cracked Wall blocks into open ground (cleared obstacles stay open across rooms for the run), plus colour-channel switches that are triggered by the sword, arrows or fireballs to open and close matching coloured drawbridge gates, pushable Stone Blocks and coloured Pressure Plates that hold matching drawbridges open while a block rests on them, four collectible Heart Pieces that combine into a Heart Container for an extra maximum heart with a HUD 0/4 counter, collectible green/blue/red rupees from placeable editor pickups, defeated enemies and breakable pots (sword, arrows or fireballs smash pots) with a HUD rupee purse, placeable shop stalls and Shopkeeper NPCs that open a village shop selling hearts, a key, a mana potion and a map charm for rupees (the map charm reveals every built area on the world map), a quest journal (J / Journal button / gamepad Select) that records NPC clues as they are spoken, keys found, items held and opened doors for the run, a quest-complete ending screen after every boss in the project is defeated — with a brief celebration, a starry view of the last area, run statistics and Play Again / Back to Builder that takes priority over the title screen until a new adventure starts — drifting ambient motes, crisp bitmap HUD and map text with detailed pixel hearts, and an in-game **world map** covering all 128 areas (A–P × 1–8) that shows every area you have visited with averaged map thumbnails and boss/NPC markers. A small playfield **HUD mini-map** in the top-left shows the current room and visited neighbours with the hero marked and locked doors or open bridges indicated; the **Map** button in the top bar cycles it between small, large and off.

## Controls

| Action | Keyboard | Touch | Gamepad (standard mapping) |
| --- | --- | --- | --- |
| Move | Arrow keys / WASD | Drag the on-screen D-pad | Left stick (analog) or D-pad |
| Sword / Talk | Z, Space or Enter | **A** button | **A** (bottom face button) |
| Shield (hold) | X, K or Shift | **B** button (hold) | **B**, **X**, bumpers or triggers |
| World map | M or Tab | **MAP** button | **Start** |
| Fireball | F | **FIRE** button | **Y** |
| Inventory slot | 1–4, or Q / E to cycle | Tap a slot | **LB** / **RB** to cycle |
| Use item | C | **ITEM** button | **X** |
| Quest journal | J | **Journal** button | **Select** (Back) |
| Close map | M / Esc | **MAP** or **A** | **B** or **A** |
| Dialogue / retry | Z / A | **A** | **A** advances; **B** cancels dialogue |
| Village shop | ↑ / ↓ select, Enter buy, Esc leave | Tap a ware, then **Buy** / **Leave** | D-pad select, **A** buy, **B** leave |

Gamepads are detected automatically when a button is pressed in **Play Test**; the connected controller's name appears in the game top bar. The Windows desktop build uses the same WebView2 Gamepad API support as the browser version.

Opening **Play Test** shows a title screen over a dimmed, slowly drifting view of the starting area, with a pixel-art crest built from the project's tiles and hero sprite. **New Adventure** starts a fresh run from the selected test room, **Continue** resumes an adventure already in progress (including its room, items and map), and **Back to Builder** returns to the editor. The title screen appears again the next time Play Test is opened. Use Up/Down and Enter (or a gamepad D-pad and **A**) to choose, and Esc or gamepad **B** to go back.

## Files

- `index.html` — app shell and tabs
- `css/style.css` — responsive retro UI
- `js/sprites.js` — 16×16 pixel sprites & 4-frame cycles
- `js/tiles.js` — built-in block library, custom block renderer, tile cache
- `js/data.js` — enemies/bosses/tunes/SFX defaults, demo adventure, project validation
- `js/audio.js` — Web Audio synth, SFX and music scheduler
- `js/rom.js` — SNES ROM builder (palette quantizer, tile packer, playable 65816 game code, header/checksum)
- `js/game.js` — playable engine (combat, enemies, bosses, dialogue, map)
- `js/studio.js` — Block Studio, sprite gallery, SFX Studio, Music tracker
- `js/app.js` — level editor, saving, world map grid, inspector, project I/O

## Notes

- The exported `.sfc` is a bootable **playable starting-area cartridge** (D-pad / arrow keys move the hero with solid-block collision, Start resets to the start point, eight background palettes for up to 128 colours) with the full project embedded; full gameplay and audio live in the browser Play Test. Everything is validated locally (header, checksum, palettes, VRAM/CGRAM/OAM upload and game code logic).
- Saving uses this device's local storage. Use **Project → Download Backup (.json)** to keep an extra copy or move a project to another device.
