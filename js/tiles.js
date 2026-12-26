/* SNES Game Builder — built-in block library (81 blocks) + 32 custom block slots.
   Every block is a 16x16 pixel tile rendered procedurally onto tiny canvases and cached. */
(function () {
  'use strict';
  const SGB = window.SGB = window.SGB || {};

  function R(g, c, x, y, w, h) { g.fillStyle = c; g.fillRect(x, y, w === undefined ? 1 : w, h === undefined ? 1 : h); }
  function C(g, c, x, y, w, h) {
    let x0 = Math.max(0, x), y0 = Math.max(0, y), x1 = Math.min(16, x + w), y1 = Math.min(16, y + h);
    if (x1 > x0 && y1 > y0) { g.fillStyle = c; g.fillRect(x0, y0, x1 - x0, y1 - y0); }
  }
  function WR(g, c, x, y, w, h) {
    x = ((x % 16) + 16) % 16; y = ((y % 16) + 16) % 16;
    C(g, c, x, y, w, h); C(g, c, x - 16, y, w, h); C(g, c, x, y - 16, w, h); C(g, c, x - 16, y - 16, w, h);
  }
  function hash(x, y, s) {
    let n = (x + 1) * 374761393 + (y + 1) * 668265263 + (s + 7) * 144665;
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }
  function scatter(g, seed, colors, count, tall) {
    for (let i = 0; i < count; i++) {
      const x = Math.floor(hash(i, 3, seed) * 16);
      const y = Math.floor(hash(i, 7, seed) * (tall ? 13 : 15));
      R(g, colors[i % colors.length], x, y, 1, tall && i % 3 === 0 ? 2 : 1);
    }
  }
  function grassBase(g, seed, base, dark, light) {
    base = base || '#3d9a4e'; dark = dark || '#2d7d3e'; light = light || '#5ebd67';
    R(g, base, 0, 0, 16, 16);
    for (let i = 0; i < 22; i++) {
      const x = Math.floor(hash(i, 3, seed) * 16);
      const y = Math.floor(hash(i, 7, seed) * 14);
      R(g, i % 3 === 0 ? light : dark, x, y, 1, i % 4 === 0 ? 3 : 2);
      if (i % 5 === 0) R(g, light, (x + 1) % 16, (y + 1) % 16, 1, 1);
    }
  }
  function flower(g, x, y, petal, center) {
    C(g, petal, x, y - 1, 1, 3); C(g, petal, x - 1, y, 3, 1);
    R(g, center || '#ffe36b', Math.min(15, Math.max(0, x)), Math.min(15, Math.max(0, y)), 1, 1);
  }
  function bricks(g, base, mortar, hi, lo, bw, bh) {
    bw = bw || 8; bh = bh || 4;
    R(g, mortar, 0, 0, 16, 16);
    for (let row = 0; row < 16 / bh; row++) {
      const y = row * bh;
      for (let x = (row % 2 ? -bw / 2 : 0); x < 16; x += bw) {
        C(g, base, x + 1, y + 1, bw - 1, bh - 1);
        C(g, hi, x + 1, y + 1, bw - 1, 1);
        C(g, lo, x + 1, y + bh - 1, bw - 1, 1);
        C(g, lo, x + bw - 1, y + 1, 1, bh - 1);
      }
    }
  }
  function shingles(g, base, dark, light, outline) {
    R(g, outline, 0, 0, 16, 16);
    for (let r = 0; r < 4; r++) {
      const y = r * 4;
      for (let c = -1; c < 3; c++) {
        const x = c * 8 + (r % 2 ? 4 : 0);
        C(g, base, x + 1, y, 6, 3);
        C(g, light, x + 1, y, 6, 1);
        C(g, dark, x + 1, y + 2, 6, 1);
      }
    }
  }
  function waterTile(g, f, base, dark, light, foam, phase) {
    R(g, base, 0, 0, 16, 16);
    for (let row = 0; row < 4; row++) {
      const y = row * 4 + 1;
      const x = (f * 3 + row * 6 + (phase || 0)) % 16;
      WR(g, light, x, y, 6, 1);
      WR(g, dark, x + 7, y + 1, 5, 1);
      if ((row + f) % 2 === 0) WR(g, foam, x + 1, y, 2, 1);
    }
    WR(g, dark, (f * 2 + 4) % 16, 12, 4, 1);
  }

  const CATEGORIES = [
    { id: 'ground', name: 'Ground' },
    { id: 'water', name: 'Water & Hazards' },
    { id: 'nature', name: 'Nature' },
    { id: 'structure', name: 'Structures' },
    { id: 'object', name: 'Objects' },
    { id: 'custom', name: 'Custom' }
  ];

  const DEFS = [];
  const DEF_MAP = {};
  function reg(id, name, cat, flags, draw) {
    const d = { id, name, cat, solid: false, hazard: false, liquid: false, animated: false, draw };
    Object.assign(d, flags || {});
    DEFS.push(d); DEF_MAP[id] = d;
  }

  /* ================================================================ GROUND */
  reg('grass', 'Grass', 'ground', {}, (g) => grassBase(g, 1));
  reg('grass_flowers', 'Flower Grass', 'ground', {}, (g) => {
    grassBase(g, 2);
    flower(g, 4, 4, '#ffffff'); flower(g, 11, 7, '#ff9ec4', '#ffe36b');
    flower(g, 6, 12, '#ffe36b', '#ff9d3c'); flower(g, 12, 13, '#b9a5ff', '#ffffff');
  });
  reg('grass_tall', 'Tall Grass', 'ground', {}, (g) => {
    R(g, '#2e8446', 0, 0, 16, 16);
    for (let i = 0; i < 16; i++) {
      const x = Math.floor(hash(i, 4, 5) * 16), y = Math.floor(hash(i, 9, 6) * 12) + 1;
      R(g, i % 2 ? '#4fb35e' : '#236d3a', x, y, 1, 4);
      R(g, '#63c972', (x + 1) % 16, y + 2, 1, 2);
    }
  });
  reg('grass_dark', 'Deep Grass', 'ground', {}, (g) => grassBase(g, 4, '#25663f', '#194c30', '#3f8f5e'));
  reg('dirt', 'Dirt', 'ground', {}, (g) => {
    R(g, '#8a5a34', 0, 0, 16, 16);
    scatter(g, 11, ['#6e4526', '#a87648', '#7c4d2c'], 26, false);
    C(g, '#5f3c21', 4, 10, 3, 2); C(g, '#a87648', 5, 10, 1, 1);
    C(g, '#5f3c21', 11, 4, 2, 2); C(g, '#a87648', 11, 4, 1, 1);
  });
  reg('path', 'Dirt Path', 'ground', {}, (g) => {
    R(g, '#c7a26b', 0, 0, 16, 16);
    scatter(g, 21, ['#b08b56', '#dbb981', '#9e7b49'], 20, false);
    C(g, '#9e7b49', 3, 6, 3, 2); C(g, '#e3c692', 4, 6, 2, 1);
    C(g, '#9e7b49', 10, 12, 4, 2); C(g, '#e3c692', 11, 12, 2, 1);
    C(g, '#b08b56', 12, 3, 2, 2);
  });
  reg('sand', 'Sand', 'ground', {}, (g) => {
    R(g, '#e6cf8e', 0, 0, 16, 16);
    for (let r = 0; r < 4; r++) {
      const y = r * 4 + 2, x = (r * 5 + 2) % 16;
      WR(g, '#cdb374', x, y, 5, 1); WR(g, '#f6e7b4', x + 2, y + 1, 4, 1);
    }
    scatter(g, 31, ['#cdb374', '#f6e7b4'], 10, false);
  });
  reg('stone_path', 'Stone Path', 'ground', {}, (g) => {
    R(g, '#5f6373', 0, 0, 16, 16);
    for (let r = 0; r < 4; r++) {
      for (let c = -1; c < 3; c++) {
        const x = c * 8 + (r % 2 ? 4 : 0), y = r * 4;
        C(g, '#a3a9b9', x + 1, y + 1, 7, 3); C(g, '#cbd0dc', x + 1, y + 1, 6, 1); C(g, '#7e8496', x + 1, y + 3, 7, 1);
      }
    }
  });
  reg('cobble', 'Cobblestone', 'ground', {}, (g) => {
    R(g, '#4c5060', 0, 0, 16, 16);
    const stones = [[1, 1, 6, 4], [9, 1, 6, 4], [0, 7, 4, 3], [5, 6, 5, 4], [11, 6, 4, 3], [1, 11, 5, 4], [8, 11, 6, 4]];
    stones.forEach((s, i) => {
      C(g, i % 2 ? '#969cb0' : '#868ca0', s[0], s[1], s[2], s[3]);
      C(g, '#bcc2d2', s[0], s[1], s[2] - 1, 1);
      C(g, '#6a7084', s[0], s[1] + s[3] - 1, s[2], 1);
    });
  });
  reg('brick_floor', 'Brick Floor', 'ground', {}, (g) => bricks(g, '#9c4a3c', '#55261f', '#c76b56', '#733227', 8, 4));
  reg('wood_floor', 'Wooden Floor', 'ground', {}, (g) => {
    R(g, '#9a6236', 0, 0, 16, 16);
    for (let r = 0; r < 4; r++) {
      const y = r * 4;
      R(g, '#6b3f1e', 0, y + 3, 16, 1); R(g, '#c58a54', 0, y, 16, 1);
      const seam = (r % 2 ? 4 : 12);
      R(g, '#6b3f1e', seam, y, 1, 3);
      R(g, '#5b3418', (seam + 5) % 16, y + 1, 1, 1);
    }
    scatter(g, 41, ['#84522b', '#ad7444'], 8, false);
  });
  reg('tile_floor', 'Checkered Tile', 'ground', {}, (g) => {
    R(g, '#46689f', 0, 0, 16, 16);
    const light = (x, y) => {
      C(g, '#d9d3c2', x, y, 8, 8); C(g, '#f1ecdd', x, y, 8, 1); C(g, '#b3ac9a', x, y + 7, 8, 1);
      C(g, '#a8a08c', x + 3, y + 3, 2, 2);
    };
    const dark = (x, y) => {
      C(g, '#3c5c92', x, y, 8, 8); C(g, '#5780c2', x, y, 8, 1); C(g, '#2a4473', x, y + 7, 8, 1);
      C(g, '#d9d3c2', x + 3, y + 3, 2, 2);
    };
    light(0, 0); dark(8, 0); dark(0, 8); light(8, 8);
  });
  reg('carpet_red', 'Royal Carpet', 'ground', {}, (g) => {
    R(g, '#9c2439', 0, 0, 16, 16);
    R(g, '#d9a93e', 0, 0, 16, 1); R(g, '#d9a93e', 0, 15, 16, 1); R(g, '#6e1628', 0, 1, 16, 1); R(g, '#6e1628', 0, 14, 16, 1);
    R(g, '#d9a93e', 2, 4, 1, 8); R(g, '#d9a93e', 13, 4, 1, 8);
    R(g, '#d9a93e', 6, 7, 4, 2); R(g, '#d9a93e', 7, 6, 2, 4);
    R(g, '#e86a7c', 7, 7, 2, 2);
  });
  reg('carpet_blue', 'Arcane Carpet', 'ground', {}, (g) => {
    R(g, '#2c4a9c', 0, 0, 16, 16);
    R(g, '#e6c65c', 0, 0, 16, 1); R(g, '#e6c65c', 0, 15, 16, 1); R(g, '#1b2f6b', 0, 1, 16, 1); R(g, '#1b2f6b', 0, 14, 16, 1);
    R(g, '#e6c65c', 2, 4, 1, 8); R(g, '#e6c65c', 13, 4, 1, 8);
    R(g, '#7fa0f0', 6, 7, 4, 2); R(g, '#7fa0f0', 7, 6, 2, 4);
    R(g, '#e6c65c', 7, 7, 2, 2);
  });
  reg('dungeon_floor', 'Dungeon Floor', 'ground', {}, (g) => {
    R(g, '#4a4b60', 0, 0, 16, 16);
    scatter(g, 51, ['#3a3b4e', '#5c5e78', '#45465b'], 22, false);
    C(g, '#313245', 3, 4, 1, 3); C(g, '#313245', 4, 7, 3, 1); C(g, '#313245', 8, 7, 1, 2);
    C(g, '#5f617c', 11, 11, 2, 1);
  });
  reg('dungeon_tile', 'Dungeon Tile', 'ground', {}, (g) => {
    R(g, '#272838', 0, 0, 16, 16);
    for (let ry = 0; ry < 2; ry++) for (let rx = 0; rx < 2; rx++) {
      const x = 1 + rx * 8, y = 1 + ry * 8;
      R(g, '#42445e', x, y, 6, 6); R(g, '#5d6084', x, y, 6, 1); R(g, '#2f3147', x, y + 5, 6, 1);
      R(g, '#2a2c40', x + 2, y + 2, 2, 2); R(g, '#666a90', x + 2, y + 2, 1, 1);
    }
  });
  reg('snow', 'Snow', 'ground', {}, (g) => {
    R(g, '#e9f1fb', 0, 0, 16, 16);
    for (let r = 0; r < 4; r++) {
      const x = (r * 5 + 1) % 16, y = r * 4 + 2;
      WR(g, '#c6d7ee', x, y, 5, 1); WR(g, '#ffffff', x + 3, y + 1, 3, 1);
    }
    scatter(g, 61, ['#ffffff', '#bdd2ee'], 10, false);
  });
  reg('ice', 'Ice', 'ground', {}, (g) => {
    R(g, '#8ed4f2', 0, 0, 16, 16);
    for (let i = 0; i < 5; i++) {
      WR(g, '#c9f0ff', (i * 4 + 1) % 16, i * 3, 5, 1);
      WR(g, '#5aaed8', (i * 5 + 3) % 16, i * 3 + 2, 4, 1);
    }
    WR(g, '#e8fbff', 10, 2, 2, 1); WR(g, '#4a9ac4', 3, 11, 1, 3);
  });
  reg('slick_ice', 'Slick Ice', 'ground', { animated: true }, (g, f) => {
    // glassy blue ice slab with frosted edges and animated glints
    R(g, '#63bfe4', 0, 0, 16, 16);
    R(g, '#8bd9f3', 0, 0, 16, 1); R(g, '#d4f6ff', 0, 0, 10, 1); R(g, '#3e96bf', 0, 15, 16, 1);
    R(g, '#4ba6cd', 15, 1, 1, 14); R(g, '#b3ecfb', 0, 1, 1, 12);
    R(g, '#7cd1ee', 2, 3, 2, 1); R(g, '#a8e9fa', 4, 4, 2, 1); R(g, '#d8f8ff', 6, 5, 1, 1);
    R(g, '#77cdea', 8, 9, 3, 1); R(g, '#9fe4f7', 11, 10, 2, 1);
    R(g, '#c4f2ff', 2, 13, 4, 1); R(g, '#c4f2ff', 11, 2, 3, 1);
    R(g, '#3e8fb8', 5, 8, 1, 2); R(g, '#3e8fb8', 6, 10, 2, 1);
    const glints = [[3, 5], [12, 4], [9, 11], [4, 10]];
    const gp = glints[((f | 0) % 4 + 4) % 4];
    R(g, '#ffffff', gp[0], gp[1], 1, 3); R(g, '#ffffff', gp[0] - 1, gp[1] + 1, 3, 1);
    R(g, '#e8fdff', gp[0], gp[1] + 1, 1, 1);
    const gp2 = glints[((f | 0) + 2) % 4];
    R(g, '#d8f8ff', gp2[0], gp2[1], 1, 2); R(g, '#d8f8ff', gp2[0] - 1, gp2[1], 1, 1);
  });
  reg('moss_stone', 'Mossy Stone', 'ground', {}, (g) => {
    R(g, '#474a57', 0, 0, 16, 16);
    const stones = [[1, 1, 6, 4], [9, 1, 6, 4], [0, 7, 5, 4], [7, 7, 8, 4], [1, 12, 6, 3], [9, 12, 6, 3]];
    stones.forEach((s, i) => {
      C(g, i % 2 ? '#899282' : '#7b8474', s[0], s[1], s[2], s[3]);
      C(g, '#a8b09d', s[0], s[1], s[2] - 1, 1);
    });
    C(g, '#3f8a55', 2, 1, 3, 2); C(g, '#2f6e42', 3, 2, 3, 1); C(g, '#4a9a60', 10, 12, 4, 2); C(g, '#2f6e42', 9, 8, 2, 2);
    C(g, '#3f8a55', 12, 3, 2, 1);
  });
  reg('ash', 'Ash', 'ground', {}, (g) => {
    R(g, '#4c4654', 0, 0, 16, 16);
    scatter(g, 71, ['#36313d', '#665f70', '#57505f'], 28, false);
    C(g, '#a05a3e', 4, 6, 2, 1); C(g, '#d67b45', 11, 12, 1, 1); C(g, '#8d5a5a', 9, 3, 2, 1);
  });
  reg('mud', 'Mud', 'ground', {}, (g) => {
    R(g, '#5e412c', 0, 0, 16, 16);
    scatter(g, 81, ['#44301f', '#7d5b3e', '#6b4a32'], 22, false);
    C(g, '#7a5a40', 3, 8, 5, 2); C(g, '#8f6c4c', 4, 8, 2, 1);
    C(g, '#3c2a1b', 10, 3, 4, 2); C(g, '#7a5a40', 11, 11, 3, 2);
  });

  /* ====================================================== WATER & HAZARDS */
  reg('water', 'Water', 'water', { solid: true, liquid: true, animated: true }, (g, f) => waterTile(g, f, '#2c66c4', '#1c479a', '#5aa4f0', '#c8ecff', 0));
  reg('deep_water', 'Deep Water', 'water', { solid: true, liquid: true, animated: true }, (g, f) => waterTile(g, f + 2, '#173f8f', '#0d2a68', '#3168bd', '#7db8f0', 4));
  reg('lava', 'Lava', 'water', { solid: true, hazard: true, liquid: true, animated: true }, (g, f) => {
    R(g, '#d63a16', 0, 0, 16, 16);
    for (let i = 0; i < 6; i++) {
      const x = (i * 5 + f * 2) % 16, y = (i * 7 + f * 3) % 16;
      WR(g, '#ffb52e', x, y, 3, 2); WR(g, '#ffe36b', x + 1, y, 1, 1);
    }
    for (let i = 0; i < 6; i++) {
      const x = (i * 9 + 3 + (f % 2)) % 16, y = (i * 4 + 2) % 16;
      WR(g, '#7a1c0c', x, y, 3, 1); WR(g, '#9c2810', x + 1, y + 1, 2, 1);
    }
  });
  reg('poison', 'Poison Bog', 'water', { solid: true, hazard: true, liquid: true, animated: true }, (g, f) => {
    R(g, '#5c2c8e', 0, 0, 16, 16);
    for (let i = 0; i < 5; i++) {
      const x = (i * 5 + f * 2) % 16, y = (i * 7 + f) % 16;
      WR(g, '#3a1a61', x, y, 5, 1); WR(g, '#9b5fe0', (x + 2) % 16, (y + 2) % 16, 2, 2);
      WR(g, '#c79bff', (x + 2) % 16, (y + 2) % 16, 1, 1);
    }
  });
  reg('swamp', 'Murk Swamp', 'water', { solid: true, liquid: true, animated: true }, (g, f) => {
    R(g, '#3d5a2a', 0, 0, 16, 16);
    for (let i = 0; i < 5; i++) {
      const x = (i * 6 + f * 2) % 16, y = (i * 5 + 2) % 16;
      WR(g, '#2a401c', x, y, 6, 1); WR(g, '#7b9c4a', (x + 1) % 16, (y + 2) % 16, 2, 2);
      WR(g, '#a8c46a', (x + 1) % 16, (y + 2) % 16, 1, 1);
    }
  });
  reg('spikes', 'Floor Spikes', 'water', { hazard: true }, (g) => {
    R(g, '#2c2c3e', 0, 0, 16, 16);
    for (let ry = 0; ry < 2; ry++) for (let rx = 0; rx < 2; rx++) {
      const x = rx * 8, y = ry * 8;
      C(g, '#1a1a28', x + 1, y + 6, 6, 1);
      C(g, '#7c879c', x + 2, y + 3, 4, 1); C(g, '#7c879c', x + 1, y + 5, 6, 1);
      C(g, '#b9c3d6', x + 3, y + 1, 2, 5); C(g, '#eef3fb', x + 3, y + 1, 1, 3);
      C(g, '#8d97ac', x + 4, y + 2, 1, 4);
    }
  });
  reg('pit', 'Bottomless Pit', 'water', { solid: true }, (g) => {
    R(g, '#070611', 0, 0, 16, 16);
    R(g, '#221c42', 0, 0, 16, 2); R(g, '#120e27', 0, 2, 16, 1);
    R(g, '#171230', 2, 5, 1, 6); R(g, '#171230', 12, 8, 1, 4);
    R(g, '#2d2652', 6, 9, 1, 1); R(g, '#2d2652', 10, 5, 1, 1);
  });
  reg('thorns', 'Thorn Brambles', 'water', { hazard: true }, (g) => {
    grassBase(g, 91, '#336d47', '#234f34', '#4a8f5e');
    const line = (pts) => pts.forEach(p => R(g, '#2e1a2a', p[0], p[1], 2, 1));
    line([[2, 4], [3, 3], [4, 4], [5, 5], [6, 6], [7, 5], [8, 4], [9, 3], [10, 4]]);
    line([[3, 11], [4, 10], [5, 11], [6, 12], [7, 11], [8, 10], [9, 11], [10, 12], [11, 11]]);
    line([[10, 7], [11, 6], [12, 7]]);
    [[4, 2], [8, 5], [6, 11], [10, 10], [12, 6]].forEach(p => {
      R(g, '#d95a7a', p[0], p[1], 1, 1); R(g, '#7a2a48', p[0] + 1, p[1] + 1, 1, 1);
    });
  });

  /* ================================================================ NATURE */
  reg('tree', 'Oak Tree', 'nature', { solid: true }, (g) => {
    grassBase(g, 101);
    R(g, '#3e2612', 7, 11, 4, 5); R(g, '#6b4423', 7, 11, 2, 4); R(g, '#8a5a2f', 8, 12, 1, 2);
    R(g, '#174425', 5, 2, 6, 1); R(g, '#174425', 3, 3, 10, 1); R(g, '#174425', 2, 4, 12, 6); R(g, '#174425', 3, 10, 10, 2); R(g, '#174425', 5, 12, 6, 1);
    R(g, '#2b8a49', 4, 4, 9, 6); R(g, '#35a257', 3, 5, 11, 4); R(g, '#2b8a49', 5, 10, 6, 1);
    R(g, '#59c56c', 5, 4, 4, 3); R(g, '#7bdd87', 6, 4, 2, 2); R(g, '#45b35e', 10, 6, 3, 2); R(g, '#1e6638', 3, 9, 4, 2);
    R(g, '#3a9c54', 8, 9, 4, 1);
  });
  reg('pine', 'Pine Tree', 'nature', { solid: true }, (g) => {
    grassBase(g, 102, '#2f8446', '#236b39', '#4ca85d');
    R(g, '#3a2614', 7, 12, 2, 4); R(g, '#5a3b20', 7, 12, 1, 3);
    R(g, '#123d25', 6, 1, 4, 2); R(g, '#123d25', 4, 3, 8, 3); R(g, '#123d25', 2, 6, 12, 3); R(g, '#123d25', 1, 9, 14, 4); R(g, '#0d2f1c', 3, 13, 10, 1);
    R(g, '#1e6b3d', 7, 2, 2, 2); R(g, '#267d48', 5, 4, 4, 2); R(g, '#2c8f52', 4, 7, 6, 2); R(g, '#237646', 3, 10, 6, 2);
    R(g, '#4cb06a', 6, 4, 2, 1); R(g, '#4cb06a', 5, 8, 2, 1); R(g, '#3fa15c', 10, 11, 2, 1);
  });
  reg('bush', 'Bush', 'nature', { solid: true }, (g) => {
    grassBase(g, 103);
    R(g, '#174425', 5, 5, 6, 1); R(g, '#174425', 3, 6, 10, 2); R(g, '#174425', 2, 8, 12, 4); R(g, '#174425', 4, 12, 8, 1);
    R(g, '#2b8a49', 4, 7, 8, 5); R(g, '#37a457', 3, 8, 10, 3); R(g, '#55c069', 4, 7, 3, 2);
    R(g, '#7bdd87', 5, 7, 1, 1); R(g, '#1e6638', 9, 10, 3, 2);
    R(g, '#e54d64', 8, 8, 2, 2); R(g, '#ff9bb0', 8, 8, 1, 1); R(g, '#e54d64', 5, 10, 1, 1);
  });
  reg('stump', 'Tree Stump', 'nature', { solid: true }, (g) => {
    grassBase(g, 104);
    R(g, '#3a2412', 4, 6, 8, 8); R(g, '#3a2412', 3, 11, 10, 2);
    R(g, '#8a5a2f', 5, 7, 6, 6); R(g, '#a87340', 5, 7, 6, 1); R(g, '#c99a5e', 6, 7, 4, 1);
    R(g, '#6b421e', 6, 8, 4, 1); R(g, '#6b421e', 7, 9, 2, 1); R(g, '#6b421e', 5, 11, 2, 2); R(g, '#6b421e', 9, 11, 2, 2);
    R(g, '#8a5a2f', 3, 12, 2, 2); R(g, '#8a5a2f', 11, 12, 2, 2);
  });
  reg('rock', 'Boulder', 'nature', { solid: true }, (g) => {
    grassBase(g, 105);
    R(g, '#343746', 5, 3, 6, 1); R(g, '#343746', 3, 4, 10, 2); R(g, '#343746', 2, 6, 12, 6); R(g, '#343746', 3, 12, 10, 2);
    R(g, '#7d8396', 4, 5, 8, 6); R(g, '#8f95a8', 3, 7, 10, 4);
    R(g, '#b4bac8', 5, 5, 4, 2); R(g, '#dce1ec', 5, 5, 2, 1); R(g, '#5d6375', 9, 9, 3, 2); R(g, '#5d6375', 5, 9, 2, 1);
    R(g, '#6b7184', 6, 11, 5, 1);
  });
  reg('mountain', 'Mountain', 'nature', { solid: true }, (g) => {
    R(g, '#3e4254', 0, 0, 16, 16);
    R(g, '#5e657c', 0, 4, 16, 12); R(g, '#757d96', 0, 8, 10, 8);
    R(g, '#e8eef8', 0, 0, 8, 2); R(g, '#e8eef8', 2, 2, 6, 2); R(g, '#c3cee0', 4, 4, 5, 1);
    R(g, '#a4adc4', 3, 6, 4, 4); R(g, '#8d95ae', 4, 10, 5, 4); R(g, '#2c3042', 0, 14, 16, 2);
    R(g, '#4a5068', 10, 6, 3, 3); R(g, '#66708a', 11, 9, 4, 5); R(g, '#292d3e', 7, 8, 1, 4);
  });
  reg('cliff', 'Cliff Face', 'nature', { solid: true }, (g) => {
    R(g, '#4a3c32', 0, 0, 16, 16);
    R(g, '#8d7c68', 0, 0, 16, 2); R(g, '#6b5a4a', 0, 2, 16, 3); R(g, '#a99b86', 0, 0, 16, 1);
    for (let r = 0; r < 4; r++) {
      const y = 5 + r * 3;
      R(g, (r % 2 ? '#58483b' : '#665445'), 0, y, 16, 2);
      R(g, '#3a2e26', (r * 5 + 2) % 16, y + 2, 6, 1);
      R(g, '#7d6b58', (r * 7 + 9) % 16, y, 3, 1);
    }
    R(g, '#3a2e26', 4, 1, 1, 8); R(g, '#3a2e26', 11, 7, 1, 9);
  });
  reg('cactus', 'Cactus', 'nature', { solid: true }, (g) => {
    R(g, '#e6cf8e', 0, 0, 16, 16);
    scatter(g, 106, ['#cdb374', '#f6e7b4'], 12, false);
    R(g, '#174d2a', 6, 2, 4, 13); R(g, '#174d2a', 2, 7, 4, 2); R(g, '#174d2a', 3, 5, 2, 4); R(g, '#174d2a', 10, 5, 4, 2); R(g, '#174d2a', 11, 3, 2, 4);
    R(g, '#2f8f4a', 7, 3, 2, 12); R(g, '#3da85c', 7, 3, 1, 10);
    R(g, '#2f8f4a', 4, 7, 1, 3); R(g, '#2f8f4a', 10, 6, 1, 3); R(g, '#3da85c', 4, 7, 1, 1); R(g, '#3da85c', 11, 4, 1, 2);
    [[8, 4], [6, 6], [9, 8], [7, 10], [8, 12], [4, 8], [12, 6]].forEach(p => R(g, '#ffe36b', p[0], p[1], 1, 1));
  });
  reg('mushroom_big', 'Giant Mushroom', 'nature', { solid: true }, (g) => {
    grassBase(g, 107, '#2f8446', '#236b39', '#4ca85d');
    R(g, '#7c1a24', 4, 2, 8, 1); R(g, '#7c1a24', 2, 3, 12, 2); R(g, '#7c1a24', 1, 5, 14, 4); R(g, '#7c1a24', 3, 9, 10, 1);
    R(g, '#d63d45', 3, 4, 10, 4); R(g, '#ef5f5f', 4, 3, 5, 2); R(g, '#f7e3b0', 1, 5, 2, 2); R(g, '#f7e3b0', 6, 3, 2, 2); R(g, '#f7e3b0', 11, 5, 2, 2); R(g, '#f7e3b0', 8, 7, 2, 1); R(g, '#f7e3b0', 4, 7, 1, 2);
    R(g, '#4a2f1a', 6, 9, 5, 6); R(g, '#e8d8a8', 7, 10, 3, 5); R(g, '#c7b27d', 7, 10, 1, 5); R(g, '#a3c5d8', 9, 11, 1, 2);
    R(g, '#c7b27d', 6, 14, 6, 1);
  });
  reg('log', 'Fallen Log', 'nature', { solid: true }, (g) => {
    grassBase(g, 108);
    R(g, '#3a2412', 1, 5, 14, 8); R(g, '#3a2412', 2, 13, 12, 1);
    R(g, '#7a4b27', 2, 6, 12, 6); R(g, '#a26b3d', 2, 6, 12, 2); R(g, '#5c361b', 2, 11, 12, 1);
    R(g, '#3a2412', 11, 5, 4, 8); R(g, '#c99a5e', 12, 6, 2, 6); R(g, '#8a5a30', 12, 8, 2, 2);
    R(g, '#6e4525', 5, 4, 2, 2); R(g, '#4e3019', 5, 4, 1, 1); R(g, '#8a5a30', 3, 8, 3, 1);
  });
  reg('flowers_bed', 'Wildflower Bed', 'nature', {}, (g) => {
    grassBase(g, 109);
    flower(g, 3, 4, '#ff8fae', '#ffe36b'); flower(g, 8, 3, '#ffffff'); flower(g, 13, 5, '#ffe36b', '#ff9d3c');
    flower(g, 5, 9, '#b9a5ff', '#ffffff'); flower(g, 11, 9, '#ff8fae', '#ffe36b'); flower(g, 7, 13, '#ffffff'); flower(g, 13, 13, '#8fd3ff', '#ffe36b');
    R(g, '#2d7d3e', 2, 6, 2, 2); R(g, '#5ebd67', 9, 11, 2, 2); R(g, '#2d7d3e', 11, 4, 2, 1);
  });

  /* ============================================================ STRUCTURES */
  reg('wall_stone', 'Stone Wall', 'structure', { solid: true }, (g) => bricks(g, '#8b90a2', '#3d4150', '#bcc2d1', '#666b7e', 8, 4));
  reg('wall_brick', 'Brick Wall', 'structure', { solid: true }, (g) => bricks(g, '#a8453a', '#4f1f19', '#d06a55', '#7a2d25', 8, 4));
  reg('wall_dungeon', 'Dungeon Wall', 'structure', { solid: true }, (g) => {
    bricks(g, '#3c4059', '#161826', '#646b92', '#272a3f', 8, 4);
    [[4, 2], [12, 6], [4, 10], [12, 14]].forEach(p => R(g, '#9d8f63', p[0], p[1], 1, 1));
  });
  reg('wall_castle', 'Castle Wall', 'structure', { solid: true }, (g) => bricks(g, '#cfcabc', '#878172', '#f1eee2', '#a8a293', 8, 4));
  reg('wall_wood', 'Wooden Wall', 'structure', { solid: true }, (g) => {
    R(g, '#4a2a12', 0, 0, 16, 16);
    for (let i = 0; i < 4; i++) {
      const x = i * 4;
      R(g, '#8a552b', x + 1, 0, 3, 16); R(g, '#b47a48', x + 1, 0, 1, 16); R(g, '#6b3e1e', x + 3, 0, 1, 16);
    }
    R(g, '#5e3719', 0, 3, 16, 2); R(g, '#7a4a24', 0, 3, 16, 1);
    R(g, '#5e3719', 0, 11, 16, 2); R(g, '#7a4a24', 0, 11, 16, 1);
    [[2, 4], [10, 4], [6, 12], [14, 12]].forEach(p => R(g, '#c9a24b', p[0], p[1], 1, 1));
  });
  reg('roof_red', 'Red Roof', 'structure', { solid: true }, (g) => shingles(g, '#b8373f', '#7e1f2a', '#e15b5f', '#3f1019'));
  reg('roof_blue', 'Blue Roof', 'structure', { solid: true }, (g) => shingles(g, '#3d5fb8', '#243b7a', '#6b8fe6', '#131c3f'));
  reg('door_wood', 'Wooden Door', 'structure', {}, (g) => {
    R(g, '#3f2814', 0, 0, 16, 16);
    R(g, '#7a4f28', 1, 1, 14, 14); R(g, '#5c3a1c', 1, 1, 14, 1); R(g, '#5c3a1c', 1, 14, 14, 1); R(g, '#5c3a1c', 1, 1, 1, 14); R(g, '#5c3a1c', 14, 1, 1, 14);
    R(g, '#2e1d0e', 3, 2, 10, 13); R(g, '#2e1d0e', 4, 1, 8, 1);
    R(g, '#b0703a', 4, 3, 8, 11); R(g, '#c98b54', 5, 3, 2, 10); R(g, '#8f582b', 8, 3, 1, 11); R(g, '#8f582b', 10, 3, 1, 11);
    R(g, '#5a381c', 4, 7, 8, 1); R(g, '#5a381c', 4, 11, 8, 1);
    R(g, '#f4c84e', 9, 8, 2, 2); R(g, '#8a6a1c', 10, 9, 1, 1);
    R(g, '#9a958a', 3, 14, 10, 1);
  });
  reg('door_locked', 'Locked Door', 'structure', { solid: true }, (g) => {
    R(g, '#1e2334', 0, 0, 16, 16);
    R(g, '#5c657e', 1, 1, 14, 14); R(g, '#848ea8', 2, 2, 12, 12); R(g, '#4a5268', 2, 13, 12, 1);
    R(g, '#2d3348', 4, 2, 1, 12); R(g, '#2d3348', 7, 2, 1, 12); R(g, '#2d3348', 11, 2, 1, 12);
    R(g, '#b8c2d8', 4, 2, 1, 2); R(g, '#b8c2d8', 11, 2, 1, 2);
    R(g, '#f0c24f', 6, 7, 4, 4); R(g, '#8a6a1c', 7, 8, 2, 2); R(g, '#3a2a0a', 6, 10, 4, 1);
    R(g, '#c8a13c', 7, 7, 1, 1);
  });

  /* Coloured locked doors + their opened counterparts (used by the game once unlocked). */
  const DOOR_PALETTES = {
    red: { base: '#e0473f', light: '#ff9a8a', dark: '#7a1c1c' },
    blue: { base: '#3f7ee8', light: '#9cc2ff', dark: '#1c3a82' },
    green: { base: '#3fbf68', light: '#9af5b2', dark: '#1a6b36' },
    yellow: { base: '#f0c43a', light: '#fff29a', dark: '#8a6512' }
  };
  function drawColoredDoor(g, color, open) {
    const p = DOOR_PALETTES[color] || DOOR_PALETTES.yellow;
    R(g, '#171a2a', 0, 0, 16, 16);
    R(g, p.dark, 1, 1, 14, 14);
    if (!open) {
      R(g, p.base, 2, 2, 12, 12);
      R(g, p.light, 2, 2, 12, 1);
      R(g, p.dark, 4, 3, 1, 10); R(g, p.dark, 7, 3, 1, 10); R(g, p.dark, 10, 3, 1, 10);
      R(g, p.light, 5, 4, 1, 2);
      R(g, '#f6d36b', 6, 6, 4, 5); R(g, p.dark, 6, 10, 4, 1);
      R(g, '#7c5a12', 7, 8, 2, 2); R(g, '#fff5c0', 7, 6, 1, 1);
    } else {
      R(g, p.base, 2, 2, 12, 1); R(g, p.base, 2, 2, 1, 12); R(g, p.base, 13, 2, 1, 12);
      R(g, '#0b0918', 3, 3, 10, 11);
      R(g, '#1a1436', 4, 4, 8, 10);
      R(g, '#2b2350', 5, 6, 6, 8); R(g, '#3a3070', 6, 9, 4, 5);
      R(g, p.dark, 2, 3, 2, 11); R(g, p.base, 2, 4, 1, 9); R(g, p.light, 2, 4, 1, 2);
      R(g, p.light, 11, 4, 1, 1); R(g, p.light, 12, 6, 1, 1); R(g, '#ffe9a0', 6, 5, 2, 1);
    }
  }
  ['red', 'blue', 'green', 'yellow'].forEach((color) => {
    const name = color.charAt(0).toUpperCase() + color.slice(1) + ' Locked Door';
    reg('door_' + color, name, 'structure', { solid: true, keyColor: color }, (g) => drawColoredDoor(g, color, false));
  });
  function drawBossDoor(g, open) {
    R(g, '#120e1c', 0, 0, 16, 16);
    if (!open) {
      R(g, '#3a2a12', 1, 1, 14, 14);
      R(g, '#c99a2e', 1, 1, 14, 1); R(g, '#c99a2e', 1, 14, 14, 1); R(g, '#c99a2e', 1, 1, 1, 14); R(g, '#c99a2e', 14, 1, 1, 14);
      R(g, '#ffe27a', 2, 2, 12, 1); R(g, '#8a6512', 2, 12, 12, 1);
      R(g, '#241f38', 2, 3, 12, 10);
      R(g, '#3a3558', 3, 4, 10, 2); R(g, '#1a162b', 3, 9, 10, 3);
      R(g, '#7a8298', 4, 4, 1, 8); R(g, '#7a8298', 11, 4, 1, 8);
      R(g, '#ffcf4a', 5, 5, 1, 6); R(g, '#ffcf4a', 10, 5, 1, 6);
      R(g, '#1a0f1e', 6, 6, 4, 4); R(g, '#c53b45', 7, 7, 2, 2); R(g, '#ff8a9a', 7, 7, 1, 1); R(g, '#ffcf4a', 8, 8, 1, 1);
      R(g, '#ffcf4a', 6, 10, 4, 1);
    } else {
      R(g, '#3a2a12', 1, 1, 14, 14);
      R(g, '#ffcf4a', 1, 1, 14, 1); R(g, '#ffcf4a', 1, 14, 14, 1); R(g, '#ffcf4a', 1, 1, 2, 14); R(g, '#ffcf4a', 13, 1, 2, 14);
      R(g, '#0b0816', 3, 2, 10, 12);
      R(g, '#16112b', 4, 3, 8, 11);
      R(g, '#241c44', 5, 5, 6, 9); R(g, '#312759', 6, 8, 4, 6);
      R(g, '#9a7a2e', 3, 3, 1, 11); R(g, '#ffe27a', 12, 4, 1, 2);
      R(g, '#ffcf4a', 7, 4, 2, 1); R(g, '#ffcf4a', 11, 9, 1, 1);
    }
  }
  reg('door_boss', 'Boss Door', 'structure', { solid: true, keyColor: 'boss' }, (g) => drawBossDoor(g, false));
  const openDoorCache = new Map();
  function getOpenDoorImage(color) {
    let c = openDoorCache.get(color);
    if (!c) {
      c = document.createElement('canvas'); c.width = 16; c.height = 16;
      const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
      if (color === 'boss') drawBossDoor(g, true);
      else drawColoredDoor(g, color, true);
      openDoorCache.set(color, c);
    }
    return c;
  }

  /* Coloured drawbridge gates: solid when their matching switch channel is off, walkable when on. */
  function drawDrawbridge(g, color, open) {
    const p = DOOR_PALETTES[color] || DOOR_PALETTES.yellow;
    if (!open) {
      R(g, '#1a1428', 0, 0, 16, 16);
      R(g, '#5a3a22', 1, 2, 14, 12);
      R(g, '#8a5a34', 2, 3, 12, 2); R(g, '#8a5a34', 2, 11, 12, 2);
      R(g, '#3e2614', 2, 6, 12, 1); R(g, '#3e2614', 2, 9, 12, 1);
      R(g, '#b0703a', 3, 4, 2, 2); R(g, '#b0703a', 11, 4, 2, 2); R(g, '#b0703a', 3, 10, 2, 2); R(g, '#b0703a', 11, 10, 2, 2);
      R(g, p.dark, 1, 1, 14, 1); R(g, p.base, 2, 0, 12, 1); R(g, p.light, 3, 0, 5, 1);
      R(g, p.base, 2, 7, 12, 2); R(g, p.light, 3, 7, 3, 1); R(g, p.dark, 2, 8, 12, 1);
      R(g, '#ffcf4a', 7, 6, 2, 4); R(g, p.dark, 7, 8, 2, 1);
    } else {
      R(g, '#2b1c10', 0, 0, 16, 16);
      R(g, '#8a5a34', 1, 0, 14, 16);
      R(g, '#b0703a', 2, 0, 12, 16);
      for (let y = 1; y < 16; y += 4) R(g, '#8a5a34', 2, y, 12, 1);
      R(g, '#d49c64', 3, 0, 2, 16); R(g, '#6b421e', 11, 0, 2, 16);
      R(g, p.dark, 0, 0, 16, 2); R(g, p.base, 0, 0, 16, 1); R(g, p.light, 1, 0, 5, 1);
      R(g, p.dark, 0, 14, 16, 2); R(g, p.base, 0, 15, 16, 1); R(g, p.light, 10, 15, 4, 1);
      R(g, p.base, 0, 0, 1, 16); R(g, p.base, 15, 0, 1, 16);
    }
  }
  ['red', 'blue', 'green', 'yellow'].forEach((color) => {
    const name = color.charAt(0).toUpperCase() + color.slice(1) + ' Drawbridge';
    reg('drawbridge_' + color, name, 'structure', { solid: true, bridgeColor: color }, (g) => drawDrawbridge(g, color, false));
  });
  const openBridgeCache = new Map();
  function getDrawbridgeOpenImage(color) {
    let c = openBridgeCache.get(color);
    if (!c) {
      c = document.createElement('canvas'); c.width = 16; c.height = 16;
      const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
      drawDrawbridge(g, color, true);
      openBridgeCache.set(color, c);
    }
    return c;
  }
  reg('window', 'Castle Window', 'structure', { solid: true }, (g) => {
    bricks(g, '#cfcabc', '#878172', '#f1eee2', '#a8a293', 8, 4);
    R(g, '#4a4436', 3, 2, 10, 12); R(g, '#8d7642', 4, 3, 8, 10);
    R(g, '#1f3f72', 5, 4, 6, 8); R(g, '#3f73bd', 5, 4, 3, 4); R(g, '#8fc1ff', 6, 5, 1, 2); R(g, '#8fc1ff', 5, 7, 2, 1);
    R(g, '#d9b45a', 8, 4, 1, 8); R(g, '#d9b45a', 5, 8, 6, 1); R(g, '#d9b45a', 4, 3, 8, 1);
  });
  reg('pillar', 'Stone Pillar', 'structure', { solid: true }, (g) => {
    R(g, '#2b2c3d', 0, 0, 16, 16);
    R(g, '#181a26', 2, 1, 12, 14); R(g, '#8f96ac', 3, 2, 10, 12);
    R(g, '#b9c0d4', 4, 2, 3, 11); R(g, '#6b7289', 10, 2, 3, 11); R(g, '#515870', 7, 3, 1, 10); R(g, '#515870', 9, 3, 1, 10);
    R(g, '#d9b65a', 3, 3, 10, 1); R(g, '#d9b65a', 3, 12, 10, 1); R(g, '#8a6a24', 3, 4, 10, 1); R(g, '#8a6a24', 3, 13, 10, 1);
    R(g, '#c8a044', 7, 7, 2, 2);
  });
  reg('statue', 'Ancient Statue', 'structure', { solid: true }, (g) => {
    R(g, '#4f5363', 0, 0, 16, 16);
    for (let r = 0; r < 4; r++) for (let c = -1; c < 3; c++) {
      const x = c * 8 + (r % 2 ? 4 : 0), y = r * 4;
      C(g, '#7b8092', x + 1, y + 1, 7, 3); C(g, '#9aa0b2', x + 1, y + 1, 6, 1);
    }
    R(g, '#26332e', 4, 11, 8, 4); R(g, '#7f9a8c', 3, 11, 10, 2); R(g, '#a9c4b5', 4, 11, 6, 1);
    R(g, '#26332e', 6, 2, 4, 2); R(g, '#26332e', 5, 4, 6, 5); R(g, '#26332e', 4, 7, 3, 4); R(g, '#26332e', 10, 6, 2, 5);
    R(g, '#7f9a8c', 6, 3, 3, 1); R(g, '#8fa99c', 6, 4, 4, 4); R(g, '#b6d0c1', 6, 4, 2, 2);
    R(g, '#3d564c', 8, 5, 1, 2); R(g, '#3d564c', 7, 6, 2, 1);
    R(g, '#678276', 5, 8, 1, 3); R(g, '#678276', 11, 7, 1, 3); R(g, '#6e8a7c', 6, 8, 4, 2);
    R(g, '#4f675d', 7, 9, 2, 1);
  });
  reg('fence', 'Wooden Fence', 'nature', { solid: true }, (g) => {
    grassBase(g, 111);
    R(g, '#3a2412', 2, 5, 3, 10); R(g, '#3a2412', 11, 5, 3, 10); R(g, '#3a2412', 0, 7, 16, 3); R(g, '#3a2412', 0, 11, 16, 2);
    R(g, '#a26b3d', 3, 5, 1, 9); R(g, '#a26b3d', 12, 5, 1, 9); R(g, '#b57c48', 0, 8, 16, 1); R(g, '#b57c48', 0, 11, 16, 1);
    R(g, '#6e4525', 2, 6, 3, 1); R(g, '#6e4525', 11, 6, 3, 1); R(g, '#d4a46c', 3, 5, 1, 1); R(g, '#d4a46c', 12, 5, 1, 1);
  });
  reg('well', 'Stone Well', 'nature', { solid: true }, (g) => {
    grassBase(g, 112);
    R(g, '#2e313f', 2, 5, 12, 10); R(g, '#2e313f', 1, 7, 14, 6);
    R(g, '#8d93a6', 3, 6, 10, 8); R(g, '#aeb5c7', 2, 7, 12, 6);
    R(g, '#aeb5c7', 5, 6, 1, 8); R(g, '#aeb5c7', 10, 6, 1, 8); R(g, '#7b8195', 2, 10, 12, 1);
    R(g, '#0f1322', 5, 8, 6, 3); R(g, '#151b30', 4, 9, 8, 2); R(g, '#2c66c4', 6, 10, 3, 1); R(g, '#5aa4f0', 6, 10, 1, 1);
    R(g, '#3f4352', 7, 2, 2, 5); R(g, '#5c6274', 7, 2, 2, 1); R(g, '#3f4352', 5, 2, 6, 1);
  });
  reg('stairs', 'Stone Stairs', 'structure', {}, (g) => {
    R(g, '#282a3b', 0, 0, 16, 16);
    R(g, '#12131f', 0, 0, 2, 16); R(g, '#12131f', 14, 0, 2, 16);
    for (let i = 0; i < 4; i++) {
      const y = i * 4;
      R(g, '#b3b9c8', 2, y, 12, 1); R(g, '#858ca2', 2, y + 1, 12, 2); R(g, '#4e536a', 2, y + 3, 12, 1);
      R(g, '#d9deea', 4, y, 2, 1); R(g, '#6d748b', 11, y + 1, 2, 1);
    }
  });
  reg('bridge', 'Wooden Bridge', 'structure', {}, (g) => {
    waterTile(g, 0, '#2c66c4', '#1c479a', '#5aa4f0', '#c8ecff', 2);
    R(g, '#2e1c0e', 2, 0, 12, 16); R(g, '#3a2412', 2, 0, 2, 16); R(g, '#3a2412', 12, 0, 2, 16);
    for (let r = 0; r < 5; r++) {
      const y = r * 3 + 1;
      R(g, '#a26b3d', 4, y, 8, 2); R(g, '#c78d56', 4, y, 8, 1); R(g, '#7a4d28', 4, y + 2, 8, 1);
    }
    R(g, '#5e3719', 4, 5, 8, 1); R(g, '#f0c24f', 3, 4, 1, 1); R(g, '#f0c24f', 12, 10, 1, 1); R(g, '#f0c24f', 3, 13, 1, 1);
  });
  reg('bridge_stone', 'Stone Bridge', 'structure', {}, (g) => {
    waterTile(g, 1, '#2c66c4', '#1c479a', '#5aa4f0', '#c8ecff', 1);
    R(g, '#2a2e3e', 1, 0, 14, 16); R(g, '#585e72', 1, 0, 1, 16); R(g, '#585e72', 14, 0, 1, 16);
    for (let r = 0; r < 4; r++) {
      const y = r * 4 + 1;
      R(g, '#9aa1b4', 2, y, 12, 3); R(g, '#c2c8d8', 2, y, 12, 1); R(g, '#6f768c', 2, y + 2, 12, 1);
      R(g, '#565c72', 7, y, 1, 3);
    }
  });
  reg('ruin_wall', 'Mossy Ruin Wall', 'structure', { solid: true }, (g) => {
    bricks(g, '#767d75', '#2c302c', '#a0a89c', '#525a52', 8, 4);
    C(g, '#3f7a4a', 2, 2, 4, 2); C(g, '#2e5e38', 4, 3, 3, 1); C(g, '#4a8f58', 10, 9, 4, 2); C(g, '#2e5e38', 9, 10, 2, 2);
    C(g, '#8f968c', 11, 5, 2, 1); C(g, '#2c302c', 5, 12, 1, 3); C(g, '#2c302c', 6, 13, 2, 1);
  });
  reg('cracked_wall', 'Cracked Wall', 'structure', { solid: true }, (g) => {
    bricks(g, '#757c90', '#2c3040', '#a3abc0', '#525a70', 8, 4);
    const crack = '#161926', edge = '#c6cde0';
    // branching cracks across the masonry
    R(g, crack, 7, 0, 1, 3); R(g, crack, 6, 3, 2, 1); R(g, crack, 5, 4, 1, 3); R(g, crack, 6, 7, 1, 2);
    R(g, crack, 7, 9, 2, 1); R(g, crack, 9, 10, 1, 2); R(g, crack, 10, 12, 1, 2); R(g, crack, 11, 14, 2, 1);
    R(g, crack, 8, 5, 3, 1); R(g, crack, 11, 6, 1, 2); R(g, crack, 12, 8, 2, 1);
    R(g, crack, 4, 8, 1, 2); R(g, crack, 3, 10, 1, 2);
    // chipped edges catch the light
    R(g, edge, 8, 1, 1, 1); R(g, edge, 7, 3, 1, 1); R(g, edge, 6, 4, 1, 1); R(g, edge, 6, 9, 1, 1);
    R(g, edge, 9, 5, 1, 1); R(g, edge, 11, 8, 1, 1); R(g, edge, 3, 12, 1, 1); R(g, edge, 13, 13, 1, 1);
    R(g, '#4a5165', 2, 2, 2, 1); R(g, '#4a5165', 12, 3, 2, 1); R(g, '#4a5165', 2, 13, 2, 1);
  });

  /* =============================================================== OBJECTS */
  reg('chest', 'Treasure Chest', 'object', { solid: true }, (g) => {
    grassBase(g, 121);
    R(g, '#2e1c10', 2, 5, 12, 9); R(g, '#2e1c10', 3, 4, 10, 1);
    R(g, '#a2622d', 4, 6, 8, 3); R(g, '#c98548', 4, 6, 8, 1); R(g, '#8a4f22', 4, 9, 8, 3);
    R(g, '#f0c24f', 4, 8, 8, 1); R(g, '#f0c24f', 5, 6, 1, 7); R(g, '#f0c24f', 10, 6, 1, 7);
    R(g, '#2e1c10', 7, 8, 2, 3); R(g, '#f0c24f', 7, 9, 2, 2); R(g, '#6b431b', 8, 10, 1, 1);
    R(g, '#d6955a', 4, 11, 2, 1);
  });
  reg('pot', 'Clay Pot', 'object', { solid: true }, (g) => {
    grassBase(g, 122);
    R(g, '#3a1f12', 4, 5, 8, 2); R(g, '#3a1f12', 3, 7, 10, 7); R(g, '#3a1f12', 4, 14, 8, 1);
    R(g, '#c2703c', 4, 6, 8, 1); R(g, '#c2703c', 5, 7, 6, 6); R(g, '#e59a5f', 5, 7, 2, 4); R(g, '#8f4c26', 9, 9, 2, 4);
    R(g, '#8f4c26', 5, 8, 6, 1); R(g, '#6e381c', 6, 13, 4, 1); R(g, '#f7d2a2', 6, 7, 1, 1);
  });
  reg('barrel', 'Barrel', 'object', { solid: true }, (g) => {
    grassBase(g, 123);
    R(g, '#2e1c10', 4, 3, 8, 12); R(g, '#2e1c10', 3, 5, 10, 8);
    R(g, '#8f5a30', 5, 4, 6, 10); R(g, '#b57c48', 5, 4, 2, 10); R(g, '#5e3719', 10, 5, 1, 8); R(g, '#8f5a30', 4, 6, 8, 6);
    R(g, '#a86e3c', 4, 6, 2, 6);
    R(g, '#3d4456', 3, 6, 10, 1); R(g, '#7a8399', 4, 6, 3, 1); R(g, '#3d4456', 3, 11, 10, 1); R(g, '#7a8399', 4, 11, 2, 1);
    R(g, '#5c361b', 6, 4, 4, 1); R(g, '#c78d56', 7, 4, 2, 1);
  });
  reg('sign', 'Wooden Sign', 'object', { solid: true }, (g) => {
    grassBase(g, 124);
    R(g, '#3a2412', 7, 9, 2, 6); R(g, '#a26b3d', 7, 9, 1, 5);
    R(g, '#3a2412', 1, 3, 14, 8); R(g, '#b57c48', 2, 4, 12, 6); R(g, '#d49c64', 2, 4, 12, 1); R(g, '#8a5a2f', 2, 9, 12, 1);
    R(g, '#5c3a1c', 4, 6, 8, 1); R(g, '#5c3a1c', 4, 7, 5, 1); R(g, '#3a2412', 3, 5, 1, 3); R(g, '#3a2412', 12, 5, 1, 3);
  });
  reg('crystal', 'Glowing Crystal', 'object', { solid: true, animated: true }, (g, f) => {
    grassBase(g, 125, '#2c5484', '#1d3f6b', '#4474a8');
    const glow = f % 2 === 0 ? '#9ceaff' : '#e9fdff';
    R(g, '#12283e', 7, 1, 3, 14); R(g, '#12283e', 5, 4, 7, 8); R(g, '#12283e', 4, 8, 9, 4);
    R(g, '#39b9e8', 6, 5, 5, 7); R(g, '#39b9e8', 8, 2, 1, 12); R(g, '#39b9e8', 5, 9, 1, 3); R(g, '#39b9e8', 11, 8, 1, 3);
    R(g, '#76dcff', 6, 5, 2, 5); R(g, glow, 8, 3, 1, 3); R(g, glow, 6, 6, 1, 2);
    R(g, '#1d7fae', 9, 8, 2, 4);
    if (f % 2 === 1) { R(g, glow, 3, 3, 1, 1); R(g, glow, 13, 5, 1, 1); R(g, glow, 12, 12, 1, 1); }
  });
  reg('bones', 'Bones', 'object', {}, (g) => {
    grassBase(g, 126);
    const b = '#e9e2cf', d = '#9e9482';
    R(g, '#3a3a2c', 3, 5, 9, 2); R(g, b, 4, 5, 7, 1); R(g, b, 2, 4, 2, 2); R(g, b, 11, 6, 2, 2);
    R(g, '#3a3a2c', 5, 10, 2, 4); R(g, b, 5, 10, 1, 4); R(g, b, 9, 10, 2, 1); R(g, b, 8, 11, 1, 2); R(g, b, 10, 12, 2, 1);
    R(g, d, 7, 5, 2, 1); R(g, d, 6, 10, 1, 1);
  });
  reg('grave', 'Tombstone', 'object', { solid: true }, (g) => {
    grassBase(g, 127, '#2f7a47', '#246036', '#4a9c5e');
    R(g, '#262838', 3, 3, 10, 11); R(g, '#262838', 4, 2, 8, 1); R(g, '#262838', 2, 12, 12, 2);
    R(g, '#8a90a5', 4, 4, 8, 8); R(g, '#b3b9cb', 4, 4, 8, 1); R(g, '#b3b9cb', 5, 3, 6, 1); R(g, '#6a7085', 10, 5, 2, 7);
    R(g, '#4a5064', 6, 6, 4, 1); R(g, '#4a5064', 7, 7, 2, 1); R(g, '#4a5064', 7, 9, 2, 2); R(g, '#4a5064', 6, 11, 4, 1);
    R(g, '#3d7d4e', 4, 11, 2, 2); R(g, '#598f66', 3, 13, 2, 1);
  });
  reg('bookshelf', 'Bookshelf', 'object', { solid: true }, (g) => {
    R(g, '#2e1a0c', 0, 0, 16, 16); R(g, '#5a3518', 1, 1, 14, 14);
    const row = (y) => {
      R(g, '#2e1a0c', 2, y + 5, 12, 1); R(g, '#3a2412', 2, y, 12, 5);
      const cols = ['#c53b45', '#3d70c4', '#e0b23f', '#3f9a7a', '#8a5fc4', '#d67c3a', '#bfbfd0'];
      let x = 2;
      for (let i = 0; i < 7 && x < 13; i++) {
        const w = (i % 3 === 0) ? 2 : 1;
        R(g, cols[(i + y) % cols.length], x, y + (i % 2 ? 1 : 0), w, 5 - (i % 2 ? 1 : 0));
        x += w + (i % 4 === 0 ? 1 : 0);
      }
    };
    row(2); row(9);
    R(g, '#7a4a24', 1, 1, 1, 14); R(g, '#7a4a24', 14, 1, 1, 14); R(g, '#2e1a0c', 0, 15, 16, 1);
  });
  reg('torch', 'Wall Torch', 'object', { solid: true, animated: true }, (g, f) => {
    bricks(g, '#3c4059', '#161826', '#646b92', '#272a3f', 8, 4);
    R(g, '#161826', 6, 10, 4, 5); R(g, '#6b7289', 7, 11, 2, 3); R(g, '#9aa1b4', 7, 11, 1, 2);
    const sway = [0, 1, 0, -1][f];
    R(g, '#b33a12', 6 + sway, 3, 4, 7); R(g, '#b33a12', 5 + sway, 5, 6, 4); R(g, '#7a2410', 6 + sway, 9, 4, 1);
    R(g, '#ff9d2e', 6 + sway, 4, 4, 5); R(g, '#ff9d2e', 7, 9, 2, 1);
    R(g, '#ffe36b', 7 + sway, 5, 2, 3); R(g, '#fff7c2', 7 + sway, 6, 1, 2);
    const ember = [[4 + sway, 2], [11 - sway, 3], [12, 6], [3, 7]][f % 4];
    R(g, '#ffcf4a', ember[0], ember[1], 1, 1);
  });
  reg('campfire', 'Campfire', 'object', { solid: true, animated: true }, (g, f) => {
    grassBase(g, 128);
    R(g, '#3a2412', 3, 11, 10, 3); R(g, '#6b4423', 4, 11, 8, 2);
    R(g, '#3a2412', 6, 10, 4, 5); R(g, '#8a5a2f', 7, 11, 2, 3);
    R(g, '#b33a12', 5, 6, 6, 6); R(g, '#b33a12', 6, 4, 4, 8); R(g, '#b33a12', 7 + [0, 1, 0, -1][f], 3, 2, 4);
    R(g, '#ff9d2e', 6, 6, 4, 5); R(g, '#ff9d2e', 7 + [0, 1, 0, -1][f], 4, 2, 5);
    R(g, '#ffe36b', 7, 7, 2, 3); R(g, '#fff7c2', 7, 8, 1, 2);
    R(g, '#ffcf4a', (f % 2 ? 10 : 4), 3, 1, 1);
  });
  reg('rubble', 'Rubble', 'object', {}, (g) => {
    grassBase(g, 129);
    const rocks = [[3, 5, 4, 3, '#8b90a2', '#b9bfce'], [9, 7, 4, 3, '#7d8396', '#aab0c2'], [5, 11, 3, 2, '#6f7588', '#9aa0b2'], [11, 11, 2, 2, '#8b90a2', '#b9bfce']];
    rocks.forEach(r => {
      C(g, '#383b4a', r[0] - 1, r[1] - 1, r[2] + 2, r[3] + 2);
      C(g, r[4], r[0], r[1], r[2], r[3]); C(g, r[5], r[0], r[1], r[2] - 1, 1);
    });
    C(g, '#4d8f5d', 1, 9, 3, 2); C(g, '#4d8f5d', 12, 4, 2, 2);
  });
  reg('crate', 'Wooden Crate', 'object', { solid: true }, (g) => {
    grassBase(g, 130);
    R(g, '#2e1c10', 2, 3, 12, 12);
    R(g, '#a06a3a', 3, 4, 10, 10); R(g, '#c98f58', 3, 4, 10, 1); R(g, '#7c4e28', 3, 12, 10, 2);
    R(g, '#c98f58', 4, 5, 8, 1); R(g, '#c98f58', 4, 6, 1, 6);
    R(g, '#6b431f', 4, 6, 7, 1); R(g, '#6b431f', 4, 7, 6, 1); R(g, '#6b431f', 4, 8, 5, 1); R(g, '#6b431f', 4, 9, 4, 1); R(g, '#6b431f', 4, 10, 3, 1);
    R(g, '#e0b072', 12, 5, 1, 1); R(g, '#e0b072', 3, 12, 1, 1); R(g, '#e0b072', 12, 12, 1, 1);
    R(g, '#5c361b', 12, 4, 1, 9);
  });

  /* --------------------------------------------------------- custom blocks */
  function renderCustom(g, block, f) {
    if (!block) {
      for (let y = 0; y < 16; y += 4) for (let x = 0; x < 16; x += 4) {
        R(g, ((x + y) / 4) % 2 === 0 ? '#211a44' : '#181334', x, y, 4, 4);
      }
      R(g, '#54478f', 7, 4, 2, 8); R(g, '#54478f', 4, 7, 8, 2);
      return;
    }
    const colors = block.colors || ['#ffcf4a', '#c2703c', '#2c66c4', '#ffffff'];
    const px = block.pixels;
    const shift = block.animated ? [0, 1, 0, -1][f] : 0;
    if (block.animated) R(g, colors[0], 0, 0, 16, 16);
    if (!px || !px.length) {
      // Undefined art but saved behaviour: show a readable swatch pattern.
      R(g, colors[0], 0, 0, 16, 16);
      for (let i = 0; i < 16; i += 4) { R(g, colors[1], i, 0, 2, 16); R(g, colors[2], 0, i + 2, 16, 1); }
      return;
    }
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const sx = ((x - shift) % 16 + 16) % 16;
        const v = px[y * 16 + sx] | 0;
        if (v > 0 && v <= 4) R(g, colors[v - 1], x, y, 1, 1);
      }
    }
  }

  /* ------------------------------------------------------------- caching */
  const cache = new Map();

  function getDef(id, project) {
    if (typeof id === 'string' && id.charAt(0) === 'c' && /^\d+$/.test(id.slice(1))) {
      const idx = parseInt(id.slice(1), 10);
      const slot = project && project.customBlocks && project.customBlocks[idx];
      if (slot) {
        return {
          id, name: slot.name || ('Custom ' + (idx + 1)), cat: 'custom', custom: true, slot: idx, defined: true,
          solid: !!(slot.solid || slot.liquid), hazard: !!slot.hazard, liquid: !!slot.liquid, animated: !!slot.animated
        };
      }
      return { id, name: 'Empty Slot ' + (idx + 1), cat: 'custom', custom: true, slot: idx, defined: false, solid: false, hazard: false, liquid: false, animated: false };
    }
    return DEF_MAP[id] || DEF_MAP.grass;
  }

  function hashSlot(slot) {
    if (!slot) return 'x';
    return [slot.name, slot.solid ? 1 : 0, slot.hazard ? 1 : 0, slot.liquid ? 1 : 0, slot.animated ? 1 : 0,
      (slot.colors || []).join(''), slot.updatedAt || 0].join('|');
  }

  /* Subtle baked bevel so walls, roofs, pillars and solid custom blocks read as raised 16-bit terrain. */
  function applyBevel(g, def) {
    if (!def || !def.solid || def.liquid) return;
    if (def.custom) {
      if (!def.defined) return;
    } else if (def.cat !== 'structure' && def.id !== 'mountain' && def.id !== 'cliff' && def.id !== 'bookshelf' && def.id !== 'torch') {
      return;
    }
    g.save();
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(255,255,255,0.13)'; g.fillRect(0, 0, 16, 1);
    g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(0, 1, 16, 1);
    g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(0, 0, 1, 16);
    g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(14, 0, 1, 16);
    g.fillStyle = 'rgba(0,0,0,0.24)'; g.fillRect(15, 0, 1, 16);
    g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(0, 14, 16, 1);
    g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(0, 15, 16, 1);
    g.restore();
  }

  function getImage(id, project, frame) {
    frame = frame | 0;
    const def = getDef(id, project);
    if (def.custom) {
      const slot = project && project.customBlocks && project.customBlocks[def.slot];
      const eff = def.animated ? (frame & 3) : 0;
      const key = 'c' + def.slot + '|' + hashSlot(slot) + '|' + eff;
      let c = cache.get(key);
      if (!c) {
        c = document.createElement('canvas'); c.width = 16; c.height = 16;
        const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
        renderCustom(g, slot || null, eff);
        applyBevel(g, def);
        cache.set(key, c);
      }
      return c;
    }
    const eff = def.animated ? (frame & 3) : 0;
    const key = id + '|' + eff;
    let c = cache.get(key);
    if (!c) {
      c = document.createElement('canvas'); c.width = 16; c.height = 16;
      const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
      def.draw(g, eff);
      applyBevel(g, def);
      cache.set(key, c);
    }
    return c;
  }

  /* Pixel-stepped cast shadows (solid terrain onto the walkable tiles below and to the right). */
  let shadowDownCv = null, shadowRightCv = null;
  function ensureShadowStrips() {
    if (shadowDownCv) return;
    const alphas = [0.46, 0.34, 0.23, 0.13, 0.05];
    shadowDownCv = document.createElement('canvas'); shadowDownCv.width = 16; shadowDownCv.height = 5;
    let sg = shadowDownCv.getContext('2d');
    for (let i = 0; i < 5; i++) { sg.fillStyle = 'rgba(5,4,14,' + alphas[i] + ')'; sg.fillRect(0, i, 16, 1); }
    shadowRightCv = document.createElement('canvas'); shadowRightCv.width = 5; shadowRightCv.height = 16;
    sg = shadowRightCv.getContext('2d');
    for (let i = 0; i < 5; i++) { sg.fillStyle = 'rgba(5,4,14,' + alphas[i] + ')'; sg.fillRect(i, 0, 1, 16); }
  }

  function castsShadow(def) {
    return !!(def && def.solid && !def.liquid && def.id !== 'pit');
  }

  function drawTileShadows(g, project, tiles, cols, rows, frame) {
    if (!tiles) return;
    ensureShadowStrips();
    cols = cols || SGB.CONST.COLS; rows = rows || SGB.CONST.ROWS;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const def = getDef(tiles[r * cols + c] || 'grass', project);
        if (!castsShadow(def)) continue;
        if (r + 1 < rows) {
          const bd = getDef(tiles[(r + 1) * cols + c] || 'grass', project);
          if (!bd.solid && !bd.liquid) g.drawImage(shadowDownCv, c * 16, (r + 1) * 16);
        }
        if (c + 1 < cols) {
          const rd = getDef(tiles[r * cols + c + 1] || 'grass', project);
          if (!rd.solid && !rd.liquid) g.drawImage(shadowRightCv, (c + 1) * 16, r * 16);
        }
      }
    }
  }

  /* Average colour of a block, cached for tiny world-map thumbnails. */
  const miniCache = new Map();
  function getMiniColor(id, project) {
    const def = getDef(id, project);
    let key;
    if (def.custom) {
      const slot = project && project.customBlocks && project.customBlocks[def.slot];
      key = 'c' + def.slot + '|' + hashSlot(slot);
    } else {
      key = 'b|' + id;
    }
    let col = miniCache.get(key);
    if (col) return col;
    let r = 0, g = 0, b = 0, n = 0;
    try {
      const cv = getImage(id, project, 0);
      const data = cv.getContext('2d').getImageData(0, 0, 16, 16).data;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] > 32) { r += data[i]; g += data[i + 1]; b += data[i + 2]; n++; }
      }
    } catch (err) { /* pixel read unavailable */ }
    if (!n) { col = [74, 96, 78]; }
    else {
      // Slightly lift brightness so the tiny map thumbnails stay readable on the dark map.
      const lift = 1.14;
      col = [Math.min(255, Math.round(r / n * lift)), Math.min(255, Math.round(g / n * lift)), Math.min(255, Math.round(b / n * lift))];
    }
    miniCache.set(key, col);
    return col;
  }

  function paletteEntries(project, category, search) {
    const q = (search || '').trim().toLowerCase();
    let out = [];
    if (category === 'custom') {
      for (let i = 0; i < SGB.CONST.SLOT_COUNT; i++) {
        const id = 'c' + i;
        const def = getDef(id, project);
        if (q && def.name.toLowerCase().indexOf(q) < 0 && ('custom ' + (i + 1)).indexOf(q) < 0) continue;
        out.push(def);
      }
      return out;
    }
    for (const d of DEFS) {
      if (category !== 'all' && d.cat !== category) continue;
      if (q && d.name.toLowerCase().indexOf(q) < 0 && d.id.indexOf(q) < 0) continue;
      out.push(d);
    }
    if (category === 'all' && project && Array.isArray(project.customBlocks)) {
      for (let i = 0; i < SGB.CONST.SLOT_COUNT; i++) {
        if (!project.customBlocks[i]) continue;
        const def = getDef('c' + i, project);
        if (q && def.name.toLowerCase().indexOf(q) < 0) continue;
        out.push(def);
      }
    }
    return out;
  }

  SGB.Tiles = {
    CATEGORIES,
    getDef,
    getImage,
    getOpenDoorImage,
    getDrawbridgeOpenImage,
    getMiniColor,
    drawTileShadows,
    paletteEntries,
    renderCustom,
    countBuiltIn: () => DEFS.length,
    allDefs: () => DEFS.slice()
  };
})();
