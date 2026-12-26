/* SNES Game Builder — game data, default tunes/SFX, demo adventure and project helpers */
(function () {
  'use strict';
  const SGB = window.SGB = window.SGB || {};

  const CONST = {
    TILE: 16, COLS: 16, ROWS: 12,
    VIEW_W: 256, VIEW_H: 192, HUD_H: 32,
    SCREEN_W: 256, SCREEN_H: 224,
    WORLD_COLS: 16, WORLD_ROWS: 8,
    SLOT_COUNT: 32
  };
  SGB.CONST = CONST;

  const secKey = (cx, cy) => cx + ',' + cy;
  const coordLabel = (cx, cy) => String.fromCharCode(65 + cx) + (cy + 1);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ------------------------------------------------------------- enemies */
  const ENEMIES = {
    stalfos: {
      id: 'stalfos', name: 'Stalfos Raider', category: 'sword', hp: 2, speed: 0.52, damage: 1,
      attackRange: 22, windup: 0.34, active: 0.14, cooldown: 1.05, aggro: 165,
      desc: 'Skeleton swordsman. Closes in and swings a blade — no shield.'
    },
    moblin: {
      id: 'moblin', name: 'Moblin Brute', category: 'sword', hp: 3, speed: 0.64, damage: 1,
      attackRange: 24, windup: 0.28, active: 0.15, cooldown: 0.95, aggro: 180,
      desc: 'Armoured brute with a heavy cleaver. Faster and tougher than a Stalfos.'
    },
    octorok: {
      id: 'octorok', name: 'Octorok Sniper', category: 'shooter', hp: 2, speed: 0.36, damage: 1,
      shootCooldown: 1.85, shotSpeed: 1.5, keepDist: 72, aggro: 185, windup: 0.26,
      desc: 'Keeps its distance and spits rocks. Raise the shield to bounce shots back.'
    },
    wizzrobe: {
      id: 'wizzrobe', name: 'Wizzrobe Adept', category: 'shooter', hp: 2, speed: 0.4, damage: 1,
      shootCooldown: 1.5, shotSpeed: 1.8, keepDist: 86, aggro: 195, windup: 0.3,
      desc: 'Floating mage that fires fast magic orbs. No shield — strike between casts.'
    },
    bat: {
      id: 'bat', name: 'Cave Bat', category: 'flyer', hp: 2, speed: 0.84, damage: 1, aggro: 240,
      ignoresHazards: true,
      desc: 'Cave bat. Flies in erratic zig-zag patterns, ignores floor hazards and dives at the hero.'
    },
    armoredknight: {
      id: 'armoredknight', name: 'Armored Knight', category: 'sword', hp: 3, hpRange: [3, 4], speed: 0.46, damage: 1,
      attackRange: 22, windup: 0.4, active: 0.16, cooldown: 1.15, aggro: 195, frontShield: true,
      desc: 'Shield-bearing knight. Blocks sword hits from the front — attack from behind, or use fireballs, arrows or the boomerang. Armor takes 3–4 hits.'
    }
  };

  const BOSSES = {
    ironknight: {
      id: 'ironknight', name: 'Iron Knight', category: 'sword', hp: 5, speed: 0.52, damage: 1, scale: 2,
      attackRange: 40, windup: 0.42, active: 0.2, cooldown: 1.15, aggro: 400, dashCooldown: 3.2,
      desc: 'Armoured boss with a greatsword. Takes 5+ sword hits; charges across the room and sweeps his blade.'
    },
    emberwarlock: {
      id: 'emberwarlock', name: 'Ember Warlock', category: 'shooter', hp: 6, speed: 0.34, damage: 1, scale: 2,
      shootCooldown: 1.55, shotSpeed: 1.55, keepDist: 96, aggro: 400, fan: 3, windup: 0.35,
      desc: 'Crowned fire mage. Takes 6+ sword hits; hurls fans of fireballs and quickens as his health drops.'
    }
  };

  const NPC_STYLES = [
    { id: 'elder', name: 'Village Elder' },
    { id: 'child', name: 'Curious Kid' },
    { id: 'scholar', name: 'Royal Scholar' },
    { id: 'guard', name: 'Shrine Guard' },
    { id: 'shopkeeper', name: 'Shopkeeper' }
  ];

  /* Coloured keys and their matching locked doors */
  const KEYS = {
    red: { id: 'red', name: 'Red Key', color: '#e0473f', light: '#ff9a8a', dark: '#7a1c1c', door: 'door_red' },
    blue: { id: 'blue', name: 'Blue Key', color: '#3f7ee8', light: '#9cc2ff', dark: '#1c3a82', door: 'door_blue' },
    green: { id: 'green', name: 'Green Key', color: '#3fbf68', light: '#9af5b2', dark: '#1a6b36', door: 'door_green' },
    yellow: { id: 'yellow', name: 'Yellow Key', color: '#f0c43a', light: '#fff29a', dark: '#8a6512', door: 'door_yellow' }
  };
  const KEY_ORDER = ['red', 'blue', 'green', 'yellow'];
  /* Collectible rupee denominations */
  const RUPEE_KINDS = {
    green: { id: 'green', name: 'Green Rupee', value: 1, color: '#3fbf68', light: '#b8ffd0', dark: '#1a6b36' },
    blue: { id: 'blue', name: 'Blue Rupee', value: 5, color: '#3f7ee8', light: '#aad4ff', dark: '#1c3a82' },
    red: { id: 'red', name: 'Red Rupee', value: 20, color: '#e0473f', light: '#ffb0a6', dark: '#7a1c1c' }
  };
  const RUPEE_ORDER = ['green', 'blue', 'red'];
  const MANA_MAX = 6;
  const FIREBALL_CHARGES = 3;
  const INV_SLOTS = 4;
  const CHEST_REWARDS = ['rupees', 'heart', 'mana', 'wateringcan', 'bow', 'boomerang', 'axe', 'pickaxe', 'bomb'];

  /* --------------------------------------------------------------- sound */
  const SFX_DEFAULTS = [
    { id: 'sword_swing', name: 'Sword Swing', wave: 'square', f1: 900, f2: 240, dur: 110, vol: 0.28 },
    { id: 'sword_hit', name: 'Sword Hit', wave: 'noise', f1: 1800, f2: 500, dur: 90, vol: 0.42 },
    { id: 'shield_block', name: 'Shield Block', wave: 'triangle', f1: 1500, f2: 520, dur: 130, vol: 0.4 },
    { id: 'hurt', name: 'Hero Hurt', wave: 'sawtooth', f1: 340, f2: 90, dur: 260, vol: 0.42 },
    { id: 'enemy_hit', name: 'Enemy Hit', wave: 'square', f1: 520, f2: 170, dur: 95, vol: 0.32 },
    { id: 'enemy_shot', name: 'Enemy Shot', wave: 'triangle', f1: 760, f2: 420, dur: 140, vol: 0.28 },
    { id: 'enemy_die', name: 'Enemy Defeated', wave: 'square', f1: 440, f2: 65, dur: 260, vol: 0.36 },
    { id: 'boss_hit', name: 'Boss Hit', wave: 'sawtooth', f1: 280, f2: 130, dur: 170, vol: 0.46 },
    { id: 'boss_die', name: 'Boss Defeated', wave: 'sawtooth', f1: 380, f2: 40, dur: 950, vol: 0.5 },
    { id: 'boss_roar', name: 'Boss Appears', wave: 'sawtooth', f1: 110, f2: 55, dur: 520, vol: 0.4 },
    { id: 'talk', name: 'Talk Blip', wave: 'square', f1: 640, f2: 760, dur: 55, vol: 0.2 },
    { id: 'pickup', name: 'Heart Pickup', wave: 'square', f1: 880, f2: 1320, dur: 140, vol: 0.3 },
    { id: 'map_open', name: 'Map Open', wave: 'triangle', f1: 500, f2: 920, dur: 150, vol: 0.26 },
    { id: 'menu', name: 'Menu Click', wave: 'square', f1: 420, f2: 520, dur: 50, vol: 0.18 },
    { id: 'locked', name: 'Locked / Denied', wave: 'square', f1: 180, f2: 120, dur: 150, vol: 0.32 },
    { id: 'fireball_cast', name: 'Fireball Cast', wave: 'sawtooth', f1: 260, f2: 920, dur: 190, vol: 0.34 },
    { id: 'fireball_hit', name: 'Fireball Hit', wave: 'noise', f1: 1300, f2: 220, dur: 170, vol: 0.44 },
    { id: 'mana_refill', name: 'Mana Refill', wave: 'triangle', f1: 620, f2: 1320, dur: 230, vol: 0.34 },
    { id: 'bow_shoot', name: 'Bow Shot', wave: 'sawtooth', f1: 940, f2: 320, dur: 95, vol: 0.32 },
    { id: 'arrow_hit', name: 'Arrow Hit', wave: 'noise', f1: 1500, f2: 420, dur: 85, vol: 0.36 },
    { id: 'boomerang_throw', name: 'Boomerang Throw', wave: 'triangle', f1: 420, f2: 880, dur: 170, vol: 0.3 },
    { id: 'boomerang_hit', name: 'Boomerang Hit', wave: 'square', f1: 720, f2: 280, dur: 110, vol: 0.34 },
    { id: 'chop', name: 'Axe Chop', wave: 'sawtooth', f1: 460, f2: 110, dur: 150, vol: 0.4 },
    { id: 'rock_break', name: 'Pickaxe Break', wave: 'noise', f1: 1100, f2: 180, dur: 190, vol: 0.44 },
    { id: 'switch_click', name: 'Switch Click', wave: 'square', f1: 640, f2: 300, dur: 90, vol: 0.34 },
    { id: 'rupee', name: 'Rupee Pickup', wave: 'square', f1: 1040, f2: 1560, dur: 120, vol: 0.28 },
    { id: 'pot_break', name: 'Pot Smash', wave: 'noise', f1: 900, f2: 220, dur: 160, vol: 0.4 },
    { id: 'buy', name: 'Shop Buy', wave: 'triangle', f1: 620, f2: 1180, dur: 180, vol: 0.34 },
    { id: 'armor_block', name: 'Armor Shield Clang', wave: 'triangle', f1: 1180, f2: 420, dur: 110, vol: 0.36 },
    { id: 'bat_die', name: 'Bat Screech', wave: 'sawtooth', f1: 1300, f2: 380, dur: 230, vol: 0.32 },
    { id: 'knight_die', name: 'Knight Armor Break', wave: 'noise', f1: 760, f2: 140, dur: 360, vol: 0.45 },
    { id: 'bomb_boom', name: 'Bomb Blast', wave: 'noise', f1: 260, f2: 42, dur: 470, vol: 0.52 },
    { id: 'sword_beam', name: 'Sword Beam', wave: 'triangle', f1: 1280, f2: 2080, dur: 190, vol: 0.3 },
    { id: 'arena_lock', name: 'Arena Gate Lock', wave: 'square', f1: 240, f2: 64, dur: 340, vol: 0.46 },
    { id: 'arena_unlock', name: 'Arena Gate Unlock', wave: 'triangle', f1: 220, f2: 880, dur: 360, vol: 0.4 },
    { id: 'boss_unlock', name: 'Boss Door Unlock', wave: 'triangle', f1: 180, f2: 640, dur: 430, vol: 0.44 },
    { id: 'chest_open', name: 'Chest Open', wave: 'triangle', f1: 220, f2: 860, dur: 380, vol: 0.42 },
    { id: 'warp', name: 'Warp Stairs', wave: 'triangle', f1: 260, f2: 1320, dur: 480, vol: 0.42 }
  ];

  /* ---------------------------------------------------------------- music */
  function notes(str, steps) {
    const out = str.replace(/\|/g, ' ').trim().split(/\s+/).map((t) => (t === '.' || t === '-' ? null : t));
    while (out.length < steps) out.push(null);
    return out.slice(0, steps);
  }
  function track(wave, volume, str, steps) {
    return { wave, volume, notes: notes(str, steps) };
  }
  function tune(id, name, bpm, steps, lead, bass, drums) {
    return { id, name, bpm, steps, channels: [lead, bass, drums] };
  }

  function defaultTunes() {
    const t = [];
    // 1. Overworld Adventure — 32 steps
    t.push(tune('overworld', 'Overworld Adventure', 132, 32,
      track('pulse', 0.7, 'E5 . G5 . A5 . G5 . E5 . D5 . C5 . D5 . | E5 . G5 . C6 . B5 . A5 . G5 . A5 . E5 .', 32),
      track('triangle', 0.8, 'C3 . . . C3 . . . A2 . . . A2 . . . | F2 . . . F2 . . . G2 . . . G2 . . .', 32),
      track('noise', 0.55, 'K . H . S . H . K . H . S . H . | K . H . S . H . K . K . S . H .', 32)
    ));
    // 2. Village Morning — 32 steps
    t.push(tune('village', 'Village Morning', 96, 32,
      track('pulse12', 0.62, 'E5 . . . G5 . . . C6 . . . B5 . . . | A5 . . . G5 . . . E5 . . . D5 . . .', 32),
      track('triangle', 0.72, 'C3 . . . . . G2 . . . C3 . . . . . | A2 . . . . . E2 . . . F2 . . . G2 .', 32),
      track('noise', 0.32, 'H . . . H . . . H . . . H . . . | H . . . H . . . H . . . K . . .', 32)
    ));
    // 3. Dungeon Depths — 32 steps
    t.push(tune('dungeon', 'Dungeon Depths', 108, 32,
      track('pulse', 0.62, 'A4 . C5 . E5 . D5 . C5 . B4 . A4 . . . | A4 . C5 . E5 . G5 . F5 . E5 . D5 . . .', 32),
      track('triangle', 0.8, 'A2 . . . A2 . . . A2 . . . E2 . . . | F2 . . . F2 . . . E2 . . . E2 . . .', 32),
      track('noise', 0.45, 'K . . H K . . H S . . H K . . H | K . . H K . . H S . . H K . S .', 32)
    ));
    // 4. Boss Battle — 32 steps
    t.push(tune('boss', 'Boss Battle', 156, 32,
      track('square', 0.68, 'E5 . E5 . G5 . E5 . B5 . A5 . G5 . F#5 . | E5 . E5 . G5 . B5 . C6 . B5 . A5 . G5 .', 32),
      track('sawtooth', 0.62, 'E2 E2 . E2 E2 E2 . E2 E2 E2 . E2 D2 D2 . D2 | E2 E2 . E2 E2 E2 . E2 C2 C2 . C2 D2 D2 . D2', 32),
      track('noise', 0.6, 'K . H K S . H . K . H K S . H . | K . H K S . H . K K H K S . S S', 32)
    ));
    // 5. Ember Ridge — 32 steps
    t.push(tune('ember', 'Ember Ridge', 144, 32,
      track('pulse', 0.66, 'D5 . F5 . A5 . G5 . F5 . E5 . D5 . C5 . | D5 . F5 . A5 . C6 . A#5 . A5 . G5 . F5 .', 32),
      track('sawtooth', 0.58, 'D2 D2 . D2 D2 D2 . D2 D2 D2 . D2 C2 C2 . C2 | D2 D2 . D2 D2 D2 . D2 A#2 A#2 . A#2 C3 C3 . C3', 32),
      track('noise', 0.55, 'K . H . S . H K K . H . S . H . | K . H . S . H K K K H . S . S .', 32)
    ));
    // 6. Victory Fanfare — 16 steps
    t.push(tune('victory', 'Victory Fanfare', 150, 16,
      track('pulse', 0.8, 'C5 . E5 . G5 . C6 . . . G5 . C6 . . .', 16),
      track('triangle', 0.82, 'C3 . . . C3 . . . G2 . . . C3 . . .', 16),
      track('noise', 0.5, 'K . . . S . . . K . . . S . S S', 16)
    ));
    return t;
  }
  function defaultSfx() { return SFX_DEFAULTS.map((s) => Object.assign({}, s)); }

  /* ---------------------------------------------------- project + maps */
  const TILE_COUNT = CONST.COLS * CONST.ROWS;
  function blankTiles(fill) { return new Array(TILE_COUNT).fill(fill || 'grass'); }
  function put(map, c, r, id) { if (c >= 0 && c < CONST.COLS && r >= 0 && r < CONST.ROWS) map[r * CONST.COLS + c] = id; }
  function rect(map, c0, r0, c1, r1, id) { for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) put(map, c, r, id); }
  function cells(map, id, list) { list.forEach((p) => put(map, p[0], p[1], id)); }
  let eidCounter = 1;
  function newEntity(type, x, y, extra) {
    return Object.assign({ id: 'e' + (eidCounter++), type, x, y }, extra || {});
  }
  function npc(x, y, kind, name, text) { return newEntity('npc', x, y, { kind, name, text }); }
  function enemy(x, y, kind) { return newEntity('enemy', x, y, { kind }); }
  function boss(x, y, kind, name, hp) { return newEntity('boss', x, y, { kind, name, hp }); }

  function demoWorld() {
    eidCounter = 1;
    const sections = {};
    const S = (cx, cy, name, music, tiles, entities) => {
      sections[secKey(cx, cy)] = { name, music, tiles, entities: entities || [], sealArena: true, dark: false, weather: 'none' };
    };

    /* ---- A2: Hollow Village ---- */
    {
      const t = blankTiles('grass');
      cells(t, 'grass_flowers', [[2, 8], [7, 9], [13, 8], [5, 9], [10, 10], [8, 2], [14, 9], [1, 5]]);
      cells(t, 'grass_tall', [[1, 3], [6, 1], [10, 1], [14, 5], [3, 10], [9, 8], [14, 8], [6, 8]]);
      rect(t, 0, 0, 15, 0, 'tree');
      rect(t, 0, 11, 15, 11, 'tree');
      rect(t, 0, 0, 0, 11, 'tree');
      for (let r = 0; r <= 11; r++) if (r !== 6 && r !== 7) put(t, 15, r, 'tree');
      cells(t, 'tree', [[1, 1], [2, 1], [13, 1], [14, 1], [1, 10], [2, 10], [13, 10], [14, 10]]);
      // houses
      rect(t, 2, 2, 5, 4, 'roof_red'); put(t, 3, 4, 'door_wood'); put(t, 2, 4, 'wall_wood'); put(t, 5, 4, 'wall_wood');
      rect(t, 10, 2, 13, 4, 'roof_blue'); put(t, 11, 4, 'door_wood'); put(t, 10, 4, 'wall_wood'); put(t, 13, 4, 'wall_wood');
      put(t, 7, 3, 'well');
      cells(t, 'bush', [[8, 9], [8, 10], [9, 10], [9, 8]]);
      put(t, 8, 5, 'sign'); put(t, 6, 4, 'pot'); put(t, 9, 4, 'pot');
      // main road & door paths
      rect(t, 1, 6, 15, 7, 'path');
      put(t, 3, 5, 'path'); put(t, 11, 5, 'path');
      S(1, 1, 'Hollow Village', 'village', t, [
        npc(6, 5, 'elder', 'Elder Rowan', 'Welcome, traveler! The Sun Shrine lies east, past the river.\n\nThe Iron Knight guards it. Hold X to raise your shield, and strike with Z when his guard drops.'),
        npc(9, 5, 'child', 'Pip', 'Press M to open your world map — it remembers every area you have explored!\n\nI heard the Ember Warlock hides in Ember Keep, north of Ember Ridge.'),
        npc(12, 8, 'scholar', 'Scholar Mira', 'Bosses are tough! The Iron Knight takes five clean sword hits and the Ember Warlock takes six. Watch their health bar and keep your shield raised.'),
        npc(5, 8, 'guard', 'Gate Watch', 'The road east crosses the river and reaches the Sun Shrine Gate. Speak to everyone — clues are how heroes find their way.'),
        npc(10, 8, 'shopkeeper', 'Shopkeeper', 'Welcome to my shop!'),
        newEntity('shop', 7, 8),
        newEntity('rupee', 8, 8, { kind: 'blue' })
      ]);
    }

    /* ---- B2: Whispering Meadow ---- */
    {
      const t = blankTiles('grass');
      cells(t, 'grass_flowers', [[2, 4], [5, 2], [11, 3], [14, 8], [3, 8], [9, 5], [6, 10], [10, 10], [14, 4]]);
      cells(t, 'grass_tall', [[1, 4], [4, 4], [6, 2], [10, 2], [12, 5], [5, 8], [8, 10], [14, 2], [2, 10]]);
      rect(t, 1, 1, 4, 3, 'water'); rect(t, 2, 2, 3, 2, 'deep_water');
      put(t, 5, 1, 'sand'); put(t, 5, 2, 'sand'); put(t, 5, 3, 'sand');
      cells(t, 'tree', [[6, 1], [9, 1], [12, 1], [13, 1], [12, 2], [13, 2], [14, 3], [11, 9], [12, 9], [13, 9], [4, 9], [3, 9], [1, 9], [1, 5], [2, 5]]);
      cells(t, 'bush', [[10, 4], [11, 4], [6, 9], [14, 9], [1, 7]]);
      put(t, 10, 3, 'rock'); put(t, 14, 10, 'rock'); put(t, 6, 3, 'stump');
      // roads
      rect(t, 7, 0, 8, 5, 'path');
      rect(t, 0, 6, 15, 7, 'path');
      S(2, 1, 'Whispering Meadow', 'overworld', t, [
        enemy(5, 5, 'stalfos'),
        enemy(11, 6, 'octorok'),
        enemy(9, 9, 'stalfos')
      ]);
    }

    /* ---- C2: River Crossing ---- */
    {
      const t = blankTiles('grass');
      cells(t, 'grass_flowers', [[1, 4], [3, 8], [2, 3], [12, 3], [13, 8], [14, 5], [4, 6]]);
      cells(t, 'grass_tall', [[2, 2], [4, 9], [1, 7], [12, 8], [14, 1], [13, 5], [3, 3]]);
      rect(t, 6, 0, 8, 11, 'water'); rect(t, 7, 0, 7, 11, 'deep_water');
      rect(t, 5, 0, 5, 11, 'sand'); rect(t, 9, 0, 9, 11, 'sand');
      cells(t, 'tree', [[1, 1], [2, 1], [3, 2], [1, 2], [12, 1], [13, 2], [14, 1], [2, 9], [3, 10], [12, 10], [13, 9], [14, 10], [1, 10], [14, 9]]);
      put(t, 4, 4, 'bush'); put(t, 11, 4, 'bush'); put(t, 4, 10, 'rock'); put(t, 12, 5, 'rock');
      rect(t, 0, 6, 5, 7, 'path'); rect(t, 9, 6, 15, 7, 'path');
      rect(t, 6, 6, 8, 7, 'bridge');
      S(3, 1, 'River Crossing', 'overworld', t, [
        enemy(3, 5, 'wizzrobe'),
        enemy(11, 7, 'octorok'),
        enemy(4, 8, 'octorok')
      ]);
    }

    /* ---- D2: Sun Shrine Gate ---- */
    {
      const t = blankTiles('grass');
      cells(t, 'grass_flowers', [[0, 4], [1, 9], [14, 10], [15, 3], [0, 9], [15, 9]]);
      rect(t, 2, 2, 13, 9, 'stone_path');
      rect(t, 0, 6, 1, 7, 'path'); rect(t, 14, 6, 15, 7, 'path');
      rect(t, 0, 0, 6, 0, 'tree'); rect(t, 9, 0, 15, 0, 'tree');
      put(t, 7, 0, 'path'); put(t, 8, 0, 'path');
      put(t, 7, 1, 'stairs'); put(t, 8, 1, 'stairs');
      rect(t, 2, 1, 6, 1, 'wall_stone'); rect(t, 9, 1, 13, 1, 'wall_stone');
      put(t, 4, 1, 'torch'); put(t, 11, 1, 'torch');
      cells(t, 'pillar', [[2, 2], [13, 2], [2, 9], [13, 9]]);
      cells(t, 'statue', [[6, 3], [9, 3]]);
      rect(t, 7, 2, 8, 5, 'carpet_blue');
      cells(t, 'pot', [[3, 8], [12, 8]]);
      cells(t, 'grass_tall', [[3, 10], [8, 10], [12, 10], [1, 3]]);
      S(4, 1, 'Sun Shrine Gate', 'overworld', t, [
        npc(6, 5, 'guard', 'Shrine Guard', 'Beyond the north stairs waits the Iron Knight. Five clean sword hits will break his armour.\n\nRaise your shield with X when he winds up, then answer with Z!'),
        enemy(11, 8, 'stalfos')
      ]);
    }

    /* ---- E1: Sun Shrine (boss) ---- */
    {
      const t = blankTiles('dungeon_floor');
      rect(t, 0, 0, 15, 0, 'wall_dungeon'); rect(t, 0, 0, 0, 11, 'wall_dungeon');
      rect(t, 15, 0, 15, 11, 'wall_dungeon'); rect(t, 0, 11, 15, 11, 'wall_dungeon');
      put(t, 7, 11, 'dungeon_floor'); put(t, 8, 11, 'dungeon_floor');
      rect(t, 7, 1, 8, 10, 'carpet_red');
      cells(t, 'pillar', [[2, 2], [13, 2], [2, 9], [13, 9]]);
      put(t, 4, 0, 'torch'); put(t, 11, 0, 'torch');
      S(4, 0, 'Sun Shrine', 'boss', t, [
        boss(7, 2, 'ironknight', 'Iron Knight', 5)
      ]);
    }

    /* ---- B1: Whispering Woods ---- */
    {
      const t = blankTiles('grass_dark');
      rect(t, 0, 0, 15, 0, 'tree'); rect(t, 0, 0, 0, 11, 'tree');
      rect(t, 15, 0, 15, 11, 'tree'); rect(t, 0, 11, 15, 11, 'tree');
      put(t, 7, 11, 'path'); put(t, 8, 11, 'path');
      cells(t, 'path', [[7, 10], [8, 9], [8, 8], [7, 7], [7, 6], [6, 5], [7, 4], [8, 4], [9, 5], [9, 6], [10, 7], [9, 8], [8, 10]]);
      cells(t, 'tree', [[5, 3], [13, 4], [2, 6], [12, 6], [5, 9], [12, 9], [14, 8], [1, 8]]);
      cells(t, 'pine', [[3, 2], [4, 2], [3, 3], [11, 2], [12, 2], [12, 3], [3, 6], [2, 7], [13, 6], [4, 9], [11, 8], [13, 9], [10, 3], [6, 2], [14, 5]]);
      cells(t, 'bush', [[8, 3], [6, 7], [10, 5], [3, 8], [13, 7]]);
      cells(t, 'flowers_bed', [[9, 3], [8, 6], [4, 5], [11, 7]]);
      cells(t, 'grass_flowers', [[6, 8], [10, 9], [4, 7], [12, 4]]);
      S(2, 0, 'Whispering Woods', 'overworld', t, [
        npc(9, 7, 'elder', 'Forest Hermit', 'Blade-wielding foes can be turned aside with your shield. For those who spit stones, guard while you close the gap — then strike!\n\nA Moblin and a Wizzrobe prowl these woods.'),
        enemy(6, 6, 'moblin'),
        enemy(10, 9, 'wizzrobe'),
        enemy(5, 7, 'stalfos')
      ]);
    }

    /* ---- F2: Ember Ridge ---- */
    {
      const t = blankTiles('ash');
      cells(t, 'ash', [[1, 3], [2, 2], [14, 5], [12, 9]]);
      rect(t, 5, 2, 9, 11, 'lava');
      rect(t, 5, 6, 9, 7, 'bridge_stone');
      rect(t, 0, 6, 4, 7, 'stone_path'); rect(t, 10, 6, 15, 7, 'stone_path');
      rect(t, 11, 1, 11, 5, 'stone_path');
      rect(t, 7, 1, 11, 1, 'stone_path');
      put(t, 7, 0, 'stone_path'); put(t, 8, 0, 'stone_path');
      cells(t, 'rock', [[1, 2], [2, 3], [3, 2], [12, 2], [13, 3], [14, 2], [2, 9], [13, 9], [12, 10], [14, 10]]);
      cells(t, 'spikes', [[3, 9], [13, 4]]);
      cells(t, 'ash', [[2, 5], [12, 8], [3, 4], [14, 8]]);
      cells(t, 'lava', [[1, 10], [2, 10], [13, 1], [14, 1]]);
      cells(t, 'grass_flowers', [[1, 5], [14, 9], [3, 3]]);
      put(t, 2, 4, 'rock'); put(t, 13, 10, 'rock');
      S(5, 1, 'Ember Ridge', 'ember', t, [
        enemy(3, 6, 'moblin'),
        enemy(12, 5, 'wizzrobe'),
        enemy(12, 8, 'octorok')
      ]);
    }

    /* ---- F1: Ember Keep (boss) ---- */
    {
      const t = blankTiles('dungeon_floor');
      rect(t, 0, 0, 15, 0, 'wall_dungeon'); rect(t, 0, 0, 0, 11, 'wall_dungeon');
      rect(t, 15, 0, 15, 11, 'wall_dungeon'); rect(t, 0, 11, 15, 11, 'wall_dungeon');
      put(t, 7, 11, 'dungeon_floor'); put(t, 8, 11, 'dungeon_floor');
      rect(t, 6, 2, 9, 8, 'dungeon_tile');
      rect(t, 7, 1, 8, 10, 'carpet_blue');
      cells(t, 'pillar', [[2, 2], [13, 2], [2, 9], [13, 9]]);
      cells(t, 'lava', [[2, 5], [2, 6], [13, 5], [13, 6]]);
      put(t, 4, 0, 'torch'); put(t, 11, 0, 'torch');
      S(5, 0, 'Ember Keep', 'boss', t, [
        boss(7, 2, 'emberwarlock', 'Ember Warlock', 6)
      ]);
    }

    return sections;
  }

  function defaultDemoProject() {
    return {
      version: 1,
      title: 'The Ember Crown',
      updatedAt: Date.now(),
      start: { section: '1,1', x: 3, y: 6 },
      sections: demoWorld(),
      customBlocks: new Array(CONST.SLOT_COUNT).fill(null),
      sfx: defaultSfx(),
      tunes: defaultTunes()
    };
  }

  function starterSection() {
    const t = blankTiles('grass');
    cells(t, 'grass_flowers', [[3, 3], [12, 4], [4, 9], [11, 9], [8, 2]]);
    cells(t, 'tree', [[1, 1], [2, 1], [13, 1], [14, 1], [1, 10], [14, 10]]);
    rect(t, 0, 6, 15, 7, 'path');
    rect(t, 7, 0, 8, 5, 'path'); rect(t, 7, 8, 8, 11, 'path');
    return { name: 'New Area', music: 'overworld', tiles: t, entities: [], sealArena: true, dark: false, weather: 'none' };
  }

  function makeStarterProject(title) {
    const p = {
      version: 1,
      title: title || 'My SNES Adventure',
      updatedAt: Date.now(),
      start: { section: '0,0', x: 7, y: 6 },
      sections: {},
      customBlocks: new Array(CONST.SLOT_COUNT).fill(null),
      sfx: defaultSfx(),
      tunes: defaultTunes()
    };
    p.sections['0,0'] = starterSection();
    p.start = { section: '0,0', x: 8, y: 7 };
    return p;
  }

  /* ---------------------------------------------------------- validation */
  const BUILTIN_IDS = new Set();
  function refreshBuiltinIds() {
    if (!BUILTIN_IDS.size && SGB.Tiles) SGB.Tiles.allDefs().forEach((d) => BUILTIN_IDS.add(d.id));
  }
  const TUNE_WAVES = ['pulse', 'pulse12', 'square', 'triangle', 'sawtooth', 'sine'];
  const SFX_WAVES = ['square', 'sawtooth', 'triangle', 'sine', 'noise'];
  const NOTE_RE = /^[A-G](b|#)?[1-7]$/;

  function normSfx(raw, defaults) {
    const base = Object.assign({}, defaults);
    if (raw && typeof raw === 'object') {
      if (raw.name) base.name = String(raw.name).slice(0, 32);
      if (SFX_WAVES.indexOf(raw.wave) >= 0) base.wave = raw.wave;
      if (isFinite(raw.f1)) base.f1 = clamp(Math.round(+raw.f1), 40, 8000);
      if (isFinite(raw.f2)) base.f2 = clamp(Math.round(+raw.f2), 30, 8000);
      if (isFinite(raw.dur)) base.dur = clamp(Math.round(+raw.dur), 20, 2000);
      if (isFinite(raw.vol)) base.vol = clamp(+raw.vol, 0, 1);
    }
    return base;
  }

  function normTune(raw, fallbackId) {
    const steps = raw.steps === 16 ? 16 : 32;
    const t = {
      id: String(raw.id || fallbackId || ('tune_' + Math.random().toString(36).slice(2, 8))),
      name: String(raw.name || 'Untitled Tune').slice(0, 32),
      bpm: clamp(Math.round(+(raw.bpm || 120)), 60, 200),
      steps,
      channels: []
    };
    const roles = ['lead', 'bass', 'drums'];
    for (let i = 0; i < 3; i++) {
      const src = raw.channels && raw.channels[i] ? raw.channels[i] : {};
      let wave = i === 2 ? 'noise' : (TUNE_WAVES.indexOf(src.wave) >= 0 ? src.wave : (i === 0 ? 'pulse' : 'triangle'));
      const vol = clamp(isFinite(src.volume) ? +src.volume : (i === 2 ? 0.5 : 0.7), 0, 1);
      const out = [];
      for (let s = 0; s < steps; s++) {
        let v = src.notes && src.notes[s] != null ? String(src.notes[s]) : null;
        if (v) {
          if (i === 2) { v = v.charAt(0).toUpperCase(); if ('KSHC'.indexOf(v) < 0) v = null; }
          else if (!NOTE_RE.test(v)) v = null;
        }
        out.push(v);
      }
      t.channels.push({ wave, volume: vol, notes: out });
    }
    return t;
  }

  function normalizeProject(raw) {
    if (!raw || typeof raw !== 'object') return null;
    refreshBuiltinIds();
    const out = {
      version: 1,
      title: String(raw.title || 'My SNES Adventure').slice(0, 40),
      updatedAt: Date.now(),
      start: null,
      sections: {},
      customBlocks: new Array(CONST.SLOT_COUNT).fill(null),
      sfx: [],
      tunes: []
    };

    // custom blocks
    if (Array.isArray(raw.customBlocks)) {
      for (let i = 0; i < CONST.SLOT_COUNT; i++) {
        const s = raw.customBlocks[i];
        if (!s || typeof s !== 'object') continue;
        const colors = Array.isArray(s.colors) ? s.colors.slice(0, 4).map((c) => /^#[0-9a-fA-F]{6}$/.test(String(c)) ? String(c) : '#ffcf4a') : [];
        while (colors.length < 4) colors.push(['#ffcf4a', '#c2703c', '#2c66c4', '#ffffff'][colors.length]);
        let pixels = null;
        if (Array.isArray(s.pixels) && s.pixels.length === 256) {
          pixels = s.pixels.map((v) => clamp(v | 0, 0, 4));
        }
        out.customBlocks[i] = {
          name: String(s.name || ('Custom Block ' + (i + 1))).slice(0, 28),
          solid: !!s.solid, hazard: !!s.hazard, liquid: !!s.liquid, animated: !!s.animated,
          colors, pixels, updatedAt: +s.updatedAt || Date.now()
        };
      }
    }

    // tunes
    const defTunes = defaultTunes();
    const usedIds = new Set();
    if (Array.isArray(raw.tunes) && raw.tunes.length) {
      raw.tunes.forEach((rt, i) => {
        if (!rt || typeof rt !== 'object') return;
        const t = normTune(rt, defTunes[i] ? defTunes[i].id : 'tune_' + i);
        let id = t.id;
        while (usedIds.has(id)) id += '_' + i;
        t.id = id; usedIds.add(id);
        out.tunes.push(t);
      });
    }
    if (!out.tunes.length) out.tunes = defTunes;
    const tuneIds = new Set(out.tunes.map((t) => t.id));

    // sfx
    const rawSfx = new Map();
    if (Array.isArray(raw.sfx)) raw.sfx.forEach((s) => { if (s && s.id) rawSfx.set(String(s.id), s); });
    out.sfx = SFX_DEFAULTS.map((d) => Object.assign({ id: d.id }, normSfx(rawSfx.get(d.id), d)));

    // start (validated after sections are loaded)
    let start = null;
    if (raw.start && typeof raw.start === 'object' && /^\d+,\d+$/.test(String(raw.start.section || ''))) {
      start = { section: String(raw.start.section), x: clamp(raw.start.x | 0, 0, CONST.COLS - 1), y: clamp(raw.start.y | 0, 0, CONST.ROWS - 1) };
    }

    // sections
    const rawSections = raw.sections && typeof raw.sections === 'object' ? raw.sections : {};
    Object.keys(rawSections).forEach((key) => {
      const m = /^(1[0-5]|[0-9]),([0-7])$/.exec(key);
      const rs = rawSections[key];
      if (!m || !rs || typeof rs !== 'object') return;
      const tiles = new Array(TILE_COUNT).fill('grass');
      if (Array.isArray(rs.tiles)) {
        for (let i = 0; i < TILE_COUNT; i++) {
          const id = rs.tiles[i];
          if (typeof id === 'string' && (BUILTIN_IDS.has(id) || /^c\d+$/.test(id))) tiles[i] = id;
        }
      }
      const music = tuneIds.has(rs.music) ? rs.music : out.tunes[0].id;
      const ents = [];
      if (Array.isArray(rs.entities)) {
        rs.entities.forEach((re) => {
          if (!re || typeof re !== 'object') return;
          const x = clamp(re.x | 0, 0, CONST.COLS - 1), y = clamp(re.y | 0, 0, CONST.ROWS - 1);
          const id = String(re.id || ('e' + (eidCounter++)));
          if (re.type === 'npc') {
            ents.push({ id, type: 'npc', x, y, kind: SGB.Sprites.hasNpc(re.kind) ? re.kind : 'elder', name: String(re.name || 'Villager').slice(0, 24), text: String(re.text || 'Hello, hero!').slice(0, 600) });
          } else if (re.type === 'enemy') {
            if (!ENEMIES[re.kind]) return;
            const def = ENEMIES[re.kind];
            const ent = { id, type: 'enemy', x, y, kind: re.kind };
            if (def.hpRange) {
              ent.hp = clamp((re.hp | 0) || def.hp, def.hpRange[0], def.hpRange[1]);
            }
            ents.push(ent);
          } else if (re.type === 'boss') {
            if (!BOSSES[re.kind]) return;
            ents.push({ id, type: 'boss', x, y, kind: re.kind, hp: clamp((re.hp | 0) || BOSSES[re.kind].hp, 3, 9), name: String(re.name || BOSSES[re.kind].name).slice(0, 28) });
          } else if (re.type === 'key') {
            if (!KEYS[re.kind]) return;
            ents.push({ id, type: 'key', x, y, kind: re.kind });
          } else if (re.type === 'fireball' || re.type === 'potion' || re.type === 'lantern' || re.type === 'bosskey') {
            ents.push({ id, type: re.type, x, y });
          } else if (re.type === 'wateringcan' || re.type === 'spring' || re.type === 'sapling' || re.type === 'bow' || re.type === 'boomerang' || re.type === 'axe' || re.type === 'pickaxe' || re.type === 'bomb') {
            ents.push({ id, type: re.type, x, y });
          } else if (re.type === 'switch') {
            if (!KEYS[re.kind]) return;
            ents.push({ id, type: 'switch', x, y, kind: re.kind });
          } else if (re.type === 'stoneblock') {
            ents.push({ id, type: 'stoneblock', x, y });
          } else if (re.type === 'plate') {
            if (!KEYS[re.kind]) return;
            ents.push({ id, type: 'plate', x, y, kind: re.kind });
          } else if (re.type === 'chest') {
            ents.push({ id, type: 'chest', x, y, reward: CHEST_REWARDS.indexOf(re.reward) >= 0 ? re.reward : 'rupees' });
          } else if (re.type === 'warp') {
            ents.push({ id, type: 'warp', x, y, dest: typeof re.dest === 'string' && /^\d+,\d+$/.test(re.dest) ? re.dest : '' });
          } else if (re.type === 'heartpiece') {
            ents.push({ id, type: 'heartpiece', x, y });
          } else if (re.type === 'rupee') {
            ents.push({ id, type: 'rupee', x, y, kind: RUPEE_KINDS[re.kind] ? re.kind : 'green' });
          } else if (re.type === 'shop') {
            ents.push({ id, type: 'shop', x, y });
          }
        });
      }
      out.sections[key] = { name: String(rs.name || ('Area ' + coordLabel(+m[1], +m[2]))).slice(0, 32), music, tiles, entities: ents, sealArena: rs.sealArena !== false, dark: !!rs.dark, weather: (rs.weather === 'rain' || rs.weather === 'snow') ? rs.weather : 'none' };
    });
    Object.keys(out.sections).forEach((sk) => {
      out.sections[sk].entities.forEach((e) => {
        if (e.type === 'warp' && e.dest && !out.sections[e.dest]) e.dest = '';
      });
    });
    if (start && out.sections[start.section]) out.start = start;
    else out.start = null;
    return out;
  }

  SGB.Data = {
    ENEMIES, BOSSES, NPC_STYLES, KEYS, KEY_ORDER, RUPEE_KINDS, RUPEE_ORDER, MANA_MAX, FIREBALL_CHARGES, INV_SLOTS, CHEST_REWARDS, SFX_DEFAULTS, SFX_WAVES, TUNE_WAVES,
    secKey, coordLabel, clamp, defaultSfx, defaultTunes,
    defaultDemoProject, makeStarterProject, starterSection, normalizeProject,
    blankTiles, tileCount: TILE_COUNT
  };
})();
